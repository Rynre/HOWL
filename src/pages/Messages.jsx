import React, { useState, useEffect, useMemo, useRef } from 'react';
import { base44 } from '@/lib/data';
import { registerRefresh } from '@/lib/refreshRegistry';
import { Button } from '@/components/ui/button';
import { Plus, RefreshCw } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import ConversationList from '@/components/messages/ConversationList';
import MessageThread from '@/components/messages/MessageThread';
import NewConversationDialog from '@/components/messages/NewConversationDialog';
import { displayName } from '@/lib/displayName';

export default function Messages() {
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const loadAll = async () => {
    try {
      const [c, s] = await Promise.all([
        base44.entities.Conversation.list('-last_message_at', 100),
        base44.entities.StaffProfile.list(),
      ]);
      setConversations(c || []);
      setStaff(s || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load messages' });
    } finally {
      setLoading(false);
    }
  };
  const loadAllRef = useRef(loadAll);
  loadAllRef.current = loadAll;
  useEffect(() => { loadAll(); }, []);
  useEffect(() => registerRefresh('/messages', () => loadAllRef.current()), []);

  const myConversations = useMemo(() => (conversations || []).filter((c) => c.participant_ids?.includes(user?.id)).sort((a, b) => new Date(b.last_message_at || b.created_date) - new Date(a.last_message_at || a.created_date)), [conversations, user?.id]);

  const loadMessages = async (convId) => {
    try {
      const all = await base44.entities.Message.filter({ conversation_id: convId }, 'sent_at', 500);
      setMessages(all || []);
    } catch (e) {
      setMessages([]);
    }
  };

  useEffect(() => {
    if (selected) loadMessages(selected.id);
    else setMessages([]);
  }, [selected?.id]);

  // Realtime: refetch messages when a new message arrives
  useEffect(() => {
    const unsubscribe = base44.entities.Message.subscribe((event) => {
      if (selected && event.data?.conversation_id === selected.id) loadMessages(selected.id);
      loadAll();
    });
    return () => unsubscribe && unsubscribe();
  }, [selected?.id]);

  const send = async (body) => {
    if (!selected) return;
    const now = new Date().toISOString();
    const sender = displayName(user);
    const tempId = `temp-${Date.now()}`;
    // Optimistic: show the message immediately, update conversation preview
    setMessages((prev) => [...prev, { id: tempId, conversation_id: selected.id, sender_id: user.id, sender_name: sender, body, sent_at: now }]);
    setConversations((prev) => prev.map((c) => c.id === selected.id ? { ...c, last_message_preview: body.slice(0, 100), last_message_at: now, last_sender_name: sender } : c));
    try {
      await base44.entities.Message.create({ conversation_id: selected.id, sender_id: user.id, sender_name: sender, body, sent_at: now });
      await base44.entities.Conversation.update(selected.id, { last_message_preview: body.slice(0, 100), last_message_at: now, last_sender_name: sender });
      loadMessages(selected.id);
      loadAll();
    } catch (e) {
      // Revert the optimistic message and restore conversation state
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      loadAll();
      toast({ variant: 'destructive', title: 'Failed to send' });
    }
  };

  const createConversation = async ({ type, title, participant_ids, participant_names }) => {
    try {
      // For direct messages, check if one already exists with this exact pair
      if (type === 'direct') {
        const existing = conversations.find((c) => c.type === 'direct' && c.participant_ids?.length === 2 && participant_ids.every((id) => c.participant_ids?.includes(id)));
        if (existing) { setSelected(existing); setNewOpen(false); return; }
      }
      const created = await base44.entities.Conversation.create({ type, title, participant_ids, participant_names, created_by_name: displayName(user), last_message_preview: '', last_message_at: new Date().toISOString() });
      setNewOpen(false);
      await loadAll();
      setSelected(created);
      toast({ title: type === 'group' ? 'Group chat created' : 'Conversation started' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to create conversation' });
    }
  };

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Messages</h1>
          <p className="text-sm text-neutral-500 mt-1">Direct messages with managers and team group chats</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={loadAll} title="Refresh"><RefreshCw className="w-4 h-4" /></Button>
          <Button onClick={() => setNewOpen(true)}><Plus className="w-4 h-4" /> New</Button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4 h-[calc(100vh-220px)]">
        <div className="col-span-4 bg-white rounded-xl border border-neutral-200 overflow-y-auto">
          {loading ? <div className="flex justify-center py-10"><div className="w-6 h-6 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin" /></div>
            : <ConversationList conversations={myConversations} selectedId={selected?.id} onSelect={setSelected} currentUserId={user?.id} />}
        </div>
        <div className="col-span-8 bg-white rounded-xl border border-neutral-200 overflow-hidden flex flex-col">
          <MessageThread conversation={selected} messages={messages} currentUserId={user?.id} currentUserName={displayName(user)} onSend={send} />
        </div>
      </div>

      <NewConversationDialog open={newOpen} staff={staff} currentUserId={user?.id} currentUserName={displayName(user)} onClose={() => setNewOpen(false)} onCreate={createConversation} />
    </div>
  );
}