import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { Loader2, Mail, Phone, CalendarPlus, CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format, parseISO } from 'date-fns';

const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'closed', label: 'Closed' },
];

const STATUS_STYLE = {
  new: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  closed: 'bg-neutral-100 text-neutral-500 border-neutral-200',
};

export default function InquiryList({ onConvert }) {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.CertificationInquiry.list('-created_date', 200);
      setItems(data || []);
    } catch (err) {
      toast({ title: 'Failed to load inquiries', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setStatus = async (item, status) => {
    try {
      await base44.entities.CertificationInquiry.update(item.id, { status });
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, status } : i)));
      toast({ title: `Marked ${status.replace('_', ' ')}` });
    } catch (err) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  const counts = items.reduce((acc, i) => {
    const s = i.status || 'new';
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});

  const filtered = filter === 'all' ? items : items.filter((i) => (i.status || 'new') === filter);

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {['all', 'new', 'in_progress', 'closed'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`p-3 rounded-lg border text-left transition-colors ${filter === s ? 'border-blue-500 bg-blue-50' : 'border-neutral-200 bg-white hover:border-neutral-300'}`}
          >
            <p className="text-xs uppercase font-semibold text-neutral-500">{s.replace('_', ' ')}</p>
            <p className="text-lg font-bold text-neutral-900">{s === 'all' ? items.length : (counts[s] || 0)}</p>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-neutral-500">No inquiries in this view.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((i) => (
            <Card key={i.id} className="border border-neutral-200">
              <CardContent className="p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-neutral-900">{i.full_name}</p>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${STATUS_STYLE[i.status] || STATUS_STYLE.new}`}>
                    {(i.status || 'new').replace('_', ' ')}
                  </span>
                  {i.created_date && (
                    <span className="text-xs text-neutral-400">{format(parseISO(i.created_date), 'MMM d, yyyy')}</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                  <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {i.email}</span>
                  {i.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {i.phone}</span>}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Inquiry</p>
                  <p className="mt-1 text-sm text-neutral-700 whitespace-pre-wrap">{i.inquiry}</p>
                </div>

                {i.add_ons && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Optional add-ons</p>
                    <p className="mt-1 text-sm text-neutral-700 whitespace-pre-wrap">{i.add_ons}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-[200px]">
                    <ResponsiveSelect
                      value={i.status || 'new'}
                      onValueChange={(v) => setStatus(i, v)}
                      options={STATUS_OPTIONS}
                      placeholder="Status"
                      title="Inquiry status"
                    />
                  </div>
                  {i.converted_quote_id ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border bg-blue-50 text-blue-700 border-blue-200">
                      <CalendarCheck className="w-3 h-3" /> Booking created
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => onConvert?.(i)}
                      className="h-8 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" /> Create booking
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}