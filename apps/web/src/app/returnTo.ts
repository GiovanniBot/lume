/** Where a signed-out visitor was heading, kept in the router state while they sign in. */
export interface ReturnState {
  from?: string;
}

/** The full in-app address (path and query string), so `/oauth/consentir?authorization_id=…` survives sign-in. */
export function returnPath(location: { pathname: string; search: string }): string {
  return `${location.pathname}${location.search}`;
}

/** Where to go after signing in: the address saved by `RequireSession`, if it is an in-app path. */
export function afterSignIn(state: unknown, fallback = '/hoje'): string {
  const from = (state as ReturnState | null)?.from;
  // Only paths inside the app: never `//other.site` or a full URL.
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/\\') ? from : fallback;
}
