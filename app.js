(() => {
  "use strict";
  const MAX_DOM = 60;
  const ROW_HEIGHT = 30;
  const OVERSCAN = 8;
  const INITIAL_COUNT = 50000;
  const $ = id => document.getElementById(id);
  const viewport = $("viewport"), spacer = $("spacer"), rows = $("rows");
  const levelFilter = $("levelFilter"), searchInput = $("searchInput");
  const totalCount = $("totalCount"), filteredCount = $("filteredCount");
  const domCount = $("domCount"), matchCount = $("matchCount");
  const rangeLabel = $("rangeLabel"), jumpLatest = $("jumpLatest");
  let logs = [], filtered = [], matches = [];
  let streamPaused = false, streamController = null, pinnedToBottom = true;
  let ownScroll = false, scrollRelease = 0, currentMatch = -1;
  let renderQueued = false, filterTimer = 0;

  const fmt = n => n.toLocaleString("en-US");
  const safe = value => String(value ?? "");
  function getVisibleRange(scrollTop, viewportHeight, rowHeight, totalCount, overscan = 5) {
    const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const visibleCount = Math.ceil(viewportHeight / rowHeight) + overscan * 2;
    return { start, end: Math.min(totalCount, start + visibleCount), offsetY: start * rowHeight };
  }
  function isBottom() {
    return viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < ROW_HEIGHT * 2;
  }
  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => { renderQueued = false; render(); });
  }
  function makeRow(log, absoluteIndex) {
    const row = document.createElement("div");
    row.className = "log-row";
    row.dataset.index = absoluteIndex;
    const time = document.createElement("span"); time.className = "time";
    time.textContent = new Date(log.timestamp).toLocaleTimeString();
    const level = document.createElement("span"); level.className = "level " + log.level;
    level.textContent = log.level;
    const source = document.createElement("span"); source.className = "source"; source.textContent = log.source;
    const message = document.createElement("span"); message.className = "message";
    const query = searchInput.value.trim();
    if (query) {
      const lower = safe(log.message).toLowerCase(), needle = query.toLowerCase();
      const at = lower.indexOf(needle);
      if (at >= 0) {
        message.append(document.createTextNode(safe(log.message).slice(0, at)));
        const mark = document.createElement("mark"); mark.textContent = safe(log.message).slice(at, at + query.length);
        message.append(mark, document.createTextNode(safe(log.message).slice(at + query.length)));
      } else message.textContent = log.message;
    } else message.textContent = log.message;
    row.append(time, level, source, message);
    return row;
  }
  function render() {
    const count = filtered.length;
    spacer.style.height = (count * ROW_HEIGHT) + "px";
    const range = getVisibleRange(viewport.scrollTop, viewport.clientHeight, ROW_HEIGHT, count, OVERSCAN);
    const cappedEnd = Math.min(range.end, range.start + MAX_DOM);
    const fragment = document.createDocumentFragment();
    for (let i = range.start; i < cappedEnd; i++) fragment.appendChild(makeRow(filtered[i].log, filtered[i].originalIndex));
    rows.replaceChildren(fragment);
    rows.style.transform = `translateY(${range.offsetY}px)`;
    totalCount.textContent = fmt(logs.length);
    filteredCount.textContent = fmt(count);
    domCount.textContent = `${rows.querySelectorAll(".log-row").length} / ${MAX_DOM}`;
    matchCount.textContent = fmt(matches.length);
    rangeLabel.textContent = count ? `${fmt(range.start + 1)}–${fmt(cappedEnd)} OF ${fmt(count)}` : "NO LOGS";
    $("prevMatch").disabled = matches.length === 0;
    $("nextMatch").disabled = matches.length === 0;
  }
  function applyFilters(keepPosition = true) {
    const oldTop = viewport.scrollTop;
    const level = levelFilter.value, query = searchInput.value.trim().toLowerCase();
    filtered = [];
    matches = [];
    for (let i = 0; i < logs.length; i++) {
      const log = logs[i];
      if (level !== "ALL" && log.level !== level) continue;
      const haystack = `${log.level} ${log.source} ${log.message} ${log.id}`.toLowerCase();
      if (query && !haystack.includes(query)) continue;
      const item = { log, originalIndex: i };
      filtered.push(item);
      if (query) matches.push(filtered.length - 1);
    }
    spacer.style.height = (filtered.length * ROW_HEIGHT) + "px";
    if (keepPosition) viewport.scrollTop = Math.min(oldTop, Math.max(0, filtered.length * ROW_HEIGHT - viewport.clientHeight));
    else viewport.scrollTop = 0;
    currentMatch = -1;
    scheduleRender();
  }
  function appendLog(log) {
    logs.push(log);
    const wasPinned = pinnedToBottom;
    // Fast path: update current filtered view only when new record passes filters.
    const level = levelFilter.value, query = searchInput.value.trim().toLowerCase();
    const matchesLevel = level === "ALL" || log.level === level;
    const haystack = `${log.level} ${log.source} ${log.message} ${log.id}`.toLowerCase();
    if (matchesLevel && (!query || haystack.includes(query))) {
      filtered.push({ log, originalIndex: logs.length - 1 });
      if (query) matches.push(filtered.length - 1);
    }
    if (wasPinned && matchesLevel && (!query || haystack.includes(query))) {
      ownScroll = true;
      viewport.scrollTop = Math.max(0, filtered.length * ROW_HEIGHT - viewport.clientHeight);
      requestAnimationFrame(() => { ownScroll = false; });
    }
    scheduleRender();
  }
  function setPinned(value) {
    pinnedToBottom = value;
    jumpLatest.hidden = value;
  }
  function jumpToFilteredIndex(index) {
    if (index < 0 || index >= filtered.length) return;
    setPinned(false);
    ownScroll = true;
    viewport.scrollTop = index * ROW_HEIGHT;
    scheduleRender();
    requestAnimationFrame(() => { ownScroll = false; });
  }
  function navigateMatch(direction) {
    if (!matches.length) return;
    currentMatch = (currentMatch + direction + matches.length) % matches.length;
    jumpToFilteredIndex(matches[currentMatch]);
  }

  viewport.addEventListener("scroll", () => {
    scheduleRender();
    if (ownScroll) return;
    const atBottom = isBottom();
    if (atBottom) setPinned(true);
    else setPinned(false);
  }, { passive: true });
  levelFilter.addEventListener("change", () => applyFilters());
  searchInput.addEventListener("input", () => {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(() => applyFilters(), 80);
  });
  $("prevMatch").addEventListener("click", () => navigateMatch(-1));
  $("nextMatch").addEventListener("click", () => navigateMatch(1));
  jumpLatest.addEventListener("click", () => {
    setPinned(true); ownScroll = true;
    viewport.scrollTop = viewport.scrollHeight;
    requestAnimationFrame(() => { ownScroll = false; scheduleRender(); });
  });
  $("pauseButton").addEventListener("click", () => {
    streamPaused = !streamPaused;
    if (streamPaused) streamController?.pause?.();
    else streamController?.resume?.();
    $("pauseButton").textContent = streamPaused ? "▶ RESUME STREAM" : "Ⅱ PAUSE STREAM";
    $("streamStatus").textContent = streamPaused ? "STREAM PAUSED" : "STREAM LIVE";
    $("streamStatus").style.color = streamPaused ? "#f5c96b" : "";
  });

  function startStream() {
    if (window.LogGenerator?.subscribe) {
      const result = window.LogGenerator.subscribe(appendLog);
      if (typeof result === "function") streamController = { unsubscribe: result };
      else streamController = result;
      if (streamPaused) streamController?.pause?.();
    } else {
      // Fallback stream with the same pause/resume/unsubscribe contract.
      let stopped = false;
      let paused = false;
      const timer = setInterval(() => {
        if (!stopped && !paused) appendLog({ id: Date.now(), timestamp: new Date().toISOString(),
          level: ["INFO","WARN","DEBUG","ERROR"][Math.floor(Math.random()*4)],
          source: "fallback.stream", message: "Synthetic live event received" });
      }, 40);
      streamController = { pause() { paused = true; }, resume() { paused = false; },
        unsubscribe() { stopped = true; clearInterval(timer); } };
    }
  }
  logs = window.LogGenerator?.createInitial
    ? window.LogGenerator.createInitial(INITIAL_COUNT)
    : Array.from({length: INITIAL_COUNT}, (_, i) => ({id:i+1,timestamp:new Date(Date.now()-i*250).toISOString(),
      level:["INFO","DEBUG","WARN","ERROR"][i%4],source:"bootstrap.loader",message:"Initial log record loaded · sequence="+(i+1)}));
  applyFilters(false);
  setPinned(true);
  // The spacer height is set synchronously by applyFilters, so this lands at the newest records.
  viewport.scrollTop = Math.max(0, filtered.length * ROW_HEIGHT - viewport.clientHeight);
  scheduleRender();
  startStream();
  window.addEventListener("beforeunload", () => streamController?.unsubscribe?.());
  // Expose small diagnostics for README/testing.
  window.LogStreamDebug = { get logs(){return logs.length;}, get filtered(){return filtered.length;},
    get domNodes(){return rows.querySelectorAll(".log-row").length;}, getVisibleRange };
})();
