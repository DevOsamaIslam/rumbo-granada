import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, cleanup } from '@testing-library/react-native';

import {
  getWebViewFetcher,
  registerWebViewFetcher,
  reloadWebView,
} from '@/services/webviewBridge';

import { WebViewFetcher } from './WebViewFetcher';

// `render` alone does not flush effects in this setup, so render inside act.
async function mount() {
  let result: ReturnType<typeof render>;
  await act(async () => {
    result = render(<WebViewFetcher />);
    await Promise.resolve();
  });
  return result!;
}

describe('WebViewFetcher', () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).__WV_WEBVIEW__ = {
      props: null,
      inject: vi.fn(),
      reload: vi.fn(),
    };
    registerWebViewFetcher(null);
  });

  // The bridge is a module singleton; clear it so a registered fetcher never
  // leaks into other test files that exercise the native fetch path. Unmount +
  // flush inside act so the deferred effect cleanup does not run mid-act in a
  // later file.
  afterEach(async () => {
    await act(async () => {
      cleanup();
      await Promise.resolve();
    });
    registerWebViewFetcher(null);
  });

  it('registers a WebView-backed fetcher on mount', async () => {
    await mount();
    expect(getWebViewFetcher()).not.toBeNull();
  });

  it('reloads the WebView when recovery is requested through the bridge', async () => {
    await mount();
    const g = (globalThis as { __WV_WEBVIEW__: { reload: ReturnType<typeof vi.fn> } })
      .__WV_WEBVIEW__;
    g.reload.mockClear();

    reloadWebView();

    expect(g.reload).toHaveBeenCalledTimes(1);
  });

  it('reloads the WebView when the WebView reports an error', async () => {
    await mount();
    const g = (globalThis as {
      __WV_WEBVIEW__: { reload: ReturnType<typeof vi.fn>; props: { onError: () => void } };
    }).__WV_WEBVIEW__;
    g.reload.mockClear();

    await act(async () => {
      g.props.onError();
      await Promise.resolve();
    });

    expect(g.reload).toHaveBeenCalledTimes(1);
  });
});