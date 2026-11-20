import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authenticate } from '../../shared/auth.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);
    const { user, status, error } = await authenticate(base44);
    if (status) return Response.json({ error }, { status });
    const { auth_method, event_type } = body || {};
    // Validate against fixed allowlists — client-supplied values are not trusted.
    const ALLOWED_EVENTS = new Set(['login', 'logout']);
    const ALLOWED_METHODS = new Set(['password', 'google', 'microsoft', 'facebook', 'apple', 'sso', 'unknown']);
    const safeEvent = ALLOWED_EVENTS.has(event_type) ? event_type : 'login';
    const safeMethod = ALLOWED_METHODS.has(auth_method) ? auth_method : 'unknown';

    await base44.asServiceRole.entities.LoginEvent.create({
      user_id: user.id || '',
      email: user.email || '',
      role: user.role || '',
      auth_method: safeMethod,
      event_type: safeEvent,
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}