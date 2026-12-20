# LogStream 50K — Lite

A Vanilla HTML/CSS/JavaScript log inspector with windowed virtualization, live streaming, filtering, keyword matching and jump navigation.

## Run locally
Open `index.html` in a modern browser. No build step or package installation is required.

## Generator integration
The included `generator.js` is a local demo stream. If the competition supplies its own `generator.js`, replace this file while preserving the adapter contract:
- `window.LogGenerator.createInitial(count)` returns an array of log objects.
- `window.LogGenerator.subscribe(callback)` streams one log object to the callback and returns a controller with `pause()`, `resume()`, and `unsubscribe()` methods. For compatibility, the app also accepts a plain unsubscribe function, but true stream pausing requires the controller methods.

Each log should contain `timestamp`, `level`, `source`, and `message` fields. The app also works with its built-in fallback data.

## Virtualization approach
`getVisibleRange()` converts `scrollTop` and viewport height into a visible start/end range using the fixed 30px row height and 8 rows of overscan. The spacer receives the full filtered-list height, while the `.rows` layer is translated to the start offset. Only that slice is built on each animation frame. The render loop caps the slice at `MAX_DOM = 60`; this is independent of browser zoom because the maximum number is an explicit JavaScript limit. `replaceChildren()` replaces the current fragment in one DOM operation.

## README questions

### 1. How are `.log-row` elements updated on scroll?
The passive scroll listener schedules `render()` through `requestAnimationFrame`. `render()` calculates the visible range, creates a document fragment for that slice, then calls `rows.replaceChildren(fragment)`. This version re-renders the visible slice rather than maintaining a fixed pool. The slice end is clamped with `Math.min(range.end, range.start + MAX_DOM)`, where `MAX_DOM` is 60. Zoom changes the viewport's CSS-pixel dimensions, but cannot bypass that explicit cap.

### 2. How is user scrolling distinguished from auto-scroll, and how does Next Match calculate its position?
Programmatic scroll operations set `ownScroll` before changing `scrollTop`; the scroll listener ignores those events while the flag is set. User scroll events are therefore used to update the pinned-to-bottom state. When the user moves away from the bottom, auto-scroll stops and the Jump to Latest control appears. Search matches are stored as indices in the currently filtered array. Next Match selects the next filtered index and sets `scrollTop = index * ROW_HEIGHT`, so the position is calculated after the active level filter has been applied.

## Performance and safety notes
- 50,000 initial records are held in an array; only at most 60 `.log-row` nodes are rendered.
- Incoming records are appended and the filtered view is incrementally updated.
- Rendering is batched with `requestAnimationFrame`.
- User-controlled log content is inserted with `textContent` / text nodes, not `innerHTML`, preventing HTML injection.
- The stream interval is cleared on page unload. Pause/Resume controls the generator itself, so paused records are not generated and then silently discarded.
- Fixed row height keeps spacer and scroll offset calculations consistent.

## Before submission
1. Replace the demo generator with the official starter `generator.js` if supplied.
2. Test the required scenarios and inspect the browser console.
3. Capture screenshots or a short recording and add them here.
![alt text](image.png)
4. Deploy the folder using Vercel, Netlify, or GitHub Pages and add your live URL.


## Quick verification checklist
- Open the page and confirm Total Logs starts at 50,000 and increases by 25 each second while live.
- Confirm Rendered DOM Nodes never exceeds 60 while scrolling and resizing/zooming.
- Pause the stream and confirm Total Logs stops increasing; resume and confirm it continues.
- Apply each severity filter, search for a keyword, and use Previous/Next to visit matches.
- Scroll upward and confirm auto-follow stops and Jump to Latest appears; click it to return to the newest records.
- Check the browser console for errors before submitting.
