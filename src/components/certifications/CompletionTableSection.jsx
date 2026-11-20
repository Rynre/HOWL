import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, Trash2, ExternalLink } from 'lucide-react';
import SignedLink from '@/components/ui/SignedLink';

export default function CompletionTableSection({ completions, onEdit, onDelete, staffNameFor }) {
  return (
    <Card className="border border-neutral-200 overflow-hidden bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs text-neutral-500 uppercase">
            <tr>
              <th className="text-left px-4 py-2.5 font-medium">Staff</th>
              <th className="text-left px-4 py-2.5 font-medium">Course</th>
              <th className="text-left px-4 py-2.5 font-medium">Completed</th>
              <th className="text-left px-4 py-2.5 font-medium">Certificate</th>
              <th className="text-left px-4 py-2.5 font-medium">Notes</th>
              <th className="text-right px-4 py-2.5 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {completions.length === 0 && (
              <tr><td colSpan={6} className="text-center text-neutral-400 py-8">No completion records.</td></tr>
            )}
            {completions.map((c) => (
              <tr key={c.id} className="border-t border-neutral-100 hover:bg-neutral-50">
                <td className="px-4 py-2.5 font-medium text-neutral-800">{staffNameFor(c.staff_id)}</td>
                <td className="px-4 py-2.5">{c.class_type_name || '—'}</td>
                <td className="px-4 py-2.5 text-neutral-600">{c.completion_date}</td>
                <td className="px-4 py-2.5">
                  <SignedLink src={c.certificate_file_url} className="text-blue-600 hover:underline inline-flex items-center gap-1" fallback={<span className="text-neutral-300">—</span>}>
                    <ExternalLink className="w-3.5 h-3.5" /> View
                  </SignedLink>
                </td>
                <td className="px-4 py-2.5 text-neutral-500 max-w-xs truncate">{c.notes || '—'}</td>
                <td className="px-4 py-2.5 text-right">
                  {onEdit && <Button variant="ghost" size="sm" onClick={() => onEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>}
                  {onDelete && <Button variant="ghost" size="sm" onClick={() => onDelete(c)} className="text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}