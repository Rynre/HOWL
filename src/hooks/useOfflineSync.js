import { useEffect, useState } from 'react';
import { getSyncState, subscribeSync, flushQueue } from '@/lib/offline/sync';

export default function useOfflineSync() {
  const [state, setState] = useState(getSyncState);

  useEffect(() => subscribeSync(setState), []);

  return { ...state, syncNow: flushQueue };
}