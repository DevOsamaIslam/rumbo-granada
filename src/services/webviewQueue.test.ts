import { describe, it, expect, vi, afterEach } from 'vitest';

import { createWebViewQueue } from './webviewQueue';

const ARRIVALS_URL =
  'https://www.transportesrober.com/flotamovimiento/paradas.htm';

function setup() {
  const inject = vi.fn();
  const queue = createWebViewQueue(inject);
  return { inject, queue };
}

/** Marks the challenge as solved (real form present). */
function solve(queue: ReturnType<typeof createWebViewQueue>) {
  queue.handleMessage(JSON.stringify({ type: 'probe', ready: true }));
}

describe('createWebViewQueue', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('injects the probe script on load end', () => {
    const { inject, queue } = setup();
    queue.handleLoadEnd();
    expect(inject).toHaveBeenCalledTimes(1);
    expect(inject.mock.calls[0][0]).toContain("input[name=\"parada\"]");
  });

  it('does not start a request until the challenge is solved', async () => {
    const { inject, queue } = setup();

    const promise = queue.postForm(ARRIVALS_URL, { parada: '9' });
    expect(inject).not.toHaveBeenCalled();

    solve(queue);
    expect(inject).toHaveBeenCalledTimes(1);

    queue.handleMessage(JSON.stringify({ id: 1, html: 'ok' }));
    await expect(promise).resolves.toBe('ok');
  });

  it('posts the stop code from the page context and resolves the HTML', async () => {
    const { inject, queue } = setup();
    solve(queue);

    const promise = queue.postForm(ARRIVALS_URL, { excel: '', parada: '9' });

    const script = inject.mock.calls.at(-1)?.[0] as string;
    expect(script).toContain('parada=9');
    expect(script).toContain("credentials:'include'");

    queue.handleMessage(JSON.stringify({ id: 1, html: '<div class="tfr">r</div>' }));
    await expect(promise).resolves.toBe('<div class="tfr">r</div>');
  });

  it('serialises requests through the single WebView', async () => {
    const { inject, queue } = setup();
    solve(queue);

    const p1 = queue.postForm(ARRIVALS_URL, { parada: '9' });
    const p2 = queue.postForm(ARRIVALS_URL, { parada: '10' });
    // Only the first is in flight.
    expect(inject).toHaveBeenCalledTimes(1);

    queue.handleMessage(JSON.stringify({ id: 1, html: 'A' }));
    await expect(p1).resolves.toBe('A');
    // The second starts only after the first resolves.
    expect(inject).toHaveBeenCalledTimes(2);

    queue.handleMessage(JSON.stringify({ id: 2, html: 'B' }));
    await expect(p2).resolves.toBe('B');
  });

  it('rejects the active request when the page reports an error', async () => {
    const { queue } = setup();
    solve(queue);

    const promise = queue.postForm(ARRIVALS_URL, { parada: '9' });
    queue.handleMessage(JSON.stringify({ id: 1, error: 'WAF blocked' }));

    await expect(promise).rejects.toThrow('WAF blocked');
  });

  it('ignores messages that do not match the active request', async () => {
    const { queue } = setup();
    solve(queue);

    const promise = queue.postForm(ARRIVALS_URL, { parada: '9' });
    // Stale/unknown id is dropped; the request stays pending.
    queue.handleMessage(JSON.stringify({ id: 99, html: 'stale' }));

    queue.handleMessage(JSON.stringify({ id: 1, html: 'fresh' }));
    await expect(promise).resolves.toBe('fresh');
  });

  it('times out a request that never completes', async () => {
    const inject = vi.fn();
    // Real (short) timeout so the suite does not depend on fake timers.
    const queue = createWebViewQueue(inject, { timeoutMs: 10 });
    solve(queue);

    const promise = queue.postForm(ARRIVALS_URL, { parada: '9' });

    await expect(promise).rejects.toThrow('timed out');
  });

  it('dispose rejects queued and active requests', async () => {
    const { queue } = setup();
    solve(queue);

    const p1 = queue.postForm(ARRIVALS_URL, { parada: '9' });
    const p2 = queue.postForm(ARRIVALS_URL, { parada: '10' });

    queue.dispose();

    await expect(p1).rejects.toThrow('disposed');
    await expect(p2).rejects.toThrow('disposed');
  });

  it('reload rejects the active and queued requests and reloads the page', async () => {
    const inject = vi.fn();
    const reloadPage = vi.fn();
    const queue = createWebViewQueue(inject, { reload: reloadPage });
    solve(queue);

    const p1 = queue.postForm(ARRIVALS_URL, { parada: '9' });
    const p2 = queue.postForm(ARRIVALS_URL, { parada: '10' });

    queue.reload();

    await expect(p1).rejects.toThrow('reloading');
    await expect(p2).rejects.toThrow('reloading');
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('waits for a fresh probe after reload before sending again', async () => {
    const inject = vi.fn();
    const queue = createWebViewQueue(inject, { reload: vi.fn() });
    solve(queue);

    queue.reload();

    // `ready` was reset by reload: a new request must not inject until the
    // reloaded page has re-solved the challenge (probe ready:true).
    const promise = queue.postForm(ARRIVALS_URL, { parada: '9' });
    expect(inject).not.toHaveBeenCalled();

    solve(queue);
    expect(inject).toHaveBeenCalledTimes(1);

    queue.handleMessage(JSON.stringify({ id: 1, html: 'ok' }));
    await expect(promise).resolves.toBe('ok');
  });
});