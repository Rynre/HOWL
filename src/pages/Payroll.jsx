import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Clock, Wallet, Users, TrendingUp, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { displayName } from '@/lib/displayName';

function exportPayrollCsv(rows, totals) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Staff Name', 'Job Level', 'Time Entries', 'Hours Worked', 'Hourly Rate (USD)', 'Pay Owed (USD)'];
  const lines = [header.join(',')];
  rows.forEach((r) => {
    lines.push([
      esc(displayName(r.staff)),
      esc(r.staff.job_level),
      r.entries,
      r.hours.toFixed(2),
      (Number(r.rate) || 0).toFixed(2),
      r.owed.toFixed(2),
    ].join(','));
  });
  lines.push('');
  lines.push(['TOTAL', '', '', totals.hours.toFixed(2), '', totals.owed.toFixed(2)].join(','));
  const csv = lines.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `payroll-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function hoursFor(entry) {
  if (!entry.clock_in || !entry.clock_out) return 0;
  const start = new Date(entry.clock_in).getTime();
  const end = new Date(entry.clock_out).getTime();
  if (isNaN(start) || isNaN(end) || end < start) return 0;
  const workedMin = (end - start) / 60000;
  const breakMin = (entry.total_break_minutes || 0) + (entry.total_lunch_minutes || 0);
  return Math.max(0, (workedMin - breakMin) / 60);
}

export default function Payroll() {
  const [staff, setStaff] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rates, setRates] = useState({});
  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [s, t] = await Promise.all([
          base44.entities.StaffProfile.list(),
          base44.entities.TimeEntry.list('-clock_in', 500),
        ]);
        setStaff(s || []);
        setEntries(t || []);
        const r = {};
        (s || []).forEach((p) => { r[p.id] = p.pay_rate ?? 0; });
        setRates(r);
      } catch (e) {
        toast({ variant: 'destructive', title: 'Failed to load payroll data' });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const rows = useMemo(() => {
    return staff
      .filter((s) => s.active !== false)
      .map((s) => {
        const mine = entries.filter((e) => e.staff_id === s.id || e.staff_name === s.full_name || e.staff_name === s.preferred_name);
        const hours = mine.reduce((sum, e) => sum + hoursFor(e), 0);
        const rate = Number(rates[s.id] ?? s.pay_rate ?? 0) || 0;
        return { staff: s, entries: mine.length, hours, rate, owed: hours * rate };
      })
      .sort((a, b) => b.owed - a.owed);
  }, [staff, entries, rates]);

  const totals = useMemo(() => {
    const hours = rows.reduce((s, r) => s + r.hours, 0);
    const owed = rows.reduce((s, r) => s + r.owed, 0);
    return { hours, owed, count: rows.length };
  }, [rows]);

  const updateRate = async (staffId, value) => {
    const num = Number(value) || 0;
    setRates((prev) => ({ ...prev, [staffId]: num }));
  };

  const saveRate = async (staffId) => {
    try {
      await base44.entities.StaffProfile.update(staffId, { pay_rate: Number(rates[staffId]) || 0 });
      toast({ title: 'Pay rate saved' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed' });
    }
  };

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Payroll</h1>
          <p className="text-sm text-neutral-500 mt-1">Total hours worked and pay owed per staff member</p>
        </div>
        <Button variant="outline" onClick={() => exportPayrollCsv(rows, totals)} disabled={loading || rows.length === 0}>
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="p-5 border border-neutral-200">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center"><Users className="w-4 h-4 text-blue-600" /></div>
            <span className="text-xs text-neutral-500">Active Staff</span>
          </div>
          <p className="text-2xl font-semibold text-neutral-900">{totals.count}</p>
        </Card>
        <Card className="p-5 border border-neutral-200">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center"><Clock className="w-4 h-4 text-amber-600" /></div>
            <span className="text-xs text-neutral-500">Total Hours</span>
          </div>
          <p className="text-2xl font-semibold text-neutral-900">{totals.hours.toFixed(2)}</p>
        </Card>
        <Card className="p-5 border border-neutral-200">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center"><Wallet className="w-4 h-4 text-green-600" /></div>
            <span className="text-xs text-neutral-500">Total Owed</span>
          </div>
          <p className="text-2xl font-semibold text-green-600">${totals.owed.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
        </Card>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : rows.length === 0 ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <Wallet className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No active staff found</p>
        </Card>
      ) : (
        <Card className="border border-neutral-200 overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-4 py-3 bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold uppercase text-neutral-500">
            <div className="col-span-5">Staff</div>
            <div className="col-span-2 text-right">Entries</div>
            <div className="col-span-2 text-right">Hours</div>
            <div className="col-span-1">Rate</div>
            <div className="col-span-2 text-right">Owed</div>
          </div>
          {rows.map((r, i) => (
            <div key={r.staff.id} className={`grid grid-cols-12 gap-2 px-4 py-3 items-center ${i !== rows.length - 1 ? 'border-b border-neutral-100' : ''} hover:bg-neutral-50 transition-colors`}>
              <div className="col-span-5">
                <p className="text-sm font-medium text-neutral-900">{displayName(r.staff)}</p>
                <p className="text-xs text-neutral-500 truncate">{r.staff.job_level}</p>
              </div>
              <div className="col-span-2 text-sm text-neutral-600 text-right">{r.entries}</div>
              <div className="col-span-2 text-sm text-neutral-900 font-medium text-right">{r.hours.toFixed(2)}</div>
              <div className="col-span-1">
                <Input
                  type="number"
                  step="0.50"
                  min="0"
                  value={rates[r.staff.id] ?? ''}
                  onChange={(e) => updateRate(r.staff.id, e.target.value)}
                  onBlur={() => saveRate(r.staff.id)}
                  className="h-8 text-sm px-2"
                  placeholder="0"
                />
              </div>
              <div className="col-span-2 text-right">
                <span className="text-sm font-semibold text-green-600 flex items-center justify-end gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  ${r.owed.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}