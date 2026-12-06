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
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { registerWebViewFetcher } from '@/services/webviewBridge';
import { createWebViewQueue } from '@/services/webviewQueue';

const BASE_URL = 'https://www.transportesrober.com/flotamovimiento/paradas.htm';

/**
 * Renders an invisible WebView and exposes a WebView-backed `postForm` to the
 * rest of the app. Renders nothing on web, where the native fetch path is used.
 */
export function WebViewFetcher() {
  // WebView's forwardRef generic does not accept a precise ref type here.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const webviewRef = useRef<any>(null);
  const queueRef = useRef<ReturnType<typeof createWebViewQueue> | null>(null);

  const inject = useCallback((script: string) => {
    try {
      webviewRef.current?.injectJavaScript(script);
    } catch {
      // The WebView may not be ready yet; the next load will retry.
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const queue = createWebViewQueue(inject);
    queueRef.current = queue;
    registerWebViewFetcher(queue.postForm);
    return () => {
      registerWebViewFetcher(null);
      queue.dispose();
      queueRef.current = null;
    };
  }, [inject]);

  const onMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    queueRef.current?.handleMessage(event.nativeEvent.data);
  }, []);

  const onLoadEnd = useCallback(() => {
    queueRef.current?.handleLoadEnd();
  }, []);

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