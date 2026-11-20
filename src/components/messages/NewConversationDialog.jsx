import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { displayName } from '@/lib/displayName';

export default function NewConversationDialog({ open, staff, currentUserId, currentUserName, onClose, onCreate }) {
  const [type, setType] = useState('direct');
  const [title, setTitle] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);

  useEffect(() => { if (open) { setType('direct'); setTitle(''); setSearch(''); setSelected([]); } }, [open]);

  const filtered = useMemo(() => staff.filter((s) => s.active !== false && s.user_id && s.user_id !== currentUserId && displayName(s).toLowerCase().includes(search.toLowerCase())), [staff, search, currentUserId]);

  const toggle = (id, name) => {
    setSelected((prev) => {
      const exists = prev.find((p) => p.id === id);
      if (exists) return prev.filter((p) => p.id !== id);
      if (type === 'direct' && prev.length === 1) return [{ id, name }];
      return [...prev, { id, name }];
    });
  };

  const submit = () => {
    if (selected.length === 0) return;
    const participants = [...selected, { id: currentUserId, name: currentUserName }];
    onCreate({ type, title: type === 'group' ? title || 'Group chat' : '', participant_ids: participants.map((p) => p.id), participant_names: participants.map((p) => p.name) });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>New conversation</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="flex gap-2">
            <button onClick={() => { setType('direct'); setSelected([]); }} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border', type === 'direct' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-700 border-neutral-200')}>Direct message</button>
            <button onClick={() => { setType('group'); }} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border', type === 'group' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-neutral-700 border-neutral-200')}>Group chat</button>
          </div>
          {type === 'group' && <div><Label>Group name</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. BLS Instructors" /></div>}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff..." className="pl-9" />
          </div>
          <div className="max-h-56 overflow-y-auto border border-neutral-200 rounded-lg divide-y divide-neutral-100">
            {filtered.length === 0 ? <p className="p-4 text-sm text-neutral-400 text-center">No staff with linked accounts found.</p> : filtered.map((s) => {
              const on = selected.find((p) => p.id === s.user_id);
              return (
                <button key={s.id} onClick={() => toggle(s.user_id, displayName(s))} className={cn('w-full flex items-center justify-between px-3 py-2 text-left text-sm hover:bg-neutral-50', on && 'bg-blue-50')}>
                  <span className="text-neutral-900">{displayName(s)}</span>
                  <span className={cn('w-5 h-5 rounded-full border flex items-center justify-center', on ? 'bg-blue-600 border-blue-600' : 'border-neutral-300')}>
                    {on && <span className="w-2 h-2 bg-white rounded-full" />}
                  </span>
                </button>
              );
            })}
          </div>
          {selected.length > 0 && <p className="text-xs text-neutral-500">{selected.length} selected</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={selected.length === 0}>Start</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}