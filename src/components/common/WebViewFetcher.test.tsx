import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, cleanup } from '@testing-library/react-native';

import {
  getWebViewFetcher,
  registerWebViewFetcher,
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
});