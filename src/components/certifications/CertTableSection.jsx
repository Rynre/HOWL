import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, Trash2, ExternalLink, CheckCircle2 } from 'lucide-react';
import { statusBadge } from '@/lib/certStatus';
import SignedLink from '@/components/ui/SignedLink';

export default function CertTableSection({ certs, onEdit, onDelete, staffNameFor }) {
  return (
    <Card className="border border-neutral-200 overflow-hidden bg-white">
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs text-neutral-500 uppercase">
            <tr>
              <th className="text-left px-4 py-2.5 font-medium">Staff</th>
              <th className="text-left px-4 py-2.5 font-medium">Certification</th>
              <th className="text-left px-4 py-2.5 font-medium">Cert #</th>
              <th className="text-left px-4 py-2.5 font-medium">Expires</th>
              <th className="text-left px-4 py-2.5 font-medium">Status</th>
              <th className="text-left px-4 py-2.5 font-medium">Teaches</th>
              <th className="text-left px-4 py-2.5 font-medium">Card</th>
              <th className="text-right px-4 py-2.5 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {certs.length === 0 && (
              <tr><td colSpan={8} className="text-center text-neutral-400 py-8">No certifications.</td></tr>
            )}
            {certs.map((c) => {
              const badge = statusBadge(c.expiration_date);
              return (
                <tr key={c.id} className="border-t border-neutral-100 hover:bg-neutral-50">
                  <td className="px-4 py-2.5 font-medium text-neutral-800">{staffNameFor(c.staff_id)}</td>
                  <td className="px-4 py-2.5">{c.certification_name}</td>
                  <td className="px-4 py-2.5 text-neutral-500">{c.certification_number || '—'}</td>
                  <td className="px-4 py-2.5 text-neutral-600">{c.expiration_date || 'No expiration'}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border ${badge.className}`}>{badge.label}</span>
                  </td>
                  <td className="px-4 py-2.5 text-neutral-500">{(c.qualified_classes || []).length || 0} classes</td>
                  <td className="px-4 py-2.5">
                    <SignedLink src={c.certificate_file_url} className="text-blue-600 hover:underline inline-flex items-center gap-1" fallback={<span className="text-neutral-300 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 opacity-30" />—</span>}>
                      <ExternalLink className="w-3.5 h-3.5" /> View
                    </SignedLink>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {onEdit && <Button variant="ghost" size="sm" onClick={() => onEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>}
                    {onDelete && <Button variant="ghost" size="sm" onClick={() => onDelete(c)} className="text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Mobile stacked cards */}
      <div className="md:hidden divide-y divide-neutral-100">
        {certs.length === 0 && <p className="text-center text-neutral-400 py-8">No certifications.</p>}
        {certs.map((c) => {
          const badge = statusBadge(c.expiration_date);
          return (
            <div key={c.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-neutral-800 truncate">{staffNameFor(c.staff_id)}</p>
                  <p className="text-sm truncate">{c.certification_name}</p>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded-full border ${badge.className} shrink-0`}>{badge.label}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                <span>Cert #: {c.certification_number || '—'}</span>
                <span>Expires: {c.expiration_date || 'No expiration'}</span>
                <span>Teaches: {(c.qualified_classes || []).length || 0} classes</span>
              </div>
              <div className="flex items-center justify-between">
                <SignedLink src={c.certificate_file_url} className="text-blue-600 hover:underline inline-flex items-center gap-1 text-xs" fallback={<span className="text-xs text-neutral-400">No card</span>}>
                  <ExternalLink className="w-3.5 h-3.5" /> View Card
                </SignedLink>
                <div className="flex gap-1">
                  {onEdit && <Button variant="ghost" size="sm" onClick={() => onEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>}
                  {onDelete && <Button variant="ghost" size="sm" onClick={() => onDelete(c)} className="text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}