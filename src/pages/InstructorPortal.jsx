import React, { useState, useEffect } from 'react';
import { list, create, update, invoke } from '@/lib/offline/repo';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import StaffProfileDialog from '@/components/staff/StaffProfileDialog';
import SignedImage from '@/components/ui/SignedImage';
import { LogIn, LogOut, Clock, FileText, Calendar, Check, Coffee, Utensils, UserCircle } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { getLevelColor } from '@/lib/jobLevels';
import { displayName, initials } from '@/lib/displayName';

export default function InstructorPortal() {
  const [staff, setStaff] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [timeEntries, setTimeEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesModal, setNotesModal] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [notesText, setNotesText] = useState('');
  const [attendance, setAttendance] = useState(0);
  const { toast } = useToast();
  const { user } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const isStaffUser = !['admin', 'owner'].includes(user?.role);
  const myProfile = staff.find((s) => s.user_id === user?.id);
  const visibleStaff = isStaffUser ? (myProfile ? [myProfile] : []) : staff;

  useEffect(() => {
    (async () => {
      try {
        const { data: staffData } = await list('StaffProfile', { active: true });
        setStaff(staffData || []);
        const me = staffData?.find((s) => s.user_id === user?.id);
        if (me?.id) setSelectedStaffId(me.id);
        else if (staffData?.length) setSelectedStaffId(staffData[0].id);
      } catch (e) {
        toast({ variant: 'destructive', title: 'Failed to load staff' });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedStaffId) return;
    (async () => {
      setLoading(true);
      try {
        const [{ data: classes }, { data: entries }] = await Promise.all([
          list('ScheduledClass', { instructor_id: selectedStaffId }),
          list('TimeEntry', { staff_id: selectedStaffId }),
        ]);
        const now = new Date();
        const sorted = (classes || [])
          .filter((c) => c.status !== 'cancelled')
          .sort((a, b) => {
            const aPast = new Date(a.start_time) < now;
            const bPast = new Date(b.start_time) < now;
            if (aPast !== bPast) return aPast ? 1 : -1;
            return new Date(a.start_time) - new Date(b.start_time);
          });
        setAssignedClasses(sorted);
        setTimeEntries(entries || []);
      } catch (e) {
        toast({ variant: 'destructive', title: 'Failed to load assignments' });
      } finally {
        setLoading(false);
      }
    })();
  }, [selectedStaffId]);

  const selectedStaff = staff.find((s) => s.id === selectedStaffId);

  const refreshEntries = async () => {
    const { data: entries } = await list('TimeEntry', { staff_id: selectedStaffId });
    setTimeEntries(entries || []);
  };

  const activeEntry = () => timeEntries.find((t) => t.staff_id === selectedStaffId && t.clock_in && !t.clock_out);

  const clockIn = async () => {
    if (!selectedStaffId) return;
    const now = new Date();
    let lat = null, lng = null, locationLabel = '';
    // Location is only worth asking for when there is a connection to record it.
    if (navigator.onLine && navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, enableHighAccuracy: false })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        locationLabel = `GPS ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      } catch {
        // Permission denied / unavailable — still allow clock in without location
      }
    }
    try {
      const { pending } = await create('TimeEntry', {
        staff_id: selectedStaffId,
        user_id: user?.id || '',
        staff_name: selectedStaff ? displayName(selectedStaff) : '',
        clock_in: now.toISOString(),
        status: 'working',
        total_break_minutes: 0,
        total_lunch_minutes: 0,
        approval_status: 'pending',
        clock_in_lat: lat,
        clock_in_lng: lng,
        clock_in_location: locationLabel,
        notes: '',
      });
      toast({
        title: 'Clocked in',
        description: `${format(now, 'h:mm a')}${locationLabel ? ` · ${locationLabel}` : ''}${pending ? ' · saved on this device' : ''}`,
      });
      await refreshEntries();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Clock in failed' });
    }
  };

  const setStatus = async (status) => {
    const active = activeEntry();
    if (!active) return;
    try {
      await update('TimeEntry', active.id, { status });
      await refreshEntries();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Update failed' });
    }
  };

  const startBreak = async () => {
    const active = activeEntry();
    if (!active) return;
    try {
      await update('TimeEntry', active.id, { status: 'on_break', break_start: new Date().toISOString() });
      toast({ title: 'On Break', description: format(new Date(), 'h:mm a') });
      await refreshEntries();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed' });
    }
  };

  const endBreak = async () => {
    const active = activeEntry();
    if (!active || !active.break_start) return;
    const now = new Date();
    const mins = Math.round((now - new Date(active.break_start)) / 60000);
    const total = (active.total_break_minutes || 0) + mins;
    try {
      await update('TimeEntry', active.id, { status: 'working', break_end: now.toISOString(), total_break_minutes: total, break_start: null });
      toast({ title: 'Break ended', description: `${mins} min` });
      await refreshEntries();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed' });
    }
  };

  const startLunch = async () => {
    const active = activeEntry();
    if (!active) return;
    try {
      await update('TimeEntry', active.id, { status: 'on_lunch', lunch_start: new Date().toISOString() });
      toast({ title: 'On Lunch', description: format(new Date(), 'h:mm a') });
      await refreshEntries();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed' });
    }
  };

  const endLunch = async () => {
    const active = activeEntry();
    if (!active || !active.lunch_start) return;
    const now = new Date();
    const mins = Math.round((now - new Date(active.lunch_start)) / 60000);
    const total = (active.total_lunch_minutes || 0) + mins;
    try {
      await update('TimeEntry', active.id, { status: 'working', lunch_end: now.toISOString(), total_lunch_minutes: total, lunch_start: null });
      toast({ title: 'Lunch ended', description: `${mins} min` });
      await refreshEntries();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed' });
    }
  };

  const clockOut = async () => {
    const active = activeEntry();
    if (!active) return;
    const now = new Date();
    const patch = { clock_out: now.toISOString(), status: 'clocked_out' };
    if (active.status === 'on_break' && active.break_start) {
      const mins = Math.round((now - new Date(active.break_start)) / 60000);
      patch.total_break_minutes = (active.total_break_minutes || 0) + mins;
      patch.break_end = patch.clock_out;
      patch.break_start = null;
    } else if (active.status === 'on_lunch' && active.lunch_start) {
      const mins = Math.round((now - new Date(active.lunch_start)) / 60000);
      patch.total_lunch_minutes = (active.total_lunch_minutes || 0) + mins;
      patch.lunch_end = patch.clock_out;
      patch.lunch_start = null;
    }
    const previous = { ...active };
    // Optimistic: apply the clock-out patch immediately
    setTimeEntries((prev) => prev.map((t) => t.id === active.id ? { ...t, ...patch } : t));
    try {
      await update('TimeEntry', active.id, patch);
      toast({ title: 'Clocked out', description: format(now, 'h:mm a') });
      await refreshEntries();
    } catch (e) {
      // Revert to the previous entry state
      setTimeEntries((prev) => prev.map((t) => t.id === active.id ? previous : t));
      toast({ variant: 'destructive', title: 'Clock out failed' });
    }
  };

  const openNotes = (cls) => {
    setEditingClass(cls);
    setNotesText(cls.notes || '');
    setAttendance(cls.attendance_count || 0);
    setNotesModal(true);
  };

  const saveNotes = async () => {
    try {
      const { pending } = await invoke('completeScheduledClass', {
        scheduled_class_id: editingClass.id,
        notes: notesText,
        attendance_count: Number(attendance),
      });
      toast({
        title: pending ? 'Notes saved on this device' : 'Notes saved',
        description: pending ? 'They sync when you reconnect' : 'Class marked complete',
      });
      setNotesModal(false);
      if (pending) {
        setAssignedClasses((prev) =>
          prev.map((c) =>
            c.id === editingClass.id
              ? { ...c, notes: notesText, attendance_count: Number(attendance), status: 'completed' }
              : c
          )
        );
      } else {
        const { data: classes } = await list('ScheduledClass', { instructor_id: selectedStaffId });
        const now = new Date();
        const sorted = (classes || [])
          .filter((c) => c.status !== 'cancelled')
          .sort((a, b) => {
            const aPast = new Date(a.start_time) < now;
            const bPast = new Date(b.start_time) < now;
            if (aPast !== bPast) return aPast ? 1 : -1;
            return new Date(a.start_time) - new Date(b.start_time);
          });
        setAssignedClasses(sorted);
      }
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed' });
    }
  };

  const active = activeEntry();
  const clockedIn = !!active;
  const firstName = selectedStaff?.full_name?.split(' ')[0] || 'Instructor';

  const statusLabel = !active ? 'Clocked Out' : active.status === 'working' ? 'Working' : active.status === 'on_break' ? 'On Break' : 'On Lunch';
  const statusColor = !active ? 'text-neutral-500' : active.status === 'working' ? 'text-green-600' : 'text-amber-600';
  const dotColor = !active ? 'bg-neutral-300' : active.status === 'working' ? 'bg-green-500' : 'bg-amber-500';

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Instructor Portal</h1>
          <p className="text-sm text-neutral-500 mt-1">Clock in/out and manage class notes</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-64">
            <ResponsiveSelect
              value={selectedStaffId}
              onValueChange={setSelectedStaffId}
              options={visibleStaff.map((s) => ({ value: s.id, label: displayName(s) }))}
              placeholder="Select instructor..."
              title="Select Instructor"
              disabled={isStaffUser && visibleStaff.length <= 1}
            />
          </div>
          {myProfile && (
            <Button variant="outline" onClick={() => setProfileOpen(true)}>
              <UserCircle className="w-4 h-4 mr-2" /> My Profile
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : isStaffUser && !myProfile ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <UserCircle className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-600 font-medium">Your account isn't linked to a staff profile</p>
          <p className="text-sm text-neutral-400 mt-1">Please contact an administrator to set up your profile.</p>
        </Card>
      ) : !selectedStaff ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <p className="text-neutral-500">Select an instructor to view their portal.</p>
        </Card>
      ) : (
        <>
          <Card className="p-6 border border-neutral-200 mb-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-blue-600 overflow-hidden flex items-center justify-center text-white text-xl font-semibold">
                  {selectedStaff.avatar_url ? (
                    <SignedImage src={selectedStaff.avatar_url} alt={displayName(selectedStaff)} className="w-14 h-14 object-cover" />
                  ) : (
                    initials(selectedStaff)
                  )}
                </div>
                <div>
                  <h2 className="font-semibold text-lg text-neutral-900">{displayName(selectedStaff)}</h2>
                  {selectedStaff.pronouns && <p className="text-xs text-neutral-500">{selectedStaff.pronouns}</p>}
                  <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full mt-1 ${getLevelColor(selectedStaff.job_level)}`}>
                    {selectedStaff.job_level}
                  </span>
                  {selectedStaff.certifications && (
                    <p className="text-xs text-neutral-500 mt-1">{selectedStaff.certifications}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs text-neutral-500">Status</p>
                  <p className={`text-sm font-semibold flex items-center gap-1.5 ${statusColor}`}>
                    <span className={`w-2 h-2 rounded-full ${dotColor} ${clockedIn ? 'animate-pulse' : ''}`}></span>
                    {statusLabel}
                  </p>
                </div>
                {!clockedIn ? (
                  <Button onClick={clockIn} className="bg-green-600 hover:bg-green-700">
                    <LogIn className="w-4 h-4 mr-2" /> Clock In
                  </Button>
                ) : active.status === 'working' ? (
                  <div className="flex items-center gap-2">
                    <Button onClick={startBreak} variant="outline" size="sm" className="border-amber-200 text-amber-700 hover:bg-amber-50">
                      <Coffee className="w-4 h-4 mr-1.5" /> Break
                    </Button>
                    <Button onClick={startLunch} variant="outline" size="sm" className="border-amber-200 text-amber-700 hover:bg-amber-50">
                      <Utensils className="w-4 h-4 mr-1.5" /> Lunch
                    </Button>
                    <Button onClick={clockOut} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">
                      <LogOut className="w-4 h-4 mr-1.5" /> Clock Out
                    </Button>
                  </div>
                ) : active.status === 'on_break' ? (
                  <div className="flex items-center gap-2">
                    <Button onClick={endBreak} className="bg-amber-600 hover:bg-amber-700">
                      <Coffee className="w-4 h-4 mr-1.5" /> End Break
                    </Button>
                    <Button onClick={clockOut} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">
                      <LogOut className="w-4 h-4 mr-1.5" /> Clock Out
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button onClick={endLunch} className="bg-amber-600 hover:bg-amber-700">
                      <Utensils className="w-4 h-4 mr-1.5" /> End Lunch
                    </Button>
                    <Button onClick={clockOut} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">
                      <LogOut className="w-4 h-4 mr-1.5" /> Clock Out
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" /> Assigned Classes
              </h3>
              {assignedClasses.length === 0 ? (
                <Card className="p-8 border border-neutral-200 text-center">
                  <Calendar className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                  <p className="text-sm text-neutral-400">No classes assigned</p>
                </Card>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {assignedClasses.map((c) => {
                    const isPast = new Date(c.start_time) < new Date();
                    return (
                      <Card key={c.id} className={`p-4 border ${c.status === 'completed' ? 'border-green-200 bg-green-50/30' : 'border-neutral-200'}`}>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-sm text-neutral-900">{c.class_type_name}</p>
                            <p className="text-xs text-neutral-500 mt-1">{format(parseISO(c.start_time), 'EEE, MMM d · h:mm a')}</p>
                            <p className="text-xs text-neutral-500">{format(parseISO(c.end_time), 'h:mm a')} · {c.location}</p>
                          </div>
                          {c.status === 'completed' && (
                            <span className="text-xs font-medium text-green-600 flex items-center gap-1"><Check className="w-3 h-3" /> Done</span>
                          )}
                        </div>
                        {isPast && c.status !== 'completed' && (
                          <Button variant="outline" size="sm" className="mt-3 text-xs" onClick={() => openNotes(c)}>
                            <FileText className="w-3.5 h-3.5 mr-1" /> Add Notes
                          </Button>
                        )}
                        {c.notes && (
                          <div className="mt-2 pt-2 border-t border-neutral-100">
                            <p className="text-xs text-neutral-600 line-clamp-2">{c.notes}</p>
                            {c.attendance_count > 0 && <p className="text-xs text-neutral-500 mt-1">{c.attendance_count} attended</p>}
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" /> Recent Time Entries
              </h3>
              {timeEntries.length === 0 ? (
                <Card className="p-8 border border-neutral-200 text-center">
                  <Clock className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                  <p className="text-sm text-neutral-400">No time entries yet</p>
                </Card>
              ) : (
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {timeEntries.slice(0, 20).map((t) => (
                    <Card key={t.id} className="p-3 border border-neutral-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium text-neutral-900">{format(parseISO(t.clock_in), 'EEE, MMM d')}</p>
                          <p className="text-xs text-neutral-500">
                            In: {format(parseISO(t.clock_in), 'h:mm a')}
                            {t.clock_out && ` → Out: ${format(parseISO(t.clock_out), 'h:mm a')}`}
                          </p>
                          {!!t.total_break_minutes && <p className="text-xs text-neutral-400">Break: {t.total_break_minutes}m</p>}
                          {!!t.total_lunch_minutes && <p className="text-xs text-neutral-400">Lunch: {t.total_lunch_minutes}m</p>}
                        </div>
                        {t.clock_out ? (
                          <span className="text-xs font-medium text-neutral-700">
                            {Math.max(0, ((new Date(t.clock_out) - new Date(t.clock_in)) / 60000 - (t.total_break_minutes || 0) - (t.total_lunch_minutes || 0)) / 60).toFixed(1)}h
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-green-600 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span> Active
                          </span>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Dialog open={notesModal} onOpenChange={setNotesModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Class Notes — {editingClass?.class_type_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Date & Time</Label>
              <p className="text-sm text-neutral-600 mt-1">
                {editingClass && format(parseISO(editingClass.start_time), 'EEEE, MMM d · h:mm a')}
              </p>
            </div>
            <div>
              <Label>Attendance Count</Label>
              <Input type="number" min="0" value={attendance} onChange={(e) => setAttendance(e.target.value)} />
            </div>
            <div>
              <Label>Instructor Notes</Label>
              <Textarea value={notesText} onChange={(e) => setNotesText(e.target.value)} placeholder="How did the class go? Any observations..." rows={5} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotesModal(false)}>Cancel</Button>
            <Button onClick={saveNotes} className="bg-blue-600 hover:bg-blue-700">Save & Mark Complete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StaffProfileDialog
        staff={myProfile || selectedStaff}
        open={profileOpen}
        onOpenChange={setProfileOpen}
        canSeePayRate={user?.role === 'admin' || user?.role === 'owner' || (myProfile && myProfile.user_id === user?.id)}
      />
    </div>
  );
}