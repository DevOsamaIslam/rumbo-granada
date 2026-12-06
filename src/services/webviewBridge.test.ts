import { describe, it, expect, afterEach } from 'vitest';
import {
  registerWebViewFetcher,
  hasWebViewFetcher,
  getWebViewFetcher,
  type WebViewPostForm,
} from './webviewBridge';

describe('webviewBridge', () => {
  afterEach(() => {
    registerWebViewFetcher(null);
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
});