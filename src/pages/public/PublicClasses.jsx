import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { GraduationCap, Clock, Users, Loader2, Award, ArrowRight, Tag } from 'lucide-react';
import PublicHero from '@/components/public/PublicHero';

// Public course catalog. Reads straight from the Internal Class Catalog: only
// classes marked Currently Offered appear, with their own description and price.
export default function PublicClasses() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await base44.functions.invoke('getPublicCatalog', {});
        const data = res?.data || res;
        if (data?.error) throw new Error(data.error);
        if (alive) setClasses(data.classes || []);
      } catch (err) {
        if (alive) setError(err.message || 'Unable to load classes.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <div className="font-inter">
      <PublicHero
        icon={GraduationCap}
        eyebrow="Course catalog"
        title="Classes we teach"
        subtitle="Browse the courses currently open through Heart of the Wolf. Every class is led by certified instructors and includes hands-on practice."
        accent="Practical training that builds confident responders."
      />

      <div className="max-w-5xl mx-auto px-4 py-12">
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>
        ) : error ? (
          <p className="text-center text-red-600">{error}</p>
        ) : classes.length === 0 ? (
          <p className="text-center text-neutral-500">No classes are currently being offered. Send us an inquiry and we'll let you know what's coming up.</p>
        ) : (
          <div className="space-y-5">
            {classes.map((c) => (
              <div key={c.id} className="p-6 rounded-2xl border border-neutral-200 hover:border-[#3ca9f5] hover:shadow-sm transition-all bg-white">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-montserrat font-bold text-xl text-[#0d2a45]">{c.name}</h3>
                      {c.delivery_type && (
                        <span className="text-[11px] uppercase tracking-wide bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">{c.delivery_type}</span>
                      )}
                    </div>
                    {c.sku && <p className="text-[11px] text-neutral-400 mt-0.5 font-mono">{c.sku}</p>}
                    {c.description && <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{c.description}</p>}

                    <div className="mt-4 flex flex-wrap gap-4 text-xs text-neutral-500">
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {c.duration_minutes || 0} min</span>
                      <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> up to {c.capacity || 0} students</span>
                      <span className="inline-flex items-center gap-1"><Award className="w-3.5 h-3.5" /> Certification included</span>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0 sm:w-44">
                    <p className="text-2xl font-bold text-[#0d2a45]">${(Number(c.price) || 0).toFixed(2)}</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">per student</p>
                    <Link
                      to={`/public/booking?topic=${encodeURIComponent(c.name)}`}
                      className="mt-3 inline-flex items-center justify-center gap-2 bg-[#0d2a45] hover:bg-[#1a305a] text-white font-semibold px-4 py-2.5 rounded-lg transition-colors w-full text-sm"
                    >
                      Ask about this class <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-10 p-6 rounded-2xl bg-[#0d2a45] text-slate-100 text-center">
          <Tag className="w-6 h-6 text-[#3ca9f5] mx-auto mb-2" />
          <p className="font-montserrat font-bold text-lg text-white">Looking for a date, a group rate, or a private class?</p>
          <p className="mt-1 text-sm text-slate-300">Send a certification inquiry and our team will follow up with scheduling and pricing.</p>
          <Link to="/public/booking" className="mt-4 inline-flex items-center gap-2 bg-[#3ca9f5] text-[#0d2a45] font-semibold px-5 py-2.5 rounded-lg hover:bg-white transition-colors">
            Send a certification inquiry
          </Link>
        </div>
      </div>
    </div>
  );
}