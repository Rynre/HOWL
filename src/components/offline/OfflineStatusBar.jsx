import React from 'react';
import { WifiOff, RefreshCw, Check, AlertTriangle } from 'lucide-react';
import useOfflineSync from '@/hooks/useOfflineSync';

export default function OfflineStatusBar() {
  const { online, pending, syncing, error, syncNow } = useOfflineSync();

  if (online && !pending && !error) return null;

  const tone = !online
    ? 'bg-amber-50 border-amber-200 text-amber-900'
    : error
      ? 'bg-red-50 border-red-200 text-red-800'
      : 'bg-blue-50 border-blue-200 text-blue-900';

  const Icon = !online ? WifiOff : error ? AlertTriangle : syncing ? RefreshCw : Check;

  const changes = `${pending} change${pending === 1 ? '' : 's'}`;

  const label = !online
    ? `Offline — ${pending ? `${changes} saved on this device` : 'showing saved data'}`
    : syncing
      ? `Syncing ${changes}…`
      : error || `${changes} waiting to sync`;

  return (
    <div className={`flex-none flex items-center gap-2 px-4 py-2 border-b text-xs font-medium ${tone}`}>
      <Icon className={`w-3.5 h-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
      <span className="flex-1 truncate">{label}</span>
      {online && pending > 0 && !syncing && (
        <button onClick={syncNow} className="underline underline-offset-2 hover:no-underline shrink-0">
          Sync now
        </button>
      )}
    </div>
  );
}