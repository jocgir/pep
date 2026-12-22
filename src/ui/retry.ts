// Trying a request again when the server is only busy: an import sends hundreds of images in a row, and Cloudflare may
// refuse one (503, error 1102) when the Worker is over its limits. No DOM here, so that it can be tested.

/** How long to wait before each new try, in ms. */
export const WAITS = [1000, 3000, 8000, 20000];

/** Is it worth trying again? Yes when no answer came, or when a page of Cloudflare's came instead of the API's: an
 *  error of the API's own (it has a code) would only come back. */
export function isPassing(err: unknown): boolean {
  if (err instanceof TypeError) return true; // fetch: no connection
  const e = err as { status?: unknown; code?: unknown } | null;
  return !e?.code && [429, 502, 503, 504].includes(Number(e?.status));
}

/** Does `what`, and again after each wait as long as it fails for a passing reason; then its last error is thrown.
 *  Only for what can be done twice without harm. */
export async function patiently<T>(what: () => Promise<T>, waits = WAITS): Promise<T> {
  for (const wait of waits) {
    try {
      return await what();
    } catch (err) {
      if (!isPassing(err)) throw err;
      await new Promise(done => setTimeout(done, wait));
    }
  }
  return what();
}
