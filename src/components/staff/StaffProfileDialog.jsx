import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mail, Phone, BadgeCheck, IdCard, Building2, CalendarDays, UserCog, Siren, Cake, DollarSign, ShieldAlert } from 'lucide-react';
import { getLevelColor } from '@/lib/jobLevels';
import { displayName, initials } from '@/lib/displayName';
import SignedImage from '@/components/ui/SignedImage';

const EMPLOYMENT_COLORS = {
  'Full-Time': 'bg-green-100 text-green-700 border-green-200',
  'Part-Time': 'bg-blue-100 text-blue-700 border-blue-200',
  'Per Diem': 'bg-amber-100 text-amber-700 border-amber-200',
  'On Leave': 'bg-purple-100 text-purple-700 border-purple-200',
  'Probation': 'bg-orange-100 text-orange-700 border-orange-200',
  'Suspended': 'bg-rose-100 text-rose-700 border-rose-200',
  'Terminated': 'bg-neutral-200 text-neutral-600 border-neutral-300',
};

function Row({ icon: Icon, label, value }) {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) return null;
  return (
    <div className="flex items-start gap-2.5 py-1.5">
      {Icon && <Icon className="w-4 h-4 text-neutral-400 mt-1 shrink-0" />}
      <div className="min-w-0">
        <p className="text-xs text-neutral-400">{label}</p>
        <p className="text-sm text-neutral-800 break-words">{value}</p>
      </div>
    </div>
  );
}

export default function StaffProfileDialog({ staff, open, onOpenChange, canSeePayRate, canSeeNotes = false, title = 'My Profile' }) {
  if (!staff) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 py-2 max-h-[70vh] overflow-y-auto pr-1">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="w-16 h-16 rounded-full bg-blue-600 overflow-hidden flex items-center justify-center text-white text-2xl font-semibold">
              {staff.avatar_url ? (
                <SignedImage src={staff.avatar_url} alt={displayName(staff)} className="w-16 h-16 object-cover" />
              ) : (
                initials(staff)
              )}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-neutral-900">{displayName(staff)}</h3>
              {staff.preferred_name && staff.full_name && staff.preferred_name !== staff.full_name && (
                <p className="text-xs text-neutral-500">{staff.full_name}</p>
              )}
              {staff.pronouns && <p className="text-xs text-neutral-500">{staff.pronouns}</p>}
              <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${getLevelColor(staff.job_level)}`}>{staff.job_level}</span>
                {staff.employment_status && (
                  <span className={`inline-block text-xs px-2 py-1 rounded-full border ${EMPLOYMENT_COLORS[staff.employment_status] || 'bg-neutral-100 text-neutral-600 border-neutral-200'}`}>{staff.employment_status}</span>
                )}
                <span className={`text-xs font-medium ${staff.active ? 'text-green-600' : 'text-neutral-400'}`}>{staff.active ? '● Active' : '○ Inactive'}</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
            <Row icon={Mail} label="Email" value={staff.email} />
            <Row icon={Phone} label="Phone" value={staff.phone} />
            <Row icon={IdCard} label="Employee ID" value={staff.employee_id} />
            <Row icon={Building2} label="Department / Team" value={staff.department} />
            <Row icon={UserCog} label="Manager / Supervisor" value={staff.manager} />
            <Row icon={CalendarDays} label="Hire Date" value={staff.hire_date} />
            <Row icon={Cake} label="Birthday" value={staff.birthday} />
            <Row icon={Siren} label="Emergency Contact" value={staff.emergency_contact} />
            <Row icon={BadgeCheck} label="Certifications" value={staff.certifications} />
            {canSeePayRate && <Row icon={DollarSign} label="Hourly Pay Rate (USD)" value={staff.pay_rate ? `$${Number(staff.pay_rate).toFixed(2)}` : '—'} />}
          </div>
          {staff.about && (
            <div>
              <p className="text-xs text-neutral-400 mb-1">About Me</p>
              <p className="text-sm text-neutral-700 whitespace-pre-wrap">{staff.about}</p>
            </div>
          )}
          {canSeeNotes && staff.notes && (
            <div>
              <p className="text-xs text-neutral-400 mb-1 flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> Notes & Documentation</p>
              <p className="text-sm text-neutral-700 whitespace-pre-wrap">{staff.notes}</p>
            </div>
          )}
          {staff.hobbies?.length > 0 && (
            <div>
              <p className="text-xs text-neutral-400 mb-1.5">Hobbies</p>
              <div className="flex flex-wrap gap-1.5">{staff.hobbies.map((h) => <span key={h} className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">{h}</span>)}</div>
            </div>
          )}
          {staff.interests?.length > 0 && (
            <div>
              <p className="text-xs text-neutral-400 mb-1.5">Interests</p>
              <div className="flex flex-wrap gap-1.5">{staff.interests.map((i) => <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">{i}</span>)}</div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}