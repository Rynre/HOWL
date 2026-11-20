/**
 * Returns a safe URL for use in href/src, or null if the value is missing
 * or uses a dangerous scheme (javascript:, data:, vbscript:, etc.).
 *
 * Entity URL fields are freely writable through the SDK, so any value
 * rendered into href must pass through here to block stored DOM-XSS.
 * Only http(s) URLs (and protocol-relative URLs) are allowed.
 */
export function safeUrl(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Protocol-relative URLs are safe — resolve against the current origin.
  if (trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return trimmed;
    return null;
  } catch {
    return null;
  }
}