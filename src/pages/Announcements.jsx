import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Plus, Pin } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import AnnouncementCard from '@/components/announcements/AnnouncementCard';
import AnnouncementFormDialog from '@/components/announcements/AnnouncementFormDialog';
import ReadReceiptsDialog from '@/components/announcements/ReadReceiptsDialog';

export default function Announcements() {
  const [items, setItems] = useState([]);
  const [reads, setReads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [receiptsFor, setReceiptsFor] = useState(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'owner';

  const load = async () => {
    setLoading(true);
    try {
      const [a, r] = await Promise.all([
        base44.entities.Announcement.list('-created_date', 200),
        base44.entities.AnnouncementRead.list('-read_at', 500),
      ]);
      setItems(a || []);
      setReads(r || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load announcements' });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  // Mark a read record on view for non-admins (and admins can too)
  useEffect(() => {
    if (!user?.id || items.length === 0) return;
    items.forEach((a) => {
      const existing = reads.find((r) => r.announcement_id === a.id && r.user_id === user.id);
      if (!existing) {
        base44.entities.AnnouncementRead.create({ announcement_id: a.id, user_id: user.id, user_name: user.full_name || user.email, read_at: new Date().toISOString(), acknowledged: false }).then(() => load());
      }
    });
  }, [items.length, user?.id]);

  const myRead = (aId) => reads.find((r) => r.announcement_id === aId && r.user_id === user?.id);
  const readsForAnnouncement = (aId) => reads.filter((r) => r.announcement_id === aId);

  const visible = useMemo(() => {
    return items.filter((a) => {
      if (!user) return false;
      if (a.target_audience === 'all') return true;
      if (a.target_audience === 'role') return (user.role || '').toLowerCase() === (a.target_value || '').toLowerCase();
      return true;
    }).sort((x, y) => (y.pinned ? 1 : 0) - (x.pinned ? 1 : 0) || (new Date(y.created_date) - new Date(x.created_date)));
  }, [items, user]);

  const save = async (form) => {
    try {
      if (editing) {
        await base44.entities.Announcement.update(editing.id, { ...form });
        toast({ title: 'Announcement updated' });
      } else {
        await base44.entities.Announcement.create({ ...form, created_by_name: user.full_name || user.email });
        toast({ title: 'Announcement posted' });
      }
      setModalOpen(false);
      setEditing(null);
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed' });
    }
  };

  const acknowledge = async (a) => {
    try {
      const existing = myRead(a.id);
      if (existing) {
        await base44.entities.AnnouncementRead.update(existing.id, { acknowledged: true, acknowledged_at: new Date().toISOString() });
      } else {
        await base44.entities.AnnouncementRead.create({ announcement_id: a.id, user_id: user.id, user_name: user.full_name || user.email, read_at: new Date().toISOString(), acknowledged: true, acknowledged_at: new Date().toISOString() });
      }
      toast({ title: 'Acknowledged' });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to acknowledge' });
    }
  };

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Announcements</h1>
          <p className="text-sm text-neutral-500 mt-1">Company news, policy updates, and important notices</p>
        </div>
        {isAdmin && <Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus className="w-4 h-4" /> New announcement</Button>}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin" /></div>
      ) : visible.length === 0 ? (
        <div className="text-center py-20 text-neutral-400"><Pin className="w-10 h-10 mx-auto mb-3 text-neutral-300" /><p>No announcements yet.</p></div>
      ) : (
        <div className="space-y-3">
          {visible.map((a) => (
            <AnnouncementCard
              key={a.id}
              announcement={a}
              hasRead={!!myRead(a.id)}
              acknowledged={myRead(a.id)?.acknowledged}
              isAdmin={isAdmin}
              onAcknowledge={() => acknowledge(a)}
              onViewReceipts={() => setReceiptsFor(a)}
            />
          ))}
        </div>
      )}

      <AnnouncementFormDialog open={modalOpen} editing={editing} onClose={() => { setModalOpen(false); setEditing(null); }} onSave={save} />
      <ReadReceiptsDialog open={!!receiptsFor} announcement={receiptsFor} reads={receiptsFor ? readsForAnnouncement(receiptsFor.id) : []} onClose={() => setReceiptsFor(null)} />
    </div>
  );
}