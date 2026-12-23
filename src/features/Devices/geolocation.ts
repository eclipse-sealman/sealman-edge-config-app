export function isGeolocationKey(key: string): boolean {
  return key.replace(/[_\s-]/g, "").toLowerCase() === "geolocation";
}

export function parseGeolocation(value: unknown): [number, number] | null {
  if (typeof value !== "string") return null;
  const match = /^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*$/.exec(value);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180
    ? [latitude, longitude] : null;
}

export function formatDeviceMetadata(key: string, value: string): string {
  if (!isGeolocationKey(key)) return value;
  const coordinates = parseGeolocation(value);
  return coordinates ? coordinates.map((coordinate) => coordinate.toFixed(2)).join(", ") : value;
}

export function validateDeviceGeolocation(values: Record<string, unknown>): string | null {
  for (const [key, value] of Object.entries(values)) {
    if (isGeolocationKey(key) && value !== null && value !== undefined && value !== "" && !parseGeolocation(value)) {
      return "Enter a valid latitude and longitude, separated by a comma (latitude -90 to 90, longitude -180 to 180).";
    }
  }
  return null;
}