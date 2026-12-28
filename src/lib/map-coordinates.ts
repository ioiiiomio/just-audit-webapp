export interface Coordinates {
  lat: number;
  lng: number;
}

/** Parses "51.118449, 71.414349" (latitude first, as map apps copy it). */
export function parseCoordinates(
  value: string | null | undefined,
): Coordinates | null {
  const match = value
    ?.trim()
    .match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
