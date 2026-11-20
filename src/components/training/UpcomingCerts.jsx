import React, { useEffect, useState } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Award, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { format, differenceInCalendarDays } from 'date-fns';

function badge(days) {
  if (days < 0) return { bg: 'bg-red-50', text: 'text-red-700', label: 'Expired' };
  if (days <= 7) return { bg: 'bg-red-50', text: 'text-red-700', label: `${days}d left` };
  if (days <= 30) return { bg: 'bg-amber-50', text: 'text-amber-700', label: `${days}d left` };
  if (days <= 90) return { bg: 'bg-yellow-50', text: 'text-yellow-700', label: `${days}d left` };
  return { bg: 'bg-green-50', text: 'text-green-700', label: `${days}d left` };
}

export default function UpcomingCerts({ user, isAdmin }) {
  const [staff, setStaff] = useState(null);
  const [certs, setCerts] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [s, c] = await Promise.all([
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.StaffCertification.list(),
      ]);
      setStaff(s || []); setCerts(c || []); setLoading(false);
    })();
  }, []);

  if (loading) return <div className="w-6 h-6 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin" />;

  const me = (staff || []).find((s) => s.user_id === user?.id);
  const visible = isAdmin ? (certs || []) : (certs || []).filter((c) => c.staff_id === me?.id);

  const upcoming = visible
    .filter((c) => c.expiration_date && differenceInCalendarDays(new Date(c.expiration_date), new Date()) <= 90)
    .sort((a, b) => new Date(a.expiration_date) - new Date(b.expiration_date));

  const nameFor = (id) => (staff || []).find((s) => s.id === id)?.full_name || '—';

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500">Certifications expiring within the next 90 days.</p>
      {upcoming.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-neutral-500">
          <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-green-500" />
          No certifications expiring soon.
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {upcoming.map((c) => {
            const days = differenceInCalendarDays(new Date(c.expiration_date), new Date());
            const b = badge(days);
            return (
              <Card key={c.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                      <Award className="w-4.5 h-4.5 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-neutral-900 truncate">{c.certification_name}</p>
                      {isAdmin && <p className="text-xs text-neutral-500">{nameFor(c.staff_id)}</p>}
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${b.bg} ${b.text}`}>
                          {days < 0 && <AlertTriangle className="w-3 h-3 inline mr-1" />}{b.label}
                        </span>
                        <span className="text-xs text-neutral-400">
                          {days < 0 ? 'Expired ' : 'Expires '}{format(new Date(c.expiration_date), 'MMM d, yyyy')}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}