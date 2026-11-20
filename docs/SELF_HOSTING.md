# Self-Hosting Reference

Target deployment: a Windows machine (or small Linux box) running Docker, published through
Cloudflare Tunnel, with PostgreSQL and object storage on the same host.

**This is a reference, not a working deployment.** Nothing here is wired to the current code yet —
the API and auth services described do not exist until the migration steps in `MIGRATION_MAP.md`
are done. It exists so the shape is decided before the work starts.

---

## 1. Topology

```
Internet
   │
   ▼
Cloudflare (DNS, TLS, WAF, cache)
   │  Cloudflare Tunnel — outbound connection only, no open ports, no port forwarding
   ▼
cloudflared container
   │
   ├──► web (Caddy/Nginx)  ── static Vite build at /
   │        └── /api/*  ──►  api (Node)  ──┬── PostgreSQL
   │                                       ├── MinIO (or R2)
   │                                       ├── SMTP / mail API
   │                                       └── scheduler (in-process cron or a jobs table)
```

Why a tunnel rather than a port forward: no static IP needed, nothing exposed on the router, TLS is
terminated at Cloudflare, and the origin only makes outbound connections.

---

## 2. Reference `docker-compose.yml`

```yaml
services:
  postgres:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_DB: howl
      POSTGRES_USER: howl
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U howl"]
      interval: 10s

  minio:
    image: minio/minio
    restart: unless-stopped
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_USER}
      MINIO_ROOT_PASSWORD: ${MINIO_PASSWORD}
    volumes:
      - miniodata:/data

  api:
    build: ./api                 # your Node service (not in this repo yet)
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
    environment:
      DATABASE_URL: postgres://howl:${POSTGRES_PASSWORD}@postgres:5432/howl
      S3_ENDPOINT: http://minio:9000
      S3_BUCKET: howl-files
      S3_KEY: ${MINIO_USER}
      S3_SECRET: ${MINIO_PASSWORD}
      MAIL_API_KEY: ${MAIL_API_KEY}
      MAIL_FROM: noreply@your-domain.com
      SESSION_SECRET: ${SESSION_SECRET}
      APP_URL: https://your-domain.com
    ports:
      - "3001:3001"

  web:
    image: caddy:2
    restart: unless-stopped
    depends_on: [api]
    volumes:
      - ./dist:/srv:ro            # Vite build output
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
    ports:
      - "8080:80"

  cloudflared:
    image: cloudflare/cloudflared:latest
    restart: unless-stopped
    command: tunnel --no-autoupdate run --token ${CLOUDFLARE_TUNNEL_TOKEN}
    depends_on: [web]

volumes:
  pgdata:
  miniodata:
```

`Caddyfile`:

```
:80 {
  handle /api/* {
    reverse_proxy api:3001
  }
  handle {
    root * /srv
    try_files {path} /index.html     # SPA fallback, same as today's routing
    file_server
  }
}
```

---

## 3. Environment variables

The current build reads three platform values (`VITE_BASE44_APP_ID`,
`VITE_BASE44_FUNCTIONS_VERSION`, `VITE_BASE44_APP_BASE_URL`). After migration they collapse into
one:

| Variable | Where | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | build time (frontend) | `/api` in production, `http://localhost:3001` in dev |
| `DATABASE_URL` | api | Postgres connection |
| `SESSION_SECRET` | api | cookie/JWT signing |
| `MAIL_API_KEY`, `MAIL_FROM` | api | email provider |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_KEY`, `S3_SECRET` | api | object storage |
| `APP_URL` | api | absolute links in emails |
| `CLOUDFLARE_TUNNEL_TOKEN` | cloudflared | tunnel credential |

Secrets stay out of the repo; the app's `.gitignore` already excludes `.env.local`.

---

## 4. Cloudflare setup

1. Create the tunnel in the Cloudflare dashboard (Zero Trust → Tunnels), copy the token into
   `CLOUDFLARE_TUNNEL_TOKEN`.
2. Add a public hostname on the tunnel pointing at `web:80`.
3. Point the DNS record at the tunnel hostname (Cloudflare creates it).
4. Set SSL/TLS mode to **Full (strict)**. The origin never serves plain HTTP to the internet.
5. Turn on caching for `/assets/*` only. Never cache `/api/*` — the app has per-user data and a
   cached response would leak between users.

---

## 5. Windows host notes

- Run Docker through **Docker Desktop with the WSL2 backend**, not native Windows containers.
  Postgres and MinIO behave predictably there; bind mounts and file permissions do not on native.
- Exclude the Docker data volume from Windows Defender real-time scanning, or Postgres will be
  noticeably slow.
- Set the machine to never sleep. A desktop that suspends is a production outage.
- Schedule `pg_dump` to a **different disk** nightly, and copy it off the machine weekly. A backup
  on the same box is not a backup.
- Also back up the MinIO volume: the database stores object keys, not the objects.

---

## 6. What you gain and what you take on

You gain: full control of the schema and access rules, no per-record platform costs, real SQL for
reporting, and a codebase your own tools can own end to end.

You take on: patching (Postgres, Node, MinIO, the OS), backups and restore drills, uptime on
consumer hardware, TLS/DNS through Cloudflare, and — the one that matters most — being the only
person who can answer "why can this instructor see the ledger". The access rules in
`base44/entities/*.jsonc` are the specification for that answer; keep them in the repo forever,
even after they are expressed in code.
