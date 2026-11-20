import React from 'react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { Users, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ConversationList({ conversations, selectedId, onSelect, currentUserId }) {
  if (conversations.length === 0) {
    return <div className="p-6 text-center text-sm text-neutral-400">No conversations yet. Start a new one!</div>;
  }
  const title = (c) => {
    if (c.type === 'group') return c.title || 'Group chat';
    const otherName = c.participant_names?.find((n, i) => c.participant_ids?.[i] !== currentUserId) || c.participant_names?.[0] || 'Direct message';
    return otherName;
  };
  return (
    <div className="flex flex-col">
      {conversations.map((c) => (
        <button
          key={c.id}
          onClick={() => onSelect(c)}
          className={cn(
            'flex items-start gap-3 px-4 py-3 text-left border-b border-neutral-100 hover:bg-neutral-50 transition-colors',
            selectedId === c.id && 'bg-blue-50 hover:bg-blue-50'
          )}
        >
          <div className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', c.type === 'group' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600')}>
            {c.type === 'group' ? <Users className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-neutral-900 truncate">{title(c)}</p>
              {c.last_message_at && <span className="text-[11px] text-neutral-400 shrink-0">{formatDistanceToNow(parseISO(c.last_message_at), { addSuffix: false })}</span>}
            </div>
            <p className="text-xs text-neutral-500 truncate mt-0.5">
              {c.last_sender_name && c.type === 'group' ? `${c.last_sender_name.split(' ')[0]}: ` : ''}{c.last_message_preview || 'No messages yet'}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}