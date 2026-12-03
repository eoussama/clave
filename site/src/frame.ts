/**
 * Wraps a function so it runs at most once a frame, however often it's called.
 *
 * @param run The function.
 * @returns The wrapped function.
 */
export function perFrame(run: () => void): () => void {
  let queued = false;

  return () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        run();
      });
    }
  };
}
