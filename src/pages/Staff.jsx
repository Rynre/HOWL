import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/lib/data';
import { certStatus } from '@/lib/certStatus';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import usePageAccess from '@/hooks/usePageAccess';
import StaffProfileDialog from '@/components/staff/StaffProfileDialog';
import { UserPlus, Pencil, Trash2, Mail, Phone, BadgeCheck, Users, IdCard, Building2, CalendarDays, ShieldAlert, UserCog, Siren, Cake, Award, DollarSign, Eye } from 'lucide-react';

const EMPLOYMENT_STATUSES = ['Full-Time', 'Part-Time', 'Per Diem', 'On Leave', 'Probation', 'Suspended', 'Terminated'];

const STATUS_COLORS = {
  'Full-Time': 'bg-green-100 text-green-700 border-green-200',
  'Part-Time': 'bg-blue-100 text-blue-700 border-blue-200',
  'Per Diem': 'bg-amber-100 text-amber-700 border-amber-200',
  'On Leave': 'bg-purple-100 text-purple-700 border-purple-200',
  'Probation': 'bg-orange-100 text-orange-700 border-orange-200',
  'Suspended': 'bg-rose-100 text-rose-700 border-rose-200',
  'Terminated': 'bg-neutral-200 text-neutral-600 border-neutral-300',
};
import { JOB_LEVELS, getLevelColor } from '@/lib/jobLevels';
import MultiSelectDropdown from '@/components/MultiSelectDropdown';
import { HOBBIES, HOBBY_GROUPS, INTERESTS, INTEREST_GROUPS } from '@/lib/profileOptions';
import { displayName } from '@/lib/displayName';

