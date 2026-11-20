import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import usePermissions from '@/hooks/usePermissions';
import { displayName } from '@/lib/displayName';
import ShiftDialog from '@/components/shifts/ShiftDialog';
import { Plus, Trash2, Pencil, MapPin, Timer } from 'lucide-react';
import { format, parseISO } from 'date-fns';

export default function Shifts() {
  const { toast } = useToast();
  const { user, isAdmin } = usePermissions();
  const [staff, setStaff] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [staffFilter, setStaffFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const [directory, rows] = await Promise.all([
        base44.functions.invoke('getStaffDirectory', {}),
        base44.entities.Shift.list('-start_time', 300),
      ]);
      setStaff(directory?.data?.staff || []);
      setShifts(rows || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load shifts' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const ownProfile = staff.find((s) => s.user_id === user?.id) || null;

  // Admins and Owners manage every shift; everyone else manages the shifts they created.
  const canManage = (shift) => isAdmin || (shift.created_by_id && shift.created_by_id === user?.id);

  const openCreate = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (shift) => { setEditing(shift); setDialogOpen(true); };

  const remove = async (shift) => {
    if (!confirm('Delete this shift?')) return;
    try {
      await base44.entities.Shift.delete(shift.id);
      toast({ title: 'Shift deleted' });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Could not delete', description: e?.response?.data?.error || e.message });
    }
  };

  const setStatus = async (shift, status) => {
    try {
      await base44.entities.Shift.update(shift.id, { status });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Could not update status', description: e?.response?.data?.error || e.message });
    }
  };

  const visibleShifts = shifts
    .filter((s) => staffFilter === 'all' || s.staff_id === staffFilter)
    .filter((s) => s.status !== 'cancelled')
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  const staffNameFor = (shift) => {
    const person = staff.find((s) => s.id === shift.staff_id);
    return person ? displayName(person) : (shift.staff_name || '—');
  };

  const statusBadge = (st) => {
    const map = {
      scheduled: 'bg-blue-50 text-blue-700',
      confirmed: 'bg-green-50 text-green-700',
      completed: 'bg-neutral-100 text-neutral-600',
      cancelled: 'bg-red-50 text-red-700',
    };
    return map[st] || 'bg-neutral-100 text-neutral-600';
  };

  return (
    <div className="p-8 max-w-7xl">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2"><Timer className="w-6 h-6 text-red-600" /> Shifts</h1>
          <p className="text-sm text-neutral-500 mt-1">
            {isAdmin ? 'Schedule shifts for the team, or adjust any existing shift' : 'Create and manage your own shifts — no approval needed'}
          </p>
        </div>
        <Button
          onClick={openCreate}
          disabled={!isAdmin && !ownProfile}
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4 mr-2" /> Add Shift
        </Button>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <div className="w-56">
          <Select value={staffFilter} onValueChange={setStaffFilter}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Staff</SelectItem>
              {staff.map((s) => <SelectItem key={s.id} value={s.id}>{displayName(s)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div></div>
      ) : visibleShifts.length === 0 ? (
        <Card className="p-10 border border-neutral-200 text-center"><p className="text-sm text-neutral-400">No shifts scheduled</p></Card>
      ) : (
        <Card className="border border-neutral-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-neutral-500 text-xs uppercase">
                <tr>
                  <th className="text-left font-medium px-4 py-3">Staff</th>
                  <th className="text-left font-medium px-4 py-3">Title</th>
                  <th className="text-left font-medium px-4 py-3">Date</th>
                  <th className="text-left font-medium px-4 py-3">Time</th>
                  <th className="text-left font-medium px-4 py-3">Location</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {visibleShifts.map((s) => (
                  <tr key={s.id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 font-medium text-neutral-900">{staffNameFor(s)}</td>
                    <td className="px-4 py-3 text-neutral-700">{s.title || 'Shift'}</td>
                    <td className="px-4 py-3 text-neutral-600">{format(parseISO(s.start_time), 'EEE, MMM d')}</td>
                    <td className="px-4 py-3 text-neutral-600">{format(parseISO(s.start_time), 'h:mm a')} – {s.end_time ? format(parseISO(s.end_time), 'h:mm a') : '—'}</td>
                    <td className="px-4 py-3 text-neutral-600">
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-neutral-400" />{s.location || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      {canManage(s) ? (
                        <Select value={s.status} onValueChange={(v) => setStatus(s, v)}>
                          <SelectTrigger className="h-7 w-32 text-xs border-neutral-200"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {['scheduled', 'confirmed', 'completed', 'cancelled'].map((st) => <SelectItem key={st} value={st} className="capitalize">{st}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium capitalize ${statusBadge(s.status)}`}>{s.status}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage(s) ? (
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" className="h-7" onClick={() => openEdit(s)}><Pencil className="w-3.5 h-3.5" /></Button>
                          <Button variant="ghost" size="sm" className="h-7 text-red-600 hover:bg-red-50" onClick={() => remove(s)}><Trash2 className="w-3.5 h-3.5" /></Button>
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ShiftDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={() => { setDialogOpen(false); load(); }}
        staff={staff}
        editing={editing}
        ownProfile={ownProfile}
        canAssignAnyone={isAdmin}
      />
    </div>
  );
}