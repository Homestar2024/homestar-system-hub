// Homestar HQ - Air Balancing: PDF -> positioned text + colours (pdf.js). Works in the browser and in node (no colours in node unless markup carries them).
export async function pdfPages(doc, colourOf) {
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 }); const items = [];
    const tc = await pg.getTextContent();
    for (const i of tc.items) { if (!i.str || !i.str.trim()) continue; const [x, y] = vp.convertToViewportPoint(i.transform[4], i.transform[5]); const h = i.height || Math.hypot(i.transform[2], i.transform[3]) || 8; items.push({ s: i.str, x, y: y - h, w: i.width || 1, h }); }
    for (const a of await pg.getAnnotations()) {
      if (a.subtype !== 'FreeText' && a.subtype !== 'Widget') continue;
      const s = a.subtype === 'Widget' ? (typeof a.fieldValue === 'string' ? a.fieldValue : '') : (a.contentsObj && a.contentsObj.str) || (a.textContent || []).join('\n'); if (!s || !s.trim()) continue;
      const r = vp.convertToViewportRectangle(a.rect); items.push({ s, x: Math.min(r[0], r[2]), y: Math.min(r[1], r[3]), w: Math.abs(r[2] - r[0]), h: Math.abs(r[3] - r[1]), note: true });
    }
    const page = { w: vp.width, h: vp.height, items }; if (colourOf) await colourOf(pg, page, p); out.push(page);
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
