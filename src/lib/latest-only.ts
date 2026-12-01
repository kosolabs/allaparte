/**
 * Wraps an async task so one call runs at a time. A call made while one runs
 * waits for it, replacing any call already waiting, so the task catches up
 * with the newest arguments instead of working through a backlog.
 */
export function latestOnly<A>(
  task: (args: A) => Promise<void>,
): (args: A) => void {
  let waiting: { args: A } | undefined;
  let running = false;

  async function drain() {
    running = true;
    try {
      while (waiting) {
        const { args } = waiting;
        waiting = undefined;
        await task(args);
      }
    } finally {
      running = false;
    }
  }

  return (args) => {
    waiting = { args };
    if (!running) void drain();
  };
}
