export function startNewContentWatching(
  onNewNodes: (roots: HTMLElement[]) => void,
): () => void {
  let queued: HTMLElement[] = [];
  let timer: number | null = null;

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.classList?.contains('vm-word') || node.classList?.contains('vm-popup-host')) {
          continue;
        }
        queued.push(node);
      }
    }
    if (!queued.length) return;
    if (timer != null) return;
    timer = window.setTimeout(() => {
      const batch = queued;
      queued = [];
      timer = null;
      onNewNodes(batch);
    }, 400);
  });

  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    if (timer != null) window.clearTimeout(timer);
  };
}

export async function yieldToMain(): Promise<void> {
  await new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) {
      (window as Window & { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(
        () => resolve(),
      );
    } else {
      setTimeout(() => resolve(), 0);
    }
  });
}
