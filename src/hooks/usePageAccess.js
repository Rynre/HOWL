import { useEffect, useState } from 'react';
import { base44 } from '@/lib/data';
import { useAuth } from '@/lib/AuthContext';
import { readRolePreview } from '@/lib/rolePreview';
import { applyRoleRestrictions, defaultAccessFor } from '@/lib/pages';

// Resolved page access for the signed-in account. Admins and owners always get
// everything; employees fall back to the employee template merged with whatever
// an admin saved for their role (custom role id, or 'employee').
const cache = { key: '', map: null };

// Access rules are kept on the device too, so a tablet that opens offline still
// gets the pages its role was granted rather than the bare default.
function readStored(roleKey) {
  if (!roleKey) return null;
  try {
    const raw = localStorage.getItem(`howl_page_access_${roleKey}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function store(roleKey, map) {
  try {
    localStorage.setItem(`howl_page_access_${roleKey}`, JSON.stringify(map));
  } catch {
    // Storage unavailable — access still resolves from the network.
  }
}

export function roleKeyFor(user, isAdmin, previewing) {
  if (isAdmin) return 'admin';
  if (previewing) return 'employee';
  return user?.custom_role_id || 'employee';
}

export default function usePageAccess() {
  const { user } = useAuth();
  const preview = readRolePreview(user);
  const role = preview || user?.role || 'instructor';
  const isAdmin = role === 'admin' || role === 'owner';
  const roleKey = roleKeyFor(user, isAdmin, Boolean(preview));

  const cached = !isAdmin ? (cache.key === roleKey && cache.map) || readStored(roleKey) : null;
  const [access, setAccess] = useState(() => (isAdmin ? defaultAccessFor(true) : cached));
  const [loading, setLoading] = useState(!isAdmin && !cached);

  useEffect(() => {
    let active = true;
    if (isAdmin) {
      setAccess(defaultAccessFor(true));
      setLoading(false);
      return () => { active = false; };
    }
    if (cache.key === roleKey && cache.map) {
      setAccess(cache.map);
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    (async () => {
      const base = defaultAccessFor(false);
      let next = base;
      try {
        const rows = await base44.entities.RolePermission.filter({ role_key: roleKey });
        next = { ...base };
        (rows || []).forEach((r) => {
          if (!next[r.page_key]) return;
          next[r.page_key] = {
            view: Boolean(r.can_view),
            create: Boolean(r.can_create),
            edit: Boolean(r.can_edit),
            delete: Boolean(r.can_delete),
          };
        });
        next = applyRoleRestrictions(next, isAdmin);
        store(roleKey, next);
      } catch {
        next = readStored(roleKey) || base;
      }
      cache.key = roleKey;
      cache.map = next;
      if (active) {
        setAccess(next);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [roleKey, isAdmin]);

  const resolved = applyRoleRestrictions(
    access || defaultAccessFor(isAdmin),
    isAdmin
  );
  const can = (pageKey, action = 'view') => Boolean(resolved[pageKey]?.[action]);

  return { loading, isAdmin, roleKey, access: resolved, can };
}