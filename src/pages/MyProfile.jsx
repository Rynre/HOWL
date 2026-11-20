import React, { useEffect, useState } from 'react';
import { base44 } from '@/lib/data';
import { useAuth } from '@/lib/AuthContext';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { displayName } from '@/lib/displayName';
import ProfileHeaderCard from '@/components/profile/ProfileHeaderCard';
import RoleInformationCard from '@/components/profile/RoleInformationCard';
import PersonalDetailsForm from '@/components/profile/PersonalDetailsForm';
import AccountSettingsCard from '@/components/profile/AccountSettingsCard';

export default function MyProfile() {
  const { user, logout, checkUserAuth } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [mine, setup] = await Promise.all([
        base44.entities.StaffProfile.filter({ user_id: user.id }, { limit: 1 }),
        base44.functions.invoke('getPendingSetup', {}).catch(() => null),
      ]);
      setProfile(mine.items[0] || null);
      setUsername(setup?.data?.username || '');
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load profile' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (user?.id) load(); }, [user?.id]);

  const save = async (patch) => {
    setSaving(true);
    try {
      await base44.functions.invoke('updateMyProfile', patch);
      toast({ title: 'Profile saved' });
      await checkUserAuth();
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e?.response?.data?.error || e.message });
    } finally {
      setSaving(false);
    }
  };

  const requestNameChange = async (name) => {
    if (!name) {
      toast({ variant: 'destructive', title: 'Enter a requested name' });
      return false;
    }
    try {
      await base44.functions.invoke('updateMyProfile', { name_change_request: name });
      toast({ title: 'Name change requested', description: 'An admin will review your request.' });
      await load();
      return true;
    } catch (e) {
      toast({ variant: 'destructive', title: 'Request failed', description: e?.response?.data?.error || e.message });
      return false;
    }
  };

  const cancelNameChange = async () => {
    try {
      await base44.functions.invoke('updateMyProfile', { clear_name_request: true });
      toast({ title: 'Name change request cancelled' });
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed', description: e?.response?.data?.error || e.message });
    }
  };

  return (
    <div className="p-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-neutral-900">My Profile</h1>
        <p className="text-sm text-neutral-500 mt-1">Signed in as {displayName(user)}</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="space-y-6">
          <ProfileHeaderCard
            user={user}
            request={profile?.name_change_request || ''}
            onRequest={requestNameChange}
            onCancel={cancelNameChange}
          />

          <RoleInformationCard user={user} username={username} />

          <Card className="p-6 border border-neutral-200">
            <PersonalDetailsForm
              key={user?.id}
              user={user}
              profile={profile}
              saving={saving}
              onSave={save}
            />
          </Card>

          <Card className="p-6 border border-red-200">
            <AccountSettingsCard user={user} onLogout={logout} />
          </Card>
        </div>
      )}
    </div>
  );
}