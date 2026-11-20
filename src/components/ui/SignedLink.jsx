import React from 'react';
import { useSignedUrl } from '@/lib/useSignedUrl';
import { safeUrl } from '@/lib/safeUrl';

// Renders an <a> for a stored file value, signing private file URIs
// transparently. `fallback` (default null) renders while the URL resolves
// or when there is no file / signing fails.
export default function SignedLink({ src, className, children, fallback = null }) {
  const url = useSignedUrl(src);
  if (!url) return fallback;
  const safe = safeUrl(url);
  if (!safe) return fallback;
  return (
    <a href={safe} target="_blank" rel="noreferrer" className={className}>{children}</a>
  );
}