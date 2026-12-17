/**
 * The server that ensembles sync through: the one the build names in
 * `VITE_SERVER_URL`, or else the app's own origin.
 */
export function serverUrl(): string {
  return import.meta.env.VITE_SERVER_URL || location.origin;
}
