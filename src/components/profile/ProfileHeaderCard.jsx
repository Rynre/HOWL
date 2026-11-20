import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import SignedImage from '@/components/ui/SignedImage';
import { displayName, initials } from '@/lib/displayName';
import { Pencil, AlertCircle, ShieldCheck } from 'lucide-react';

export default function ProfileHeaderCard({ user, request, onRequest, onCancel }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const name = displayName(user);

  return (
    <Card className="p-6 border border-neutral-200">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-full bg-blue-600 overflow-hidden flex items-center justify-center text-white text-xl font-semibold shrink-0">
            {user?.avatar_url ? (
              <SignedImage src={user.avatar_url} alt={name} className="w-16 h-16 object-cover" />
            ) : (
              initials(user)
            )}
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold text-lg text-neutral-900 truncate">{name}</h2>
            {user?.preferred_name && user?.full_name && user.preferred_name !== user.full_name && (
              <p className="text-xs text-neutral-500 truncate">{user.full_name}</p>
            )}
            <p className="text-xs text-neutral-500 mt-1">
              {[user?.pronouns, user?.email].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => { setValue(request || ''); setOpen(true); }}>
          <Pencil className="w-4 h-4 mr-2" /> Request Name Change
        </Button>
      </div>

      {request && (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-800 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" /> Name change requested
          </p>
          <p className="text-sm text-amber-700 mt-0.5">Requested: "{request}"</p>
          <p className="text-xs text-amber-600 mt-1">Awaiting admin review.</p>
          <Button variant="ghost" size="sm" className="mt-2 h-7 text-amber-700 hover:bg-amber-100" onClick={onCancel}>
            Cancel request
          </Button>
        </div>
      )}

      <p className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-500 flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5" /> Your legal name is changed by an administrator. Your preferred name updates everywhere immediately.
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a Name Change</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-neutral-500">Enter your requested legal name and an administrator will review it.</p>
            <div>
              <Label>Current Name</Label>
              <Input value={user?.full_name || ''} disabled className="bg-neutral-50" />
            </div>
            <div>
              <Label>Requested Name</Label>
              <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Your requested full name" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              className="bg-blue-600 hover:bg-blue-700"
              onClick={async () => {
                const ok = await onRequest(value.trim());
                if (ok) setOpen(false);
              }}
            >
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}