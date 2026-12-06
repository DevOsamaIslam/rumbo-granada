// Framework-agnostic request queue for the hidden live-API WebView.
//
// The WebView solves the Imperva/Incapsula JS challenge, then this queue runs
// each form POST from the page context (same-origin, cookies attached) by
// injecting a `fetch` script and reading the HTML back via `postMessage`.
// Requests are serialised through the single WebView and each has its own
// timeout so one slow call cannot stall the queue forever.
//
// Kept free of React so it can be unit-tested directly; `WebViewFetcher` is a
// thin wrapper that wires `inject`/`onMessage`/`onLoadEnd` to a WebView ref.
import type { WebViewPostForm } from './webviewBridge';

const DEFAULT_TIMEOUT_MS = 20_000;

const PROBE_SCRIPT =
  "window.ReactNativeWebView.postMessage(JSON.stringify({type:'probe',ready:!!document.querySelector('input[name=\"parada\"]')}));true;";

interface PendingRequest {
  id: number;
  url: string;
  fields: Record<string, string>;
  resolve: (html: string) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

function buildFetchScript(request: PendingRequest): string {
  const body = new URLSearchParams(request.fields).toString();
  const payload = JSON.stringify({ id: request.id, url: request.url, body });
  // Runs in the page: same-origin POST with the solved session cookie attached.
  return `(function(){try{var p=${payload};fetch(p.url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'text/html,application/xhtml+xml'},body:p.body,credentials:'include'}).then(function(r){return r.text();}).then(function(t){window.ReactNativeWebView.postMessage(JSON.stringify({id:p.id,html:t}));}).catch(function(e){window.ReactNativeWebView.postMessage(JSON.stringify({id:p.id,error:String((e&&e.message)||e)}));});}catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({id:${request.id},error:String((e&&e.message)||e)}));}})();true;`;
}

export interface WebViewQueue {
  postForm: WebViewPostForm;
  /** Handles a `postMessage` payload from the page (probe or fetch result). */
  handleMessage: (data: string) => void;
  /** Called on WebView load end: probes whether the challenge has cleared. */
  handleLoadEnd: () => void;
  /** Rejects all in-flight/queued requests (e.g. on unmount). */
  dispose: () => void;
}

export interface WebViewQueueOptions {
  timeoutMs?: number;
  /** Builds the injected fetch script (overridable for tests). */
  buildFetchScript?: (request: {
    id: number;
    url: string;
    fields: Record<string, string>;
  }) => string;
  /** The probe script injected on load end (overridable for tests). */
  probeScript?: string;
}

export function createWebViewQueue(
  inject: (script: string) => void,
  options: WebViewQueueOptions = {},
): WebViewQueue {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const buildScript = options.buildFetchScript ?? buildFetchScript;
  const probeScript = options.probeScript ?? PROBE_SCRIPT;

  let ready = false;
  let lastId = 0;
  let active: PendingRequest | null = null;
  let pending: PendingRequest[] = [];

  function drain(): void {
    if (!ready || active) return;
    const next = pending.shift();
    if (!next) return;
    active = next;
    inject(buildScript(next));
  }

  const postForm: WebViewPostForm = (url, fields) =>
    new Promise<string>((resolve, reject) => {
      const id = (lastId += 1);
      const timer = setTimeout(() => {
        if (active && active.id === id) active = null;
        pending = pending.filter((r) => r.id !== id);
        reject(new Error('WebView request timed out'));
        drain();
      }, timeoutMs);

      pending.push({ id, url, fields, resolve, reject, timer });
      drain();
    });

  function handleMessage(data: string): void {
    let message: {
      type?: string;
      ready?: boolean;
      id?: number;
      html?: string;
      error?: string;
    };
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }

    if (message.type === 'probe') {
      if (message.ready) {
        ready = true;
        drain();
      }
      return;
    }

    const current = active;
    if (!current || current.id !== message.id) return;
    clearTimeout(current.timer);
    active = null;
    if (typeof message.html === 'string') {
      current.resolve(message.html);
    } else {
      current.reject(new Error(message.error || 'WebView request failed'));
    }
    drain();
  }

  function handleLoadEnd(): void {
    // Probe whether the Incapsula challenge has cleared (real form present).
    inject(probeScript);
  }

  function dispose(): void {
    for (const request of pending) {
      clearTimeout(request.timer);
      request.reject(new Error('WebView fetcher disposed'));
    }
    pending = [];
    if (active) {
      clearTimeout(active.timer);
      active.reject(new Error('WebView fetcher disposed'));
      active = null;
    }
  }

  return { postForm, handleMessage, handleLoadEnd, dispose };
}

export { buildFetchScript, PROBE_SCRIPT };