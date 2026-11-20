import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Public-facing program catalog used to link instructors to offerings.
const REGISTER = [
  { slug: 'cpr_first_aed', label: 'CPR / First Aid / AED', kind: 'class' },
  { slug: 'lifeguarding', label: 'Lifeguarding', kind: 'class' },
];
const BOOKING = [
  { slug: 'on_site_cpr', label: 'On-Site CPR Training', kind: 'service' },
  { slug: 'first_aid_consult', label: 'First Aid Consultation', kind: 'service' },
  { slug: 'lifeguard_cert_event', label: 'Lifeguard Certification Event', kind: 'service' },
];
const bySlug: Record<string, any> = {};
[...REGISTER, ...BOOKING].forEach((p) => { bySlug[p.slug] = p; });

const programsFor = (jobLevel: string) => {
  const jl = String(jobLevel || '');
  const pick = (slugs: string[]) => slugs.map((s) => bySlug[s]).filter(Boolean);
  if (/Lifeguarding|Water Safety/i.test(jl)) return pick(['lifeguarding', 'lifeguard_cert_event']);
  if (/Emergency Medical Response/i.test(jl)) return pick(['cpr_first_aed', 'on_site_cpr', 'first_aid_consult']);
  if (/Advanced Life Support/i.test(jl)) return pick(['cpr_first_aed', 'on_site_cpr']);
  if (/Basic Life Support/i.test(jl)) return pick(['cpr_first_aed', 'on_site_cpr']);
  if (/First Aid\/?CPR\/?AED/i.test(jl)) return pick(['cpr_first_aed', 'first_aid_consult', 'on_site_cpr']);
  if (/CPR for Professional Rescuers/i.test(jl)) return pick(['cpr_first_aed', 'on_site_cpr']);
  return pick(['cpr_first_aed', 'on_site_cpr']);
};

const bioFor = (name: string, title: string) => {
  const first = (String(name || '').split(' ')[0]) || 'Our instructor';
  const t = title || 'certified instructor';
  if (/Lifeguarding|Water Safety/i.test(t)) return `${first} is a ${t} — calm, prepared, and dedicated to water safety and confident rescue response.`;
  if (/Emergency Medical Response/i.test(t)) return `${first} trains emergency medical response instructors — caring, thorough, and hands-on in every session.`;
  if (/Advanced Life Support/i.test(t)) return `${first} is a ${t} — precise, dedicated, and focused on advanced, life-saving care.`;
  if (/Basic Life Support/i.test(t)) return `${first} is a ${t} — kind, detail-oriented, and passionate about empowering everyday heroes.`;
  if (/First Aid\/?CPR\/?AED/i.test(t)) return `${first} is a ${t} — approachable, prepared, and committed to accessible life-saving education.`;
  if (/CPR for Professional Rescuers/i.test(t)) return `${first} is a ${t} — steady, skilled, and dedicated to responder readiness.`;
  return `${first} is a ${t} — caring, prepared, and dedicated to hands-on, life-saving education.`;
};

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole;
    // Only expose genuine instructor records (job level contains "Instructor"),
    // and return only the minimal public-directory fields: name, title, short bio.
    const staff = await sr.entities.StaffProfile.filter({ active: true });
    const instructors = (staff || [])
      .filter((s: any) => s && s.full_name && /Instructor/i.test(String(s.job_level || '')))
      .map((s: any) => ({
        id: s.id,
        name: s.full_name,
        title: s.job_level || 'Instructor',
        bio: (s.about && String(s.about).trim()) ? String(s.about).trim().slice(0, 280) : bioFor(s.full_name, s.job_level),
        programs: programsFor(s.job_level),
      }))
      .sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
    return Response.json({ instructors });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}