/* Demo stream generator.
   If the event provides its own generator.js, replace this file with the supplied
   script and keep the adapter contract: window.LogGenerator.createInitial(count)
   and window.LogGenerator.subscribe(callback). */
(function () {
  const levels = ["INFO", "INFO", "INFO", "DEBUG", "WARN", "ERROR"];
  const sources = ["auth.service", "api.gateway", "worker.queue", "db.pool", "cache.node", "scheduler"];
  const messages = [
    "Request completed successfully",
    "Connection pool reached configured threshold",
    "Cache refresh cycle finished",
    "Retry scheduled after upstream timeout",
    "User session validated",
    "Background task processed",
    "Unexpected response status received",
    "Health check passed"
  ];
  function makeLog(id) {
    const level = levels[Math.floor(Math.random() * levels.length)];
    const date = new Date(Date.now() - Math.floor(Math.random() * 86400000));
    return { id, timestamp: date.toISOString(), level,
      source: sources[Math.floor(Math.random() * sources.length)],
      message: messages[Math.floor(Math.random() * messages.length)] + " · trace=" + (100000 + Math.floor(Math.random() * 900000)) };
  }
  window.LogGenerator = {
    createInitial(count) { return Array.from({length: count}, (_, i) => makeLog(i + 1)); },
    subscribe(callback) {
      let paused = false;
      let stopped = false;
      const timer = setInterval(() => {
        if (!paused && !stopped) callback(makeLog(Date.now()));
      }, 40); // 25 records per second
      return {
        pause() { paused = true; },
        resume() { paused = false; },
        unsubscribe() { stopped = true; clearInterval(timer); }
      };
    }
  };
})();
