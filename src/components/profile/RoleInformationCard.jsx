import React from 'react';
import { Card } from '@/components/ui/card';
import { ShieldCheck, CircleUser, BadgeCheck } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { roleLabel, permissionLevelLabel, accountStatusLabel, isAdminRole } from '@/lib/roles';

function InfoRow({ label, value, muted }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm text-neutral-500">{label}</span>
      <span className={`text-sm font-medium text-right ${muted ? 'text-neutral-500' : 'text-neutral-900'}`}>{value}</span>
    </div>
  );
}

// Mirrors the account's actual assigned role and access level, so the role on
// screen always matches the permissions attached to the account.
export default function RoleInformationCard({ user, username }) {
  const joined = user?.created_date ? format(parseISO(user.created_date), 'MMM d, yyyy') : '—';
  const admin = isAdminRole(user?.role);

  return (
    <Card className="p-6 border border-neutral-200">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" /> Role Information
        </h3>
        <span className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${admin ? 'bg-red-50 text-red-700 border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
          {permissionLevelLabel(user)}
        </span>
      </div>

      <div className="divide-y divide-neutral-100">
        <InfoRow label="Current Role" value={roleLabel(user)} />
        <InfoRow label="Account Status" value={accountStatusLabel(user)} />
        <InfoRow label="Date Joined" value={joined} />
        <InfoRow
          label="Username"
          value={username || 'Not set'}
          muted={!username}
        />
      </div>

      <p className="mt-3 text-xs text-neutral-500 flex items-start gap-1.5">
        {admin ? <BadgeCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <CircleUser className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
        Roles are managed by an administrator. Changes appear here automatically.
      </p>
    </Card>
  );
}