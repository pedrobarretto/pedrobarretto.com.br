# Drawing sketches in Excalidraw

Pedro keeps excalidraw.com open in a preview tab. Draw there by pasting elements, export by capturing "Copy to clipboard as SVG". Check the tab is empty first (or ask) so you don't wipe his drawing.

## 1. Paste elements

Run with `preview_evaluate` on the Excalidraw tab. Positions are canvas pixels. Keep everything `#1e1e1e` (black ink) so the site can invert it at night; use `opacity: 60` for secondary labels instead of grey or colour.

```js
(async () => {
  let seed = 1000;
  const base = (o) => ({
    id: Math.random().toString(36).slice(2, 12), angle: 0, strokeColor: "#1e1e1e",
    backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid",
    roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: null, seed: seed++,
    version: 1, versionNonce: seed++, isDeleted: false, boundElements: null, updated: 1,
    link: null, locked: false, ...o,
  });
  // Polyline or arrow through absolute points; `round` smooths it into a curve.
  const line = (pts, { arrow = false, round = false, o = {} } = {}) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const [x0, y0] = pts[0];
    return base({
      type: arrow ? "arrow" : "line", x: x0, y: y0,
      width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys),
      points: pts.map(([x, y]) => [x - x0, y - y0]), lastCommittedPoint: null,
      startBinding: null, endBinding: null, startArrowhead: null,
      endArrowhead: arrow ? "arrow" : null, roundness: round ? { type: 2 } : null, ...o,
    });
  };
  // Excalifont (fontFamily 5). Width is a guess; Excalidraw remeasures on paste.
  const text = (x, y, s, size = 20, align = "left", o = {}) => {
    const lines = s.split("\n");
    const w = Math.max(...lines.map((l) => l.length)) * size * 0.55;
    return base({
      type: "text", x: align === "center" ? x - w / 2 : align === "right" ? x - w : x, y,
      width: w, height: lines.length * size * 1.25, text: s, originalText: s, fontSize: size,
      fontFamily: 5, textAlign: align, verticalAlign: "top", containerId: null,
      autoResize: true, lineHeight: 1.25, ...o,
    });
  };

  const elements = [/* line(...), text(...) */];

  const dt = new DataTransfer();
  dt.setData("text/plain", JSON.stringify({ type: "excalidraw/clipboard", elements, files: {} }));
  document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }));
  await new Promise((r) => setTimeout(r, 400));
  // Shift+1: zoom to fit, so a snapshot shows the whole sketch.
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "!", code: "Digit1", shiftKey: true, bubbles: true }));
  return elements.length;
})()
```

To start over: `Cmd+A` then `Delete`, dispatched the same way as keydown events on `document`.

Look at it with `preview_snapshot` (`includeImage: true`) and fix overlaps: arrows should start a few pixels clear of their label, and labels shouldn't touch the line.

## 2. Export as SVG

Patch the clipboard so the export lands in a variable, open the context menu on the selection, and click the item:

```js
window.__captured = [];
navigator.clipboard.writeText = async (t) => { window.__captured.push(t); };
```

Then `preview_act` a right click on a selected element, and:

```js
(async () => {
  document.querySelector('[data-testid="copyAsSvg"] button, [data-testid="copyAsSvg"]').click();
  await new Promise((r) => setTimeout(r, 1500));
  // Strip the embedded font: it is long base64, and finish-svg.py adds it back.
  return window.__captured[0].replace(/<style class="style-fonts">[\s\S]*?<\/style>/, '<style class="style-fonts"></style>');
})()
```

## 3. Finish it

Write the returned SVG to the scratchpad as `<name>.raw.svg`, download the font once, and run the script:

```sh
curl -s -o excalifont.woff2 "https://excalidraw.nyc3.cdn.digitaloceanspaces.com/oss/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2"
python3 -I .claude/skills/write-post/finish-svg.py excalifont.woff2 <name>.raw.svg public/thoughts/<slug>/<name>.svg
```

If the font URL 404s, take the current Excalifont URL from the tab's network entries (`preview_snapshot`).

Check the result: `qlmanage -t -s 1200 -o <dir> <file>.svg` renders a PNG you can Read (it crops to a square, which is fine).
