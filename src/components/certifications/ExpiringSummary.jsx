import React from 'react';
import { Card } from '@/components/ui/card';
import { CheckCircle2, AlertTriangle, XCircle, Award } from 'lucide-react';

export default function ExpiringSummary({ counts }) {
  const cards = [
    { key: 'total', label: 'Total Certifications', value: counts.total, icon: Award, color: 'text-neutral-700', bg: 'bg-neutral-100' },
    { key: 'active', label: 'Active', value: counts.active, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
    { key: 'expiring', label: 'Expiring (30 days)', value: counts.expiring, icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
    { key: 'expired', label: 'Expired', value: counts.expired, icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.key} className="p-4 border border-neutral-200">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg ${c.bg} flex items-center justify-center`}>
                <Icon className={`w-5 h-5 ${c.color}`} />
              </div>
              <div>
                <p className="text-2xl font-semibold text-neutral-900 leading-none">{c.value}</p>
                <p className="text-xs text-neutral-500 mt-1">{c.label}</p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}