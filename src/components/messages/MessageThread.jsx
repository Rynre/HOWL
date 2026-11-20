import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Send } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';

export default function MessageThread({ conversation, messages, currentUserId, currentUserName, onSend }) {
  const [body, setBody] = useState('');
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, conversation?.id]);
  if (!conversation) {
    return <div className="flex-1 flex items-center justify-center text-sm text-neutral-400">Select a conversation to view messages</div>;
  }

  const headerName = (() => {
    if (conversation.type === 'group') return conversation.title || 'Group chat';
    const idx = conversation.participant_ids?.indexOf(currentUserId);
    const otherIdx = idx === 0 ? 1 : 0;
    return conversation.participant_names?.[otherIdx] || conversation.participant_names?.[0] || 'Direct message';
  })();

  const send = () => {
    if (!body.trim()) return;
    onSend(body.trim());
    setBody('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-neutral-200 bg-white">
        <p className="text-sm font-semibold text-neutral-900">{headerName}</p>
        <p className="text-xs text-neutral-500">{conversation.type === 'group' ? `${conversation.participant_names?.length || 0} members` : 'Direct message'}</p>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-neutral-50">
        {messages.length === 0 ? (
          <p className="text-center text-sm text-neutral-400 mt-8">No messages yet. Say hello!</p>
        ) : messages.map((m) => {
          const mine = m.sender_id === currentUserId;
          return (
            <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[75%]')}>
                {!mine && conversation.type === 'group' && <p className="text-xs text-neutral-500 mb-0.5 px-1">{m.sender_name}</p>}
                <div className={cn('px-3 py-2 rounded-2xl text-sm', mine ? 'bg-blue-600 text-white rounded-br-sm' : 'bg-white border border-neutral-200 text-neutral-900 rounded-bl-sm')}>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                </div>
                <p className={cn('text-[10px] text-neutral-400 mt-0.5 px-1', mine ? 'text-right' : 'text-left')}>{m.sent_at ? format(parseISO(m.sent_at), 'MMM d, h:mm a') : ''}</p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <div className="p-3 border-t border-neutral-200 bg-white flex items-end gap-2">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type a message..." rows={1} className="resize-none max-h-32 text-sm" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button onClick={send} size="icon" disabled={!body.trim()}><Send className="w-4 h-4" /></Button>
      </div>
    </div>
  );
}