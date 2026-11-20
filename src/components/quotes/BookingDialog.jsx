import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { useToast } from '@/components/ui/use-toast';
import { Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { displayName } from '@/lib/displayName';
import { parseTime, syncQuoteEvent } from '@/lib/quotes';
import { getRefreshHandler } from '@/lib/refreshRegistry';

const emptyForm = {
  customer_name: '',
  customer_email: '',
  customer_phone: '',
  offering_type: 'class',
  offering_id: '',
  preferred_date: format(new Date(), 'yyyy-MM-dd'),
  preferred_time: '09:00',
  party_size: 1,
  amount: '',
  assigned_staff_id: '',
  notes: '',
};

// Create or edit a booking/quote. An instructor can be assigned here, or left
// unassigned so the booking lands on the Schedule open for staff pickup.
export default function BookingDialog({ open, onOpenChange, quote, inquiry, staff, classTypes, services, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (quote) {
      setForm({
        customer_name: quote.customer_name || '',
        customer_email: quote.customer_email || '',
        customer_phone: quote.customer_phone || '',
        offering_type: quote.offering_type || 'class',
        offering_id: quote.offering_id || '',
        preferred_date: quote.preferred_date || format(new Date(), 'yyyy-MM-dd'),
        preferred_time: parseTime(quote.preferred_time),
        party_size: quote.party_size || 1,
        amount: quote.amount ?? '',
        assigned_staff_id: quote.assigned_staff_id || '',
        notes: quote.notes || '',
      });
    } else if (inquiry) {
      setForm({
        ...emptyForm,
        customer_name: inquiry.full_name || '',
        customer_email: inquiry.email || '',
        customer_phone: inquiry.phone || '',
        notes: [inquiry.inquiry, inquiry.add_ons].filter(Boolean).join('\n\n'),
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, quote, inquiry]);

  const offerings = form.offering_type === 'service'
    ? (services || []).map((s) => ({ value: s.id, label: `${s.name} — $${Number(s.price) || 0}` }))
    : (classTypes || []).map((c) => ({ value: c.id, label: `${c.name} — $${Number(c.price) || 0}` }));

  const pickOffering = (id) => {
    const list = form.offering_type === 'service' ? services : classTypes;
    const found = (list || []).find((x) => x.id === id);
    setForm((f) => ({ ...f, offering_id: id, amount: found ? Number(found.price) || 0 : f.amount }));
  };

  const save = async () => {
    if (!form.customer_name.trim() || !form.customer_email.trim() || !form.offering_id || !form.preferred_date) {
      toast({ variant: 'destructive', title: 'Add the customer, the class or service, and a date' });
      return;
    }
    const list = form.offering_type === 'service' ? services : classTypes;
    const offering = (list || []).find((x) => x.id === form.offering_id);
    const person = (staff || []).find((s) => s.id === form.assigned_staff_id);
    const payload = {
      customer_name: form.customer_name.trim(),
      customer_email: form.customer_email.trim(),
      customer_phone: form.customer_phone,
      offering_type: form.offering_type,
      offering_id: form.offering_id,
      offering_name: offering?.name || '',
      preferred_date: form.preferred_date,
      preferred_time: form.preferred_time,
      party_size: Number(form.party_size) || 1,
      amount: Number(form.amount) || 0,
      assigned_staff_id: person?.id || '',
      assigned_to: person ? displayName(person) : '',
      status: quote?.status === 'completed' ? 'completed' : (person ? 'assigned' : 'pending'),
      notes: form.notes,
    };

    setSaving(true);
    try {
      let saved = { ...(quote || {}), ...payload };
      if (quote) {
        await base44.entities.Quote.update(quote.id, payload);
      } else {
        const created = await base44.entities.Quote.create(payload);
        saved = { ...created, ...payload };
        if (inquiry) {
          await base44.entities.CertificationInquiry.update(inquiry.id, {
            status: 'in_progress',
            converted_quote_id: created.id,
          });
        }
      }
      const eventId = await syncQuoteEvent(saved, { staff, classTypes, services });
      if (eventId !== (quote?.calendar_event_id || '')) {
        await base44.entities.Quote.update(saved.id, { calendar_event_id: eventId });
      }
      try { getRefreshHandler('/schedule')?.(); } catch { /* schedule not mounted */ }
      toast({ title: quote ? 'Booking updated' : 'Booking added to the schedule' });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Save failed', description: err?.response?.data?.error || err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{quote ? 'Edit booking' : inquiry ? 'Convert inquiry to booking' : 'New booking'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Customer name *</Label>
              <Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Email *</Label>
              <Input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} className="mt-1" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Phone</Label>
              <Input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Party size</Label>
              <Input
                type="number"
                min="1"
                value={form.party_size}
                onChange={(e) => setForm({ ...form, party_size: e.target.value === '' ? '' : Math.max(1, Number(e.target.value) || 1) })}
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label>Type</Label>
            <div className="mt-1">
              <ResponsiveSelect
                value={form.offering_type}
                onValueChange={(v) => setForm({ ...form, offering_type: v, offering_id: '', amount: '' })}
                options={[{ value: 'class', label: 'Class' }, { value: 'service', label: 'Service' }]}
                placeholder="Type"
                title="Offering type"
              />
            </div>
          </div>
          <div>
            <Label>{form.offering_type === 'service' ? 'Service *' : 'Class *'}</Label>
            <div className="mt-1">
              <ResponsiveSelect
                value={form.offering_id}
                onValueChange={pickOffering}
                options={offerings}
                placeholder="Select offering..."
                title="Offering"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Date *</Label>
              <Input type="date" value={form.preferred_date} onChange={(e) => setForm({ ...form, preferred_date: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Start</Label>
              <Input type="time" value={form.preferred_time} onChange={(e) => setForm({ ...form, preferred_time: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Amount ($)</Label>
              <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="mt-1" />
            </div>
          </div>

          <div>
            <Label>Instructor</Label>
            <div className="mt-1">
              <ResponsiveSelect
                value={form.assigned_staff_id || 'none'}
                onValueChange={(v) => setForm({ ...form, assigned_staff_id: v === 'none' ? '' : v })}
                options={[{ value: 'none', label: 'None — leave unassigned' }, ...(staff || []).map((s) => ({ value: s.id, label: displayName(s) }))]}
                placeholder="Select instructor"
                title="Instructor"
              />
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              {form.assigned_staff_id ? 'Appears on Schedule as assigned (blue).' : 'Appears on Schedule as unassigned (green) and open to staff pickup requests.'}
            </p>
          </div>

          <div>
            <Label>Notes</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {quote ? 'Save' : 'Create booking'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}