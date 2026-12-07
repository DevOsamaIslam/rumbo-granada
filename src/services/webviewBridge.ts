// Bridge between the plain-JS LiveApiClient and the hidden WebView that can
// actually talk to transportesrober.com.
//
// The live site sits behind an Imperva/Incapsula JavaScript challenge: a plain
// `fetch` (React Native or Node) only ever receives the ~200-byte challenge
// page, never the arrivals table. A real browser solves the challenge by
// executing an obfuscated script that mints a session cookie. The hidden
// WebView (see `components/common/WebViewFetcher`) does exactly that, then runs
// the form POST from inside the page context (same-origin, cookies attached)
// and hands the resulting HTML back here.
//
// `LiveApiClient` is a plain singleton (used by the stop screen, favourites and
// background tasks) with no React tree, so it cannot render a WebView itself.
// Instead the WebViewFetcher component registers its `postForm` implementation
// into this module on mount; the client calls it when present and falls back to
// native `fetch` otherwise (web, tests, or before the WebView is ready).

/**
 * Posts `fields` to `url` from inside the WebView and resolves with the
 * response body as HTML. Rejects on a transport/JS error or a timeout.
 */
export type WebViewPostForm = (
  url: string,
  fields: Record<string, string>,
) => Promise<string>;

let fetcher: WebViewPostForm | null = null;

/** Cookies captured from a successful WebView POST (Incapsula session cookies). */
let webViewCookies: string | null = null;

/** Stores cookies captured from a successful WebView POST. */
export function setWebViewCookies(cookies: string | null): void {
  webViewCookies = cookies;
}

/** Returns the cookies captured from the last successful WebView POST. */
export function getWebViewCookies(): string | null {
  return webViewCookies;
}

/** Clears stored WebView cookies (e.g. when they stop working). */
export function clearWebViewCookies(): void {
  webViewCookies = null;
}

/** Registers (or clears, with `null`) the active WebView POST implementation. */
export function registerWebViewFetcher(fn: WebViewPostForm | null): void {
  fetcher = fn;
}

/** True when a WebView POST implementation is currently available. */
export function hasWebViewFetcher(): boolean {
  return fetcher !== null;
}

/** Returns the active WebView POST implementation, or `null`. */
export function getWebViewFetcher(): WebViewPostForm | null {
  return fetcher;
}

/**
 * Reloads the hidden WebView's top-level page. Used to recover when the WAF
 * challenge is (re)issued or the WebView was evicted while backgrounded: a
 * reload re-runs the Incapsula challenge and re-primes the request queue.
 * No-op on web / before the WebViewFetcher mounts.
 */
export type WebViewReloader = () => void;

let reloader: WebViewReloader | null = null;

/** Registers (or clears, with `null`) the active WebView reload function. */
export function registerWebViewReloader(fn: WebViewReloader | null): void {
  reloader = fn;
}

/** Reloads the hidden WebView to re-solve the WAF challenge, if available. */
export function reloadWebView(): void {
  reloader?.();
}