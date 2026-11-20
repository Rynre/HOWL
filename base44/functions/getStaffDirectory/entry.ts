import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Logged-in internal directory used by Staff Hub (shift picker + availability grid).
// Returns only the fields those screens display — never pay, notes, birthday or contacts.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const actor = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'owner', 'instructor', 'user'].includes(actor.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const staff = await base44.asServiceRole.entities.StaffProfile.filter({ active: true });

    const directory = (staff || [])
      .filter((s: any) => s && s.full_name)
      .map((s: any) => ({
        id: s.id,
        user_id: s.user_id || '',
        full_name: s.full_name || '',
        preferred_name: s.preferred_name || '',
        job_level: s.job_level || '',
      }))
      .sort((a: any, b: any) => String(a.full_name).localeCompare(String(b.full_name)));

    return Response.json({ staff: directory });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}