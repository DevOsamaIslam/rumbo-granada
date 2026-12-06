import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  registerWebViewFetcher,
  hasWebViewFetcher,
  getWebViewFetcher,
  registerWebViewReloader,
  reloadWebView,
  type WebViewPostForm,
} from './webviewBridge';

describe('webviewBridge', () => {
  afterEach(() => {
    registerWebViewFetcher(null);
    registerWebViewReloader(null);
  });

  it('starts with no fetcher registered', () => {
    expect(hasWebViewFetcher()).toBe(false);
    expect(getWebViewFetcher()).toBeNull();
  });

  it('registers and returns the active fetcher', () => {
    const fn: WebViewPostForm = async () => '<html></html>';
    registerWebViewFetcher(fn);

    expect(hasWebViewFetcher()).toBe(true);
    expect(getWebViewFetcher()).toBe(fn);
  });

  it('clears the fetcher when registered with null', () => {
    registerWebViewFetcher(async () => '');
    registerWebViewFetcher(null);

    expect(hasWebViewFetcher()).toBe(false);
    expect(getWebViewFetcher()).toBeNull();
  });

  it('reloadWebView is a no-op when no reloader is registered', () => {
    expect(() => reloadWebView()).not.toThrow();
  });

  it('reloadWebView invokes the registered reloader', () => {
    const reloader = vi.fn();
    registerWebViewReloader(reloader);

    reloadWebView();

    expect(reloader).toHaveBeenCalledTimes(1);
  });

  it('clears the reloader when registered with null', () => {
    const reloader = vi.fn();
    registerWebViewReloader(reloader);
    registerWebViewReloader(null);

    reloadWebView();

    expect(reloader).not.toHaveBeenCalled();
  });
});