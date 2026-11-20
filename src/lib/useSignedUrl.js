import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { parseWixMediaUrl } from '@/components/ui/image-helpers';

// Resolves a stored file value into a fetchable URL.
//  - Public Wix media URLs (legacy UploadFile) are returned as-is.
//  - Private file URIs (UploadPrivateFile) are exchanged for a short-lived
//    signed URL via CreateFileSignedUrl, so access follows app permissions.
// Falls back to the original value if signing fails so legacy data still renders.
// BASE44-SEAM (storage): CreateFileSignedUrl is platform storage. Swap it for your object store's
// presigned GET and keep `file_uri` as the object key. See docs/FEATURES.md §3.
export function useSignedUrl(value) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let alive = true;
    if (!value || typeof value !== 'string') { setUrl(''); return; }
    // Already a public Wix media URL → use directly (no signing round-trip).
    if (parseWixMediaUrl(value)) { setUrl(value); return; }
    (async () => {
      try {
        const res = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: value });
        const signed = res?.signed_url || '';
        if (alive) setUrl(signed || value);
      } catch {
        if (alive) setUrl(value); // best-effort fallback
      }
    })();
    return () => { alive = false; };
  }, [value]);

  return url;
}