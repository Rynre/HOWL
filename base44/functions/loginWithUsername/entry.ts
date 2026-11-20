import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { clientHash } from '../../shared/publicGuard.ts';
import {
  normalizeUsername,
  isLockActive,
  recordFailedAttempt,
  MAX_ATTEMPTS,
} from '../../shared/loginGuard.ts';

// Employee sign-in. The username is resolved to its account and the password is
// verified by the platform here, so the account's email address never leaves the
// server: an anonymous caller can neither harvest staff addresses nor tell an
// existing username from a missing one — every rejection looks like a first
// wrong password, and the outcome never reveals the account.
//
// Signing in through the platform's own endpoint means no password is ever
// checked or stored by this app.
//
// BASE44-SEAM (auth): the fetch to `${origin}/api/apps/${appId}/auth/login` below is the
// platform's auth endpoint — this function cannot work anywhere else and must be rewritten
// against your own password store, keeping the LoginAlias lookup and LoginGuard lockout as-is.
// See docs/FEATURES.md §1.

const APP_URL_FALLBACK = 'https://redcross-flow-hq.base44.app';
const ATTEMPT_LIMIT = 40; // sign-in attempts one client may make per window
const ATTEMPT_WINDOW_MIN = 10;

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const username = normalizeUsername(body.username);
    const password = String(body.password ?? '');
    if (!username || !password || password.length > 200) {
      return Response.json({ status: 'invalid' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole;
    const clientKey = await clientHash(req);

    // Bounds how many attempts one client can make, so the table cannot be
    // stuffed and passwords cannot be guessed at speed.
    const recent = await sr.entities.PublicFormToken.count({
      form: 'login_attempt',
      ip_hash: clientKey,
      created_date: { $gte: new Date(Date.now() - ATTEMPT_WINDOW_MIN * 60_000).toISOString() },
    }).catch(() => 0);
    if (Number(recent) >= ATTEMPT_LIMIT) return Response.json({ status: 'rate_limited' });

    const [aliases, guards] = await Promise.all([
      sr.entities.LoginAlias.filter({ username }),
      sr.entities.LoginGuard.filter({ username }),
    ]);
    const alias = Array.isArray(aliases) ? aliases[0] : null;
    const guard = Array.isArray(guards) ? guards[0] : null;

    if (isLockActive(guard)) {
      return Response.json({ status: 'locked', locked_until: guard.locked_until });
    }

    await sr.entities.PublicFormToken.create({
      token: randomToken(),
      form: 'login_attempt',
      ip_hash: clientKey,
      expires_at: new Date(Date.now() + ATTEMPT_WINDOW_MIN * 60_000).toISOString(),
    }).catch(() => null);

    // An unknown, inactive or unlinked username fails exactly like a first wrong
    // password, so the response cannot be used to enumerate accounts.
    if (!alias || alias.active === false || !alias.email) {
      return Response.json({ status: 'failed', attempts_remaining: MAX_ATTEMPTS - 1 });
    }

    const appId = secrets.get('BASE44_APP_ID');
    const origin = (req.headers.get('x-base44-app-url') || APP_URL_FALLBACK).replace(/\/$/, '');

    let response;
    try {
      response = await fetch(`${origin}/api/apps/${appId}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: alias.email, password }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return Response.json({ status: 'unavailable' }, { status: 502 });
    }

    const result = await response.json().catch(() => ({}));

    if (response.ok && result?.access_token) {
      // The sign-in itself is the proof: only a real success clears the counter.
      if (guard && (Number(guard.failed_count) > 0 || guard.locked_until)) {
        await sr.entities.LoginGuard.update(guard.id, { failed_count: 0, locked_until: null });
      }
      return Response.json({
        status: 'ok',
        access_token: result.access_token,
        user: result.user || null,
      });
    }

    if (response.ok) {
      // Credentials were accepted but no session came back (a second factor is
      // required). That is never counted as a wrong password.
      return Response.json({ status: 'unavailable' }, { status: 502 });
    }

    const failure = await recordFailedAttempt(sr, username, guard, clientKey);
    if (failure.locked) {
      return Response.json({ status: 'locked', locked_until: failure.locked_until });
    }
    return Response.json({ status: 'failed', attempts_remaining: failure.attempts_remaining });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}