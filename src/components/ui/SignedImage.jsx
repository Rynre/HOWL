import React from 'react';
import { useSignedUrl } from '@/lib/useSignedUrl';
import { parseWixMediaUrl } from '@/components/ui/image-helpers';
import { Image } from '@/components/ui/image';

// Renders an image sourced from a stored file value, signing private file
// URIs transparently. Public Wix media URLs keep the optimized <Image>;
// signed/private URLs render as a plain <img> so the signing token is preserved.
export default function SignedImage({ src, alt = '', className, fittingType = 'fit' }) {
  const url = useSignedUrl(src);
  if (!url) return null;
  if (parseWixMediaUrl(url)) {
    return <Image src={url} alt={alt} className={className} fittingType={fittingType} />;
  }
  return <img src={url} alt={alt} className={className} />;
}