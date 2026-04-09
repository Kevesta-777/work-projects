/**
 * Map helpers for address display.
 * In-app map is shown via react-native-maps (BusinessMapView); no external map URLs.
 */

export function buildAddressString(parts: {
  business_address?: string | null;
  city?: string | null;
  postcode?: string | null;
}): string {
  return [parts.business_address, parts.city, parts.postcode].filter(Boolean).join(', ') || '';
}
