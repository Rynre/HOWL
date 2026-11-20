import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Megaphone, AlertTriangle, Bell, CheckCircle2, Users, Building2, Pin } from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';

const PRIORITY = {
  urgent: { label: 'Urgent', icon: AlertTriangle, dot: 'bg-red-500', chip: 'bg-red-50 text-red-700 border-red-200' },
  important: { label: 'Important', icon: Bell, dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 border-amber-200' },
  normal: { label: 'General', icon: Megaphone, dot: 'bg-blue-500', chip: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const CATEGORY_ICON = { company: Megaphone, department: Building2, training: CheckCircle2, safety: AlertTriangle, policy: Building2 };

export default function AnnouncementCard({ announcement, hasRead, acknowledged, isAdmin, onAcknowledge, onViewReceipts }) {
  const a = announcement;
  const pri = PRIORITY[a.priority] || PRIORITY.normal;
  const PriIcon = pri.icon;
  const CatIcon = CATEGORY_ICON[a.category] || Megaphone;
  return (
    <Card className={`relative bg-white/95 border border-neutral-200/80 shadow-sm hover:shadow-md hover:border-neutral-300 transition-all rounded-2xl p-6 ${a.pinned ? 'ring-2 ring-blue-300/70' : ''}`}>
      {a.pinned && <Pin className="absolute top-5 right-5 w-4 h-4 text-blue-500 fill-blue-500" />}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-neutral-100 flex items-center justify-center shrink-0"><CatIcon className="w-5 h-5 text-neutral-600" /></div>
          <div className="min-w-0">
            <h3 className="text-xl font-semibold text-neutral-900 leading-tight tracking-tight truncate">{a.title}</h3>
            <p className="text-sm text-neutral-500 mt-1">Posted by {a.created_by_name || 'Admin'} · {a.created_date ? formatDistanceToNow(parseISO(a.created_date), { addSuffix: true }) : ''}</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${pri.chip} shrink-0`}>
          <span className={`w-2 h-2 rounded-full ${pri.dot}`} /> {pri.label}
        </span>
      </div>
      <p className="text-base text-neutral-700 whitespace-pre-wrap leading-relaxed">{a.body}</p>
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-neutral-100">
        <div className="flex items-center gap-3 text-sm text-neutral-500">
          {a.target_audience === 'all' ? <span className="inline-flex items-center gap-1.5"><Users className="w-4 h-4" /> Everyone</span> : <span>{a.target_audience}: {a.target_value}</span>}
          {a.requires_acknowledgment && <span className="inline-flex items-center gap-1.5 text-amber-700"><CheckCircle2 className="w-4 h-4" /> Acknowledgment required</span>}
        </div>
        <div className="flex items-center gap-2">
          {!a.pinned && PriIcon && <PriIcon className="w-4 h-4 text-neutral-400 hidden sm:block" />}
          {isAdmin && onViewReceipts && <Button variant="ghost" size="sm" onClick={onViewReceipts} className="h-8 text-sm">Read receipts</Button>}
          {a.requires_acknowledgment && !isAdmin && (
            acknowledged ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-green-600 font-medium"><CheckCircle2 className="w-4 h-4" /> Acknowledged</span>
            ) : (
              <Button size="sm" onClick={onAcknowledge} className="h-8 text-sm">Acknowledge</Button>
            )
          )}
        </div>
      </div>
    </Card>
  );
}