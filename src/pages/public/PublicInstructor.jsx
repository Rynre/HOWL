import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ArrowLeft, GraduationCap, Stethoscope, UserCheck, Loader2 } from 'lucide-react';

export default function PublicInstructor() {
  const { id } = useParams();
  const [instructor, setInstructor] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await base44.functions.invoke('getPublicInstructors', {});
        const data = res?.data || res;
        if (data?.error) throw new Error(data.error);
        if (alive) setInstructor((data.instructors || []).find((i) => i.id === id) || null);
      } catch { /* ignore */ } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [id]);

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>;
  }
  if (!instructor) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <p className="text-neutral-500">Instructor not found.</p>
        <Link to="/public" className="text-red-600 font-medium hover:underline">← Back to home</Link>
      </div>
    );
  }

  const initials = instructor.name.split(' ').map((p) => p[0]).slice(0, 2).join('');
  const first = instructor.name.split(' ')[0];
  const tags = [...(instructor.hobbies || []), ...(instructor.interests || [])];

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Link to="/public" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-red-600 mb-6">
        <ArrowLeft className="w-4 h-4" /> Back to home
      </Link>

      <div className="flex flex-col sm:flex-row items-start gap-5">
        <div className="w-20 h-20 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold shrink-0">{initials}</div>
        <div>
          <h1 className="text-2xl font-bold">{instructor.name}</h1>
          <p className="text-red-600 font-medium">{instructor.title}</p>
          <p className="mt-3 text-neutral-600">{instructor.bio}</p>
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {tags.map((t, i) => (
                <span key={i} className="text-xs bg-neutral-100 text-neutral-600 rounded-full px-2.5 py-1">{t}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold mb-3">Programs {first} teaches</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {(instructor.programs || []).map((p) => {
            const to = p.kind === 'service' ? `/public/booking?topic=${encodeURIComponent(p.label)}` : '/public/classes';
            const Icon = p.kind === 'service' ? Stethoscope : GraduationCap;
            return (
              <Link key={p.slug} to={to} className="p-5 rounded-xl border border-neutral-200 hover:border-red-300 hover:shadow-sm transition-all flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center shrink-0"><Icon className="w-5 h-5 text-red-600" /></div>
                <div className="flex-1">
                  <p className="font-semibold">{p.label}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">{p.kind === 'service' ? 'Certification inquiry' : 'View in the course catalog'}</p>
                </div>
                <UserCheck className="w-4 h-4 text-neutral-500 mt-1" />
              </Link>
            );
          })}
        </div>
        <p className="text-xs text-neutral-600 mt-3">Sending a certification inquiry connects your request with {first}.</p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/public/booking" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 py-3 rounded-lg">
          <Stethoscope className="w-4 h-4" /> Certification Inquiry
        </Link>
        <Link to="/public/classes" className="inline-flex items-center gap-2 bg-neutral-900 hover:bg-neutral-800 text-white font-medium px-5 py-3 rounded-lg">
          <GraduationCap className="w-4 h-4" /> View Classes
        </Link>
      </div>
    </div>
  );
}