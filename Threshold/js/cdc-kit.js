/* cdc-kit.js chứa những phần dùng chung cho các hình nằm sau hình chính của cdc-pr.qmd: khung hình,
   cách viết số, nút bấm, thanh trượt, cột số ca, đường ngưỡng và quy tắc cảnh báo.
   Cũng như ở hình chính, mỗi hình có một hàm draw() vẽ lại toàn bộ từ trạng thái hiện tại. */
const CDCKIT = (function (C) {
  'use strict';
  const { W, YA, NM } = C;
  // số viết kiểu Việt Nam: dấu phẩy cho phần thập phân, dấu chấm cho hàng nghìn
  const num = spec => { const f = d3.format(spec); return v => f(v).replace(/[.,]/g, c => (c === '.' ? ',' : '.')); };
  const f0 = num(',.0f'), f1 = num(',.1f');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
  const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { return false; } })();
  const touch = (() => { try { return matchMedia('(hover: none)').matches; } catch (err) { return false; } })();
  const add = (p, tag, cls) => { const x = p.append(tag); if (cls) x.attr('class', cls); return x; };
  const ICON = { play: 'M3 1.8v8.4L10.2 6z', stop: 'M2.4 2H5v8H2.4zM7 2h2.6v8H7z' };
  const icon = k => `<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="${ICON[k]}"/></svg>`;

  /* ---- khung của một hình: tên hình bên trái, kết quả chính bên phải ---- */
  function card(sel, title) {
    const mount = document.querySelector(sel); if (!mount) return null;
    const root = d3.select(mount).classed('cdc-fig', true).classed('sub', true), hd = add(root, 'div', 'hd');
    const tt = add(hd, 'div', 'tt').attr('role', 'heading').attr('aria-level', 3).text(title), pill = add(hd, 'div', 'pill').attr('aria-live', 'polite');
    let last = null;
    return { root, title: t => tt.text(t), status: (t, alarm) => { const k = t + alarm; if (k === last) return; last = k; pill.text(t).classed('al', !!alarm); } };
  }
  // vẽ lại từ đầu khi bề ngang thay đổi
  function sized(box, build) {
    let w0 = 0; const fit = () => { const w = box.node().clientWidth; if (w && Math.abs(w - w0) > 3) { w0 = w; build(w); } };
    fit(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(box.node());
  }
  const svgIn = (box, w, h) => box.html('').append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', w).attr('height', h).attr('role', 'img');

  // nút chạy và dừng: at() trả về vị trí, step(dt) tiến thêm dt giây và trả về false khi đã hết
  function player(btn, label, o) {
    let raf = 0, last = 0, on = false;
    const face = () => btn.html(icon(on ? 'stop' : 'play') + (on ? 'Dừng' : label)).classed('hot', on).classed('main', !on);
    const stop = () => { on = false; if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; face(); };
    const tick = now => { raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; if (o.step(dt)) raf = requestAnimationFrame(tick); else stop(); };
    btn.attr('type', 'button').on('click', () => { if (on) { stop(); return; } o.start(); if (reduce) { o.finish(); return; } on = true; face(); raf = requestAnimationFrame(tick); });
    face();
    if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(en => { if (on && !en[en.length - 1].isIntersecting) stop(); }).observe(btn.node().closest('.cdc-fig'));
    return { stop, get on() { return on; } };
  }
  // thanh trượt có hai nút ở hai đầu
  function slider(parent, o) {
    const g = add(parent, 'div', 'wk'); if (o.label) add(g, 'span', 'k').text(o.label);
    const dec = add(g, 'button', 'step').attr('type', 'button').attr('aria-label', o.prev).text('−');
    const rng = add(g, 'input', 'rng').attr('type', 'range').attr('min', o.min).attr('max', o.max).attr('step', 1).attr('aria-label', o.aria);
    const inc = add(g, 'button', 'step').attr('type', 'button').attr('aria-label', o.next).text('+'), val = add(g, 'span', 'v');
    let cur = o.min; const set = v => o.on(clamp(Math.round(v), o.min, o.max));
    dec.on('click', () => set(cur - 1)); inc.on('click', () => set(cur + 1)); rng.on('input', function () { set(+this.value); });
    return { set: (v, text, spoken) => { cur = Math.round(v); rng.property('value', cur).style('--p', (100 * (v - o.min) / (o.max - o.min)).toFixed(2) + '%').attr('aria-valuetext', spoken || text); dec.property('disabled', cur <= o.min); inc.property('disabled', cur >= o.max); val.text(text); } };
  }
  // chú giải: mỗi mục là [loại, chữ]
  const legend = (parent, items) => { const g = add(parent, 'div', 'lg'); items.forEach(([k, t]) => { const i = add(g, 'span'); add(i, 'i', k); i.append('span').text(t); }); return g; };

  /* ---- cột, đường và quy tắc cảnh báo ---- */
  // nhiều cột trong một nét: b là danh sách { x, v }
  const bars = (b, w, y) => b.map(o => (o.v > 0 ? `M${(o.x - w / 2).toFixed(2)},${y(0).toFixed(2)}V${y(o.v).toFixed(2)}h${w.toFixed(2)}V${y(0).toFixed(2)}Z` : '')).join('');
  const line = pts => { let d = '', pen = 'M'; pts.forEach(p => { if (p[1] == null || Number.isNaN(p[1])) { pen = 'M'; return; } d += `${pen}${p[0].toFixed(2)},${p[1].toFixed(2)}`; pen = 'L'; }); return d; };
  // đường ngưỡng có viền trắng bên dưới, để vẫn thấy rõ khi đi qua các cột màu đỏ
  const two = (g, cls) => { const a = add(g, 'path', 'under'), b = add(g, 'path', cls); return { d: v => { a.attr('d', v); b.attr('d', v); return b; } }; };
  // Thayer: cảnh báo khi số ca vượt ngưỡng từ hai tuần liên tiếp trở lên. Trả về các tuần đó.
  function runs2(over) {
    const out = over.map(() => false); let a = 0;
    while (a < over.length) { if (!over[a]) { a++; continue; } let b = a; while (b < over.length && over[b]) b++; if (b - a >= 2) for (let j = a; j < b; j++) out[j] = true; a = b; }
    return out;
  }
  // lưới ngang và số trên trục số ca
  function grid(g, x0, x1, y, ticks, off = 6) {
    ticks.forEach(v => { add(g, 'line', v ? 'grid' : 'base').attr('x1', x0).attr('x2', x1).attr('y1', y(v)).attr('y2', y(v)); add(g, 'text', 'ax ax-end').attr('x', x0 - off).attr('y', y(v)).attr('dy', '.34em').text(f0(v)); });
  }
  const niceTop = v => { const p = Math.pow(10, Math.floor(Math.log10(v))); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(m => m * p).find(m => m >= v - 1e-9); };

  /* ---- số liệu: tuần thứ t đếm từ tuần 1 năm Y0; ngưỡng 75% đã làm trơn; mùa dịch trung bình ---- */
  const weekOf = t => ((t % W) + W) % W + 1;
  const casesAt = t => (t < 0 ? null : C.cases(C.Y0 + Math.floor(t / W), t % W + 1));
  const thayerAt = t => { const i = t - (YA - C.Y0) * W; return i >= 0 && i < NM ? C.D.s75[i] : null; };
  const WT = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  // trung bình số ca của từng tuần trong các năm trước năm y, làm trơn trên 11 tuần như ba đường phân vị
  function meanSeason(y) {
    const m = d3.range(W).map(w => d3.mean(d3.range(C.Y0, y), q => C.cases(q, w + 1)));
    return m.map((_, w) => d3.sum(WT, (k, j) => k * m[(w + j - 5 + W) % W]) / 36);
  }
  /* Một mùa dịch trung bình, bắt đầu từ tuần ít ca nhất và dời đi k tuần (k < 0 là đến sớm).
     Trước và sau mùa này, số ca được giữ ở mức thấp nhất. q là số tuần tính từ tuần ít ca nhất. */
  function wave(y) {
    const m = meanSeason(y), i0 = d3.minIndex(m), low = m[i0], at = p => { const a = Math.floor(p), u = p - a, g = n => (n < 0 || n > W ? low : m[(i0 + n) % W]); return mix(g(a), g(a + 1), u); };
    const thr = d3.range(W).map(w => C.D.s75[(y - YA) * W + w]);
    return { i0, low, peak: d3.max(m), at: (q, k) => at(q - k), thr: q => thr[((i0 + q) % W + W) % W], week: q => weekOf(i0 + q) };
  }
  return { num, f0, f1, clamp, mix, ease, reduce, touch, add, icon, card, sized, svgIn, player, slider, legend, bars, line, two, runs2, grid, niceTop, weekOf, casesAt, thayerAt, wave };
})(CDC);
if (typeof module !== 'undefined') module.exports = CDCKIT;