export default function Staff() {
  const [staff, setStaff] = useState([]);
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ full_name: '', employee_id: '', birthday: '', email: '', phone: '', department: '', hire_date: '', employment_status: 'Full-Time', manager: '', emergency_contact: '', job_level: 'Emergency Medical Response Instructor', certifications: '', about: '', notes: '', hobbies: [], interests: [], active: true });
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'owner';
  const { can } = usePageAccess();
  const canCreate = can('staff', 'create');
  const canEdit = can('staff', 'edit');
  const canDelete = can('staff', 'delete');
  const canSeePayRate = (p) => isAdmin || (p && p.user_id === user?.id);
  const [viewing, setViewing] = useState(null);

  const loadStaff = async () => {
  setLoading(true);

  try {
  const response = await fetch('http://localhost:3001/api/staff-profiles');

  const data = await response.json();

  setStaff(data || []);

  try {
    const c = await base44.entities.StaffCertification.list('-created_date', 5000);
    setCerts(c || []);
  } catch (_) {}
} catch (e) {
  toast({
    variant: 'destructive',
    title: 'Failed to load staff'
  });
} finally {
  setLoading(false);
      }
};

  React.useEffect(() => { loadStaff(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ full_name: '', employee_id: '', email: '', phone: '', department: '', hire_date: '', employment_status: 'Full-Time', manager: '', emergency_contact: '', job_level: 'Emergency Medical Response Instructor', certifications: '', about: '', notes: '', hobbies: [], interests: [], pay_rate: 0, active: true });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({ full_name: s.full_name, employee_id: s.employee_id || '', birthday: s.birthday || '', email: s.email || '', phone: s.phone || '', department: s.department || '', hire_date: s.hire_date || '', employment_status: s.employment_status || 'Full-Time', manager: s.manager || '', emergency_contact: s.emergency_contact || '', job_level: s.job_level, certifications: s.certifications || '', about: s.about || '', notes: s.notes || '', hobbies: s.hobbies || [], interests: s.interests || [], pay_rate: s.pay_rate ?? 0, active: s.active });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.full_name) {
      toast({ variant: 'destructive', title: 'Name is required' });
      return;
    }
    try {
      if (editing) {
        await base44.entities.StaffProfile.update(editing.id, form);
        toast({ title: 'Profile updated' });
      } else {
        await base44.entities.StaffProfile.create(form);
        toast({ title: 'Staff member added' });
      }
      setModalOpen(false);
      loadStaff();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e.message });
    }
  };

  const remove = async (s) => {
    if (!confirm(`Remove ${s.full_name}?`)) return;
    try {
      await base44.entities.StaffProfile.delete(s.id);
      toast({ title: 'Staff removed' });
      loadStaff();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Delete failed' });
    }
  };

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Staff Profiles</h1>
          <p className="text-sm text-neutral-500 mt-1">Manage instructors and their job levels</p>
        </div>
        {canCreate && (
          <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
            <UserPlus className="w-4 h-4 mr-2" /> Add Staff
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : staff.length === 0 ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <Users className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No staff profiles yet. Add your first instructor.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {staff.map((s) => (
            <Card key={s.id} onClick={() => setViewing(s)} className="p-5 border border-neutral-200 hover:shadow-md transition-shadow cursor-pointer">
              <div className="flex items-start justify-between mb-3">
                <div className="w-11 h-11 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold">
                  {s.full_name.charAt(0).toUpperCase()}
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${getLevelColor(s.job_level)}`}>
                  {s.job_level}
                </span>
              </div>
              <h3 className="font-semibold text-neutral-900">{displayName(s)}</h3>
              {s.preferred_name && s.full_name && s.preferred_name !== s.full_name && (
                <p className="text-[11px] text-neutral-400">{s.full_name}</p>
              )}
              {s.email && (
                <p className="text-xs text-neutral-500 flex items-center gap-1.5 mt-1"><Mail className="w-3 h-3" /> {s.email}</p>
              )}
              {s.phone && (
                <p className="text-xs text-neutral-500 flex items-center gap-1.5 mt-0.5"><Phone className="w-3 h-3" /> {s.phone}</p>
              )}
              {s.certifications && (
                <p className="text-xs text-neutral-500 flex items-center gap-1.5 mt-0.5"><BadgeCheck className="w-3 h-3" /> {s.certifications}</p>
              )}
              {(s.employee_id || s.department || s.manager || s.hire_date) && (
                <div className="mt-2 space-y-0.5">
                  {s.employee_id && <p className="text-xs text-neutral-500 flex items-center gap-1.5"><IdCard className="w-3 h-3" /> {s.employee_id}</p>}
                  {s.department && <p className="text-xs text-neutral-500 flex items-center gap-1.5"><Building2 className="w-3 h-3" /> {s.department}</p>}
                  {s.manager && <p className="text-xs text-neutral-500 flex items-center gap-1.5"><UserCog className="w-3 h-3" /> {s.manager}</p>}
                  {s.hire_date && <p className="text-xs text-neutral-500 flex items-center gap-1.5"><CalendarDays className="w-3 h-3" /> Hired {s.hire_date}</p>}
                  {s.birthday && <p className="text-xs text-neutral-500 flex items-center gap-1.5"><Cake className="w-3 h-3" /> {s.birthday}</p>}
                </div>
              )}
              {s.emergency_contact && (
                <p className="text-xs text-neutral-500 flex items-center gap-1.5 mt-0.5"><Siren className="w-3 h-3" /> {s.emergency_contact}</p>
              )}
              {isAdmin && s.notes && (
                <p className="text-xs text-neutral-600 mt-2 line-clamp-2 flex items-start gap-1.5"><ShieldAlert className="w-3 h-3 mt-0.5 shrink-0" /> {s.notes}</p>
              )}
              {s.about && (
                <p className="text-xs text-neutral-600 mt-2 line-clamp-2">{s.about}</p>
              )}
              {s.hobbies?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {s.hobbies.map((h) => (
                    <span key={h} className="text-[10px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">{h}</span>
                  ))}
                </div>
              )}
              {s.interests?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {s.interests.map((i) => (
                    <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">{i}</span>
                  ))}
                </div>
              )}
              {(() => {
                if (!isAdmin && s.user_id !== user?.id) return null;
                const mine = certs.filter((c) => c.staff_id === s.id);
                const act = mine.filter((c) => certStatus(c.expiration_date) === 'active').length;
                const soon = mine.filter((c) => certStatus(c.expiration_date) === 'expiring').length;
                const exp = mine.filter((c) => certStatus(c.expiration_date) === 'expired').length;
                return (
                  <Link to={`/certifications?staff=${s.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 mt-2 text-xs text-neutral-600 hover:text-red-700 transition-colors">
                    <Award className="w-3.5 h-3.5" />
                    <span>{act} active</span>
                    {soon > 0 && <span className="text-amber-600">· {soon} expiring</span>}
                    {exp > 0 && <span className="text-red-600">· {exp} expired</span>}
                    <span className="text-neutral-400 ml-auto">{isAdmin ? 'Manage →' : 'View →'}</span>
                  </Link>
                );
              })()}
              <div className="flex items-center gap-2 pt-3 mt-3 border-t border-neutral-100">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {s.employment_status && (
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border ${STATUS_COLORS[s.employment_status] || 'bg-neutral-100 text-neutral-600 border-neutral-200'}`}>
                      {s.employment_status}
                    </span>
                  )}
                  <span className={`text-[11px] font-medium ${s.active ? 'text-green-600' : 'text-neutral-400'}`}>
                    {s.active ? '● Active' : '○ Inactive'}
                  </span>
                </div>
                {(canEdit || canDelete) && (
                  <div className="ml-auto flex gap-1">
                    {canEdit && <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openEdit(s); }}><Pencil className="w-3.5 h-3.5" /></Button>}
                    {canDelete && <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); remove(s); }} className="text-red-600 hover:text-red-700 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>}
                  </div>
                )}
                {!canEdit && !canDelete && (
                  <span className="ml-auto text-xs text-neutral-400 flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> View</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Staff Profile' : 'Add Staff Profile'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {editing?.name_change_request && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
                <p className="font-medium text-amber-800 flex items-center gap-1.5"><ShieldAlert className="w-4 h-4" /> Pending name change request</p>
                <p className="text-amber-700 mt-0.5">Requested: "{editing.name_change_request}"</p>
                <p className="text-xs text-amber-600 mt-1">Update the Full Name field below to approve, then clear the request.</p>
              </div>
            )}
            <div>
              <Label>Full Name *</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Jane Smith" />
            </div>
            <div>
              <Label>Job Level</Label>
              <Select value={form.job_level} onValueChange={(v) => setForm({ ...form, job_level: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {JOB_LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jane@redcross.org" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="555-0123" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Employee ID</Label>
                <Input value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} placeholder="RC-00123" />
              </div>
              <div>
                <Label>Hire Date</Label>
                <Input type="date" value={form.hire_date} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Birthday <span className="text-xs font-normal text-neutral-400">(optional)</span></Label>
              <Input type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Employment Status</Label>
                <Select value={form.employment_status} onValueChange={(v) => setForm({ ...form, employment_status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_STATUSES.map((st) => <SelectItem key={st} value={st}>{st}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Department / Team</Label>
                <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Aquatics, Disaster Response..." />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Manager / Supervisor</Label>
                <Input value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })} placeholder="Supervisor name" />
              </div>
              <div>
                <Label>Emergency Contact</Label>
                <Input value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} placeholder="Name / phone" />
              </div>
            </div>
            <div>
              <Label>Certifications</Label>
              <Input value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} placeholder="CPR, AED, First Aid" />
            </div>
            {canSeePayRate(editing) && (
              <div>
                <Label>Hourly Pay Rate (USD)</Label>
                <div className="relative">
                  <DollarSign className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <Input type="number" min="0.00" step="0.01" value={form.pay_rate ?? 0} onChange={(e) => setForm({ ...form, pay_rate: parseFloat(e.target.value) || 0 })} className="pl-8" placeholder="0.00" />
                </div>
                <p className="text-xs text-neutral-400 mt-1">Used by the Payroll calculator. Only visible to you and admins.</p>
              </div>
            )}
            <div>
              <Label>About Me</Label>
              <Textarea value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} placeholder="A short bio about this staff member..." rows={3} />
            </div>
            <div>
              <Label>Notes & Documentation</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Performance notes, training records, incident documentation..." rows={3} />
            </div>
            <div>
              <Label>Hobbies <span className="text-xs font-normal text-neutral-400">(up to 20 custom)</span></Label>
              <MultiSelectDropdown options={HOBBIES} groups={HOBBY_GROUPS} value={form.hobbies} onChange={(v) => setForm({ ...form, hobbies: v })} otherMax={20} placeholder="Select hobbies..." />
            </div>
            <div>
              <Label>Interests <span className="text-xs font-normal text-neutral-400">(up to 20 custom)</span></Label>
              <MultiSelectDropdown options={INTERESTS} groups={INTEREST_GROUPS} value={form.interests} onChange={(v) => setForm({ ...form, interests: v })} otherMax={20} placeholder="Select interests..." />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="active" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded" />
              <Label htmlFor="active" className="text-sm font-normal cursor-pointer">Active staff member</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">{editing ? 'Save Changes' : 'Add Staff'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StaffProfileDialog
        staff={viewing}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        canSeePayRate={canSeePayRate(viewing)}
        canSeeNotes={isAdmin}
        title={`${displayName(viewing)} — Profile`}
      />
    </div>
  );
}