import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole;

    const classes = await sr.entities.ClassType.filter({ active: true, currently_offered: true });
    const services = await sr.entities.PublicService.filter({ active: true });

    return Response.json({
      classes: (classes || [])
        .filter((c: any) => c && c.id)
        .map((c: any) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          sku: c.sku || '',
          delivery_type: c.delivery_type || '',
          price: Number(c.price) || 0,
          duration_minutes: Number(c.duration_minutes) || 0,
          capacity: Number(c.capacity) || 0,
          color: c.color || '#dc2626'
        })),
      services: (services || [])
        .filter((s: any) => s && s.id)
        .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
        .map((s: any) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          category: s.category,
          price: Number(s.price) || 0,
          duration_minutes: Number(s.duration_minutes) || 0,
          color: s.color || '#dc2626'
        }))
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}