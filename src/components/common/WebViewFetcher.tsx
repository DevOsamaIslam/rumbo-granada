// Hidden WebView that performs live-API POSTs from inside a real browser
// context so the Imperva/Incapsula JS challenge on transportesrober.com is
// solved the same way a normal browser solves it.
//
// Why a WebView: the site returns a ~200-byte JS challenge to any plain
// `fetch`, so the native client only ever sees the challenge page and the
// arrivals parser finds zero rows. The WebView executes the challenge, then the
// request queue (`services/webviewQueue`) runs the form POST from the page's own
// context and reads the HTML back via `postMessage`.
//
// This component mounts once (in `Providers`) and registers the queue's
// `postForm` into `services/webviewBridge`. It renders nothing (and registers
// nothing) on web, where the native fetch path is used instead.
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import {
  registerWebViewFetcher,
  registerWebViewReloader,
  setWebViewCookies,
} from '@/services/webviewBridge';
import { createWebViewQueue } from '@/services/webviewQueue';

const BASE_URL = 'https://www.transportesrober.com/flotamovimiento/paradas.htm';

/**
 * Minimum gap between two WebView reloads. A reload is the recovery action for a
 * re-issued WAF challenge or a dead renderer; this guard stops a persistently
 * blocked site (or a burst of failures) from turning into a reload loop.
 */
const MIN_RELOAD_INTERVAL_MS = 15_000;

/**
 * Renders an invisible WebView and exposes a WebView-backed `postForm` to the
 * rest of the app. Renders nothing on web, where the native fetch path is used.
 */
export function WebViewFetcher() {
  // WebView's forwardRef generic does not accept a precise ref type here.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const webviewRef = useRef<any>(null);
  const queueRef = useRef<ReturnType<typeof createWebViewQueue> | null>(null);
  // Timestamp of the last reload, for throttling recovery reloads.
  const lastReloadRef = useRef(0);

  const inject = useCallback((script: string) => {
    try {
      webviewRef.current?.injectJavaScript(script);
    } catch {
      // The WebView may not be ready yet; the next load will retry.
    }
  }, []);

  // Raw page reload — passed to the queue so `queue.reload()` can re-load the
  // top-level page after resetting its own state.
  const rawReload = useCallback(() => {
    try {
      webviewRef.current?.reload();
    } catch {
      // The WebView may not be ready yet; the next trigger will retry.
    }
  }, []);

  // Throttled recovery reload: resets the queue (rejecting in-flight requests
  // and forcing a fresh challenge probe) and reloads the page. Safe to call from
  // multiple triggers (app foreground, WebView error, blocked response).
  const requestReload = useCallback(() => {
    const now = Date.now();
    if (now - lastReloadRef.current < MIN_RELOAD_INTERVAL_MS) return;
    lastReloadRef.current = now;
    queueRef.current?.reload();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const queue = createWebViewQueue(inject, {
      reload: rawReload,
      onCookies: (cookies) => {
        setWebViewCookies(cookies);
      },
    });
    queueRef.current = queue;
    registerWebViewFetcher(queue.postForm);
    registerWebViewReloader(requestReload);
    return () => {
      registerWebViewFetcher(null);
      registerWebViewReloader(null);
      queue.dispose();
      queueRef.current = null;
    };
  }, [inject, rawReload, requestReload]);

  // Recover the WebView when the app returns to the foreground: Android may
  // evict the (0x0, hidden) WebView renderer while backgrounded, and the Incapsula
  // session may have expired. Reloading re-solves the challenge so the next poll
  // succeeds instead of the arrivals staying frozen until a force restart.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let wasActive = AppState.currentState === 'active';
    const subscription = AppState.addEventListener('change', (next) => {
      const isActive = next === 'active';
      if (isActive && !wasActive) requestReload();
      wasActive = isActive;
    });
    return () => subscription.remove();
  }, [requestReload]);

  const onMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    queueRef.current?.handleMessage(event.nativeEvent.data);
  }, []);

  const onLoadEnd = useCallback(() => {
    queueRef.current?.handleLoadEnd();
  }, []);

  // A renderer crash / load failure leaves the WebView dead with `ready` still
  // true; reload to recover rather than waiting for a force restart.
  const onError = useCallback(() => {
    requestReload();
  }, [requestReload]);

  if (Platform.OS === 'web') return null;

  return (
    // 0x0 clipped container keeps the WebView mounted and running JS while
    // guaranteeing it never occupies screen space. A bare `style` on the
    // WebView is ignored by the Android native view, which then expands to
    // fill the parent — hence the wrapper.
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        opacity: 0,
      }}
    >
      <WebView
        ref={webviewRef}
        source={{ uri: BASE_URL }}
        originWhitelist={['*']}
        onLoadEnd={onLoadEnd}
        onMessage={onMessage}
        onError={onError}
        javaScriptEnabled
        domStorageEnabled
        // Keep the solved Incapsula cookie across loads/restarts on iOS.
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        style={{ flex: 1 }}
      />
    </View>
  );
}