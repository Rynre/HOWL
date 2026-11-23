import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import SignedImage from '@/components/ui/SignedImage';
import MultiSelectDropdown from '@/components/MultiSelectDropdown';
import { HOBBIES, HOBBY_GROUPS, INTERESTS, INTEREST_GROUPS } from '@/lib/profileOptions';
import { displayName, initials } from '@/lib/displayName';
import { Camera, Loader2, Save } from 'lucide-react';

const PRONOUNS = ['He/Him', 'She/Her', 'They/Them'];
const NONE = 'none';

// Preferred Name is the primary display name; Full Name stays the fallback.
export default function PersonalDetailsForm({ user, profile, username, saving, onSave }) {
  const { toast } = useToast();
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    preferred_name: user?.preferred_name || '',
    pronouns: user?.pronouns || '',
    bio: user?.bio || profile?.about || '',
    avatar_url: user?.avatar_url || profile?.avatar_url || '',
    username: username || '',
    phone: profile?.phone || '',
    birthday: profile?.birthday || '',
    emergency_contact: profile?.emergency_contact || '',
    hobbies: profile?.hobbies || [],
    interests: profile?.interests || [],
  });

  useEffect(() => {
    setForm((previous) => ({ ...previous, username: username || '' }));
  }, [username]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      set('avatar_url', file_uri);
      toast({ title: 'Picture added', description: 'Save your changes to apply it.' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Upload failed', description: e.message });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const payload = {
      preferred_name: form.preferred_name.trim(),
      pronouns: form.pronouns === NONE ? '' : form.pronouns,
      bio: form.bio,
      avatar_url: form.avatar_url,
      ...(form.username.trim() ? { username: form.username.trim().toLowerCase() } : {}),
    };
    if (profile) {
      Object.assign(payload, {
        phone: form.phone,
        birthday: form.birthday,
        emergency_contact: form.emergency_contact,
        hobbies: form.hobbies,
        interests: form.interests,
      });
    }
    onSave(payload);
  };

  return (
    <form onSubmit={submit}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-neutral-900">Personal Information</h3>
      </div>

      <div className="flex items-center gap-4 mb-5">
        <div className="w-16 h-16 rounded-full bg-blue-600 overflow-hidden flex items-center justify-center text-white text-lg font-semibold shrink-0">
          {form.avatar_url ? (
            <SignedImage src={form.avatar_url} alt={displayName(user)} className="w-16 h-16 object-cover" />
          ) : (
            initials(user)
          )}
        </div>
        <div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadAvatar} />
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Camera className="w-4 h-4 mr-2" />}
            {uploading ? 'Uploading...' : 'Change picture'}
          </Button>
          <p className="text-xs text-neutral-500 mt-1">Stored privately.</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Full Name</Label>
            <Input value={user?.full_name || ''} disabled className="bg-neutral-50" />
            <p className="text-xs text-neutral-500 mt-1">Change this with "Request Name Change".</p>
          </div>
          <div>
            <Label htmlFor="preferred-name">Preferred Name</Label>
            <Input
              id="preferred-name"
              value={form.preferred_name}
              onChange={(e) => set('preferred_name', e.target.value)}
              placeholder={user?.full_name || 'e.g. Mike'}
            />
            <p className="text-xs text-neutral-500 mt-1">Shown across the whole app when set.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Pronouns</Label>
            <Select value={form.pronouns || NONE} onValueChange={(v) => set('pronouns', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Prefer not to say</SelectItem>
                {PRONOUNS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Account Email</Label>
            <Input value={user?.email || ''} disabled className="bg-neutral-50" />
            <p className="text-xs text-neutral-500 mt-1">Your account email address.</p>
          </div>
          <div>
            <Label htmlFor="account-username">Username</Label>
            <Input
              id="account-username"
              value={form.username}
              onChange={(e) => set('username', e.target.value)}
              minLength={3}
              maxLength={32}
              pattern="[a-zA-Z0-9._-]{3,32}"
              autoCapitalize="none"
              autoComplete="username"
            />
            <p className="text-xs text-neutral-500 mt-1">Used to sign in; 3–32 letters, numbers, dots, underscores, or hyphens.</p>
          </div>
        </div>

        <div>
          <Label>Bio / About Me</Label>
          <Textarea value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="A short bio about yourself..." rows={4} />
        </div>

        {profile && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="555-0123" />
              </div>
              <div>
                <Label>Birthday</Label>
                <Input type="date" value={form.birthday} onChange={(e) => set('birthday', e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Emergency Contact</Label>
              <Input value={form.emergency_contact} onChange={(e) => set('emergency_contact', e.target.value)} placeholder="Name / phone / relationship" />
            </div>
            <div>
              <Label>Hobbies <span className="text-xs font-normal text-neutral-400">(up to 20 custom)</span></Label>
              <MultiSelectDropdown options={HOBBIES} groups={HOBBY_GROUPS} value={form.hobbies} onChange={(v) => set('hobbies', v)} otherMax={20} placeholder="Select hobbies..." />
            </div>
            <div>
              <Label>Interests <span className="text-xs font-normal text-neutral-400">(up to 20 custom)</span></Label>
              <MultiSelectDropdown options={INTERESTS} groups={INTEREST_GROUPS} value={form.interests} onChange={(v) => set('interests', v)} otherMax={20} placeholder="Select interests..." />
            </div>
          </>
        )}
      </div>

      <div className="flex justify-end mt-5">
        <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700">
          <Save className="w-4 h-4 mr-2" /> {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}