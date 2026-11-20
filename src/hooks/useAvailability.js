import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/lib/data';
import { useToast } from '@/components/ui/use-toast';
import usePermissions from '@/hooks/usePermissions';
import { DAYS, nextStatus } from '@/lib/availability';
import { displayName } from '@/lib/displayName';

const keyOf = (staffId, day) => `${staffId}:${day}`;
const stampOf = (r) => new Date(r?.updated_date || r?.created_date || 0).getTime();

// One row per staff + day. Earlier races left duplicate rows for the same day;
// keeping only the most recently saved one makes the displayed value stable and
// deterministic instead of depending on list order.
function dedupe(items) {
  const best = new Map();
  (items || []).forEach((r) => {
    if (!r?.staff_id || !DAYS.includes(r.day_of_week)) return;
    const k = keyOf(r.staff_id, r.day_of_week);
    const current = best.get(k);
    if (!current || stampOf(r) >= stampOf(current)) best.set(k, r);
  });
  return [...best.values()];
}

export default function useAvailability() {
  const { toast } = useToast();
  const { user, isAdmin } = usePermissions();
  const [staff, setStaff] = useState([]);
  const [entries, setEntries] = useState([]);
  const [overrides, setOverrides] = useState({});
  const [loading, setLoading] = useState(true);

  const entriesRef = useRef([]);
  const overridesRef = useRef({});
  const wantedRef = useRef({});
  const busyRef = useRef(new Set());
  const reloadTimer = useRef(null);

  const setOverride = useCallback((key, status) => {
    const next = { ...overridesRef.current };
    if (status === null) delete next[key];
    else next[key] = status;
    overridesRef.current = next;
    setOverrides(next);
  }, []);

  const applyEntries = useCallback((next) => {
    entriesRef.current = next;
    setEntries(next);
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [directory, list] = await Promise.all([
        base44.functions.invoke('getStaffDirectory', {}),
        base44.entities.Availability.filter({}, { sort: '-updated_date', limit: 1000 }),
      ]);
      const rows = Array.isArray(list) ? list : list?.items || [];
      setStaff(directory?.data?.staff || []);
      applyEntries(dedupe(rows));
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load availability', description: e?.response?.data?.error || e.message });
    } finally {
      setLoading(false);
    }
  }, [applyEntries, toast]);

  useEffect(() => { load(); }, [load]);

  // Other staff, admins and owners see a change as soon as it is saved.
  useEffect(() => {
    const unsubscribe = base44.entities.Availability.subscribe(() => {
      clearTimeout(reloadTimer.current);
      reloadTimer.current = setTimeout(() => load(true), 400);
    });
    return () => {
      clearTimeout(reloadTimer.current);
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [load]);

  const recordFor = useCallback((staffId, day) => (
    entriesRef.current.find((r) => r.staff_id === staffId && r.day_of_week === day) || null
  ), []);

  const statusFor = useCallback((staffId, day) => {
    const key = keyOf(staffId, day);
    return overrides[key] ?? recordFor(staffId, day)?.status ?? 'na';
  }, [overrides, recordFor]);

  const canEdit = useCallback((person) => {
    if (!person) return false;
    if (isAdmin) return true;
    if (!user) return false;
    if (person.user_id && person.user_id === user.id) return true;
    return entriesRef.current.some((r) => r.staff_id === person.id && r.created_by_id === user.id);
  }, [isAdmin, user]);

  // Saves one day at a time, in order. While a save is running, extra clicks on
  // the same day only update what to save next, so no write is ever lost and no
  // two writes for one day overlap.
  const persist = useCallback(async (person, day, key) => {
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    try {
      while (wantedRef.current[key]) {
        const target = wantedRef.current[key];
        delete wantedRef.current[key];
        const name = displayName(person);
        const existing = recordFor(person.id, day);
        const saved = existing
          ? await base44.entities.Availability.update(existing.id, {
            status: target,
            staff_name: name,
            user_id: person.user_id || '',
          })
          : await base44.entities.Availability.create({
            staff_id: person.id,
            staff_name: name,
            user_id: person.user_id || '',
            day_of_week: day,
            status: target,
          });

        const record = saved && saved.id
          ? { ...saved, staff_id: person.id, day_of_week: day, status: target }
          : { ...(existing || {}), staff_id: person.id, day_of_week: day, status: target, updated_date: new Date().toISOString() };

        applyEntries(dedupe([
          ...entriesRef.current.filter((r) => !(r.staff_id === person.id && r.day_of_week === day)),
          record,
        ]));

        if (!overridesRef.current[key] || overridesRef.current[key] === target) setOverride(key, null);
      }
    } catch (e) {
      delete wantedRef.current[key];
      setOverride(key, null);
      toast({ variant: 'destructive', title: 'Could not save availability', description: e?.response?.data?.error || e.message });
      load(true);
    } finally {
      busyRef.current.delete(key);
    }
  }, [applyEntries, load, recordFor, setOverride, toast]);

  const cycle = useCallback((person, day) => {
    if (!canEdit(person)) {
      toast({ variant: 'destructive', title: 'You can only edit your own availability' });
      return;
    }
    const key = keyOf(person.id, day);
    const current = overridesRef.current[key] ?? recordFor(person.id, day)?.status ?? 'na';
    const status = nextStatus(current);
    wantedRef.current[key] = status;
    setOverride(key, status);
    persist(person, day, key);
  }, [canEdit, persist, recordFor, setOverride, toast]);

  const ownProfile = useMemo(
    () => staff.find((s) => s.user_id && s.user_id === user?.id) || null,
    [staff, user]
  );

  return { staff, entries, loading, statusFor, canEdit, cycle, ownProfile, reload: load };
}