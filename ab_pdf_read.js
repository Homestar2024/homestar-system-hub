// Homestar HQ - Air Balancing: PDF -> positioned text + colours (pdf.js). Works in the browser and in node (no colours in node unless markup carries them).
export async function pdfPages(doc, colourOf) {
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 }); const items = [], shapes = [];
    const tc = await pg.getTextContent();
    for (const i of tc.items) { if (!i.str || !i.str.trim()) continue; const [x, y] = vp.convertToViewportPoint(i.transform[4], i.transform[5]); const h = i.height || Math.hypot(i.transform[2], i.transform[3]) || 8; items.push({ s: i.str, x, y: y - h, w: i.width || 1, h }); }
    for (const a of await pg.getAnnotations()) {
      if ((a.subtype === 'Circle' || a.subtype === 'Square') && a.rect && a.color) { const q = vp.convertToViewportRectangle(a.rect); shapes.push({ x: (q[0] + q[2]) / 2, y: (q[1] + q[3]) / 2, w: Math.abs(q[2] - q[0]), h: Math.abs(q[3] - q[1]), color: [...a.color] }); }
      if (a.subtype !== 'FreeText' && a.subtype !== 'Widget') continue;
      const s = a.subtype === 'Widget' ? (typeof a.fieldValue === 'string' ? a.fieldValue : '') : (a.contentsObj && a.contentsObj.str) || (a.textContent || []).join('\n'); if (!s || !s.trim()) continue;
      const r = vp.convertToViewportRectangle(a.rect); items.push({ s, x: Math.min(r[0], r[2]), y: Math.min(r[1], r[3]), w: Math.abs(r[2] - r[0]), h: Math.abs(r[3] - r[1]), note: true });
    }
    const page = { w: vp.width, h: vp.height, items, shapes }; if (colourOf) await colourOf(pg, page, p); out.push(page);
  }
  return out;
}
// most common strongly coloured pixel inside each label box
export function sampleColours(ctx, scale, page) {
  for (const i of page.items) { if (!/^\s*(S|R|E|F|O|H|A|M|D)/i.test(i.s) || i.s.length > 40) continue;
    const x = Math.max(0, Math.floor(i.x * scale)), y = Math.max(0, Math.floor(i.y * scale)), w = Math.max(1, Math.ceil(i.w * scale)), h = Math.max(1, Math.ceil(i.h * scale)); let d; try { d = ctx.getImageData(x, y, w, h).data; } catch (e) { continue; }
    const b = {}; for (let k = 0; k < d.length; k += 4) { const M = Math.max(d[k], d[k + 1], d[k + 2]), m = Math.min(d[k], d[k + 1], d[k + 2]); if (M - m < 70) continue; const key = [d[k] >> 5, d[k + 1] >> 5, d[k + 2] >> 5].join(); const e = (b[key] = b[key] || [0, 0, 0, 0]); e[0]++; e[1] += d[k]; e[2] += d[k + 1]; e[3] += d[k + 2]; }
    const t = Object.values(b).sort((p, q) => q[0] - p[0])[0]; i.color = t && t[0] > 5 ? [t[1] / t[0], t[2] / t[0], t[3] / t[0]] : null; }
}
// Walls = long, solid, uncoloured dark lines. Returns { ok, between(x0,y0,x1,y1) } in 0-1 page fractions; between = number of walls crossed.
export function wallMap(ctx, W, H) {
  const d = ctx.getImageData(0, 0, W, H).data, N = W * H, a = new Uint8Array(N); for (let i = 0, k = 0; i < N; i++, k += 4) { const M = Math.max(d[k], d[k + 1], d[k + 2]), m = Math.min(d[k], d[k + 1], d[k + 2]); if (M < 115 && M - m < 45) a[i] = 1; }
  const core = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (a[i] && a[i - 1] && a[i + 1] && a[i - W] && a[i + W] && a[i - W - 1] && a[i - W + 1] && a[i + W - 1] && a[i + W + 1]) core[i] = 1; }
  const wall = new Uint8Array(N), seen = new Uint8Array(N), long = Math.max(W, H) * 0.03; let parts = 0; const st = [];   // keep only pieces longer than 3% of the sheet (drops lettering and symbols)
  for (let s = 0; s < N; s++) { if (!core[s] || seen[s]) continue; const part = []; let x0 = W, x1 = 0, y0 = H, y1 = 0; st.push(s); seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; part.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < N && core[j] && !seen[j]) { seen[j] = 1; st.push(j); } } if (Math.max(x1 - x0, y1 - y0) >= long) { parts++; for (const i of part) wall[i] = 1; } }
  const gap = Math.max(W, H) * 0.02;
  return { ok: parts >= 4, between(ax, ay, bx, by) { const X0 = ax * W, Y0 = ay * H, dx = bx * W - X0, dy = by * H - Y0, L = Math.hypot(dx, dy), n = Math.ceil(L * 2); let c = 0, last = -1e9; for (let k = 0; k <= n; k++) { const x = Math.round(X0 + dx * k / n), y = Math.round(Y0 + dy * k / n); if (x < 0 || y < 0 || x >= W || y >= H || !wall[y * W + x]) continue; const at = L * k / n; if (at - last > gap) c++; last = at; } return c; } };
}
