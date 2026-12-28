/* int-flow.js là khung chung cho bốn hình minh họa thuật toán trong intensity.qmd.
   Mỗi hình đi từ trái sang phải (trên màn hình hẹp thì từ trên xuống dưới):
     P  số ca của các mùa trước
     D  những giá trị được chọn và phân phối khớp với chúng
     C  mùa đang xét, được chia thành các mức theo ngưỡng vừa tính
   Ba phần dùng chung trục số ca, nên một ngưỡng tính được ở D chỉ cần kéo ngang sang C.
   Trạng thái của hình chỉ phụ thuộc vào pos, là số giây tính từ lúc bắt đầu. Mỗi lần được gọi, draw() vẽ lại
   cả hình từ pos, nên có thể dừng hoặc nhảy đến bất kỳ bước nào. */
const INTFLOW = (function (C) {
  'use strict';
  const { W, LV } = C;
  // số viết kiểu Việt Nam: dấu phẩy cho phần thập phân, dấu chấm cho hàng nghìn
  const num = spec => { const f = d3.format(spec); return v => f(v).replace(/[.,]/g, c => (c === '.' ? ',' : '.')); };
  const f0 = num(',.0f'), f1 = num(',.1f');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
  const inOut = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), flat = u => u;
  const seg = (t, a, b, ez) => (ez || inOut)(clamp((t - a) / (b - a), 0, 1));            // 0 trước a, 1 sau b
  function keys(t, K, ez) {                                                                // đi qua các mốc [thời điểm, giá trị]
    if (t <= K[0][0]) return K[0][1];
    for (let n = 1; n < K.length; n++) if (t < K[n][0]) return mix(K[n - 1][1], K[n][1], (ez || inOut)((t - K[n - 1][0]) / (K[n][0] - K[n - 1][0])));
    return K[K.length - 1][1];
  }
  const mq = q => { try { return matchMedia(q).matches; } catch (err) { return false; } };
  const reduce = mq('(prefers-reduced-motion: reduce)');
  const add = (p, tag, cls) => { const x = p.append(tag); if (cls) x.attr('class', cls); return x; };
  const ICON = { play: 'M3 1.8v8.4L10.2 6z', stop: 'M2.4 2H5v8H2.4zM7 2h2.6v8H7z' };
  const icon = k => `<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="${ICON[k]}"/></svg>`;

  /* ---- viết SVG dưới dạng chuỗi ---- */
  const attrs = o => { let s = ''; for (const k in o) { const v = o[k]; if (v == null || v === false) continue; s += ` ${k}="${typeof v === 'number' ? Math.round(v * 100) / 100 : v}"`; } return s; };
  const el = (t, o, inner) => (inner == null ? `<${t}${attrs(o)}/>` : `<${t}${attrs(o)}>${inner}</${t}>`);
  const grp = (o, ...kids) => (o.opacity != null && o.opacity <= 0.004 ? '' : el('g', o, kids.flat(3).join('')));
  const line = (x1, y1, x2, y2, cls, o) => el('line', { x1, y1, x2, y2, class: cls, ...o });
  const text = (x, y, s, cls, o) => el('text', { x, y, class: cls, ...o }, s);
  const poly = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join('');

  // vẽ lại từ đầu khi bề ngang thay đổi
  function sized(box, build) {
    let w0 = 0; const fit = () => { const w = box.node().clientWidth; if (w && Math.abs(w - w0) > 2) { w0 = w; build(w); } };
    fit(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(box.node());
  }

  /* ---- chỗ đặt tên mức trong dải màu sao cho không đè lên đường số ca ---- */
  // pts: các điểm của đường, box: { x0, x1, v, no }, v là hoành độ của vạch đứng, no là một ô đã có chữ, ys: các mức ngưỡng tính bằng pixel (từ dưới lên)
  const crosses = (pts, x0, x1, y0, y1) => pts.some((p, i) => { const q = pts[i + 1] || p, a = Math.min(p[1], q[1]), b = Math.max(p[1], q[1]); return q[0] >= x0 && p[0] <= x1 && b >= y0 && a <= y1; });
  function spots(pts, box, ys, fs) {
    const bar = box.v, no = box.no, hits = (x0, x1, y0, y1) => (bar != null && bar > x0 && bar < x1) || (no && x1 > no[0] && x0 < no[1] && y1 > no[2] && y0 < no[3]) || crosses(pts, x0, x1, y0, y1);
    return LV.map((name, i) => {
      const lo = ys[i], hi = ys[i + 1], h = lo - hi, w = name.length * fs * 0.56 + 6; if (h < fs + 1) return null;
      const cy = [(lo + hi) / 2]; if (h > 3 * fs) cy.push(lo - fs * 0.95, hi + fs * 0.95); if (h > 60) for (let k = 1; k < 5; k++) cy.push(lo - k * h / 5);
      // thử mép trái, ngay sau vạch đứng, mép phải, rồi mới đến những chỗ ở giữa
      const at = [[box.x0 + 6, false], [box.x1 - 6, true]]; if (bar != null) at.splice(1, 0, [bar + 7, false]); for (let x = box.x0 + 14; x + w < box.x1 - 6; x += 8) at.push([x, false]);
      for (const y of cy) for (const [x, right] of at) { const a = right ? x - w : x, b = right ? x : x + w; if (b < box.x1 && !hits(a - 3, b + 3, y - fs * 0.62, y + fs * 0.62)) return { i, x, y, right }; }
      return null;
    });
  }

  /* ================= một hình ================= */
  function flow(sel, cfg) {
    const mount = document.querySelector(sel); if (!mount) return null;
    const root = d3.select(mount).classed('cdc-fig', true).classed('int-fig', true).style('--n', cfg.steps.length);
    const side = add(root, 'div', 'side'), stage = add(root, 'div', 'stage');
    const CH = []; let t0 = 0; cfg.steps.forEach(o => { CH.push({ s: t0, e: t0 + o.d }); t0 += o.d; });
    const END = t0, chapterOf = p => { const c = CH.findIndex(o => p < o.e); return c < 0 ? CH.length - 1 : c; };
    let pos = END, play = null, raf = 0, last = 0, G = null, svg = null, onStep = -1, face = '';

    /* ---- nút bấm và danh sách các bước ---- */
    const btn = add(add(side, 'div', 'btns'), 'button', 'main').attr('type', 'button').on('click', press), algo = add(side, 'div', 'algo');
    const ST = cfg.steps.map((o, c) => {
      const box = add(algo, 'div', 'st'), h = add(box, 'button', 'st-h').attr('type', 'button').on('click', () => playFrom(c, c));
      add(h, 'span', 'n').text(c + 1); add(h, 'span', 'nm').text(o.name); const out = add(h, 'span', 'out');
      const b = add(add(box, 'div', 'st-b'), 'div', 'st-in'); add(b, 'div', 'st-t').text(o.name); add(b, 'p').html(o.text); if (o.code) add(add(b, 'pre'), 'code').html(o.code);
      return { box, h, out };
    });
    const live = add(side, 'div', 'sr').attr('aria-live', 'polite');
    function sidebar(c) {
      ST.forEach((o, i) => { o.box.classed('done', i < c); const t = i <= c ? cfg.steps[i].out : ''; if (o.t !== t) { o.t = t; o.out.html(t); } });
      if (c !== onStep) { onStep = c; ST.forEach((o, i) => { o.box.classed('on', i === c); o.h.attr('aria-expanded', i === c); }); live.text(`Bước ${c + 1}: ${cfg.steps[c].name}.`); }
      const f = play ? 'stop' : pos >= END - 1e-6 ? 'again' : 'on';
      if (f !== face) { face = f; btn.html(icon(f === 'stop' ? 'stop' : 'play') + { stop: 'Dừng', again: 'Xem từng bước', on: 'Xem tiếp' }[f]).classed('hot', f === 'stop').classed('main', f !== 'stop'); }
    }

    /* ---- kích thước ---- */
    function build(w) {
      const small = w < 600, L = small ? 35 : 38, fs = small ? 11 : 12.5;
      G = { w, small, L, fs };
      if (small) {                                       // P ở trên, D và C ở dưới
        const h = 168; G.h = h; G.P = { x0: L, x1: w - 4, yT: 40, yB: 40 + h }; const y2 = G.P.yB + 72; G.yT = y2; G.yB = y2 + h; G.H = G.yB + 24;
        const lab = 66, heap = clamp(w * 0.12, 34, 60), wd = clamp(w * 0.16, 46, 90); G.D = { h0: L, x: L + heap, wd, lab }; G.C = { x0: L + heap + wd + lab, x1: w - 4 }; G.names = false;
      } else {
        const h = cfg.h || 366; G.h = h; G.yT = 46; G.yB = 46 + h; G.H = G.yB + 25; const inner = w - L - 68, pw = inner * 0.455, dw = inner * 0.32;
        G.P = { x0: L, x1: L + pw, yT: G.yT, yB: G.yB }; const h0 = L + pw + 12, heap = dw * 0.23, lab = 88; G.D = { h0, x: h0 + heap, wd: dw - heap - lab, lab }; G.C = { x0: h0 + dw, x1: w - 68 }; G.names = true;
      }
      G.R = { x0: G.D.h0 + (small ? 0 : 26), x1: small ? w - 4 : w - 8 };      // cả phần bên phải, dùng cho hình phụ ở bước 1
      stage.html(''); svg = add(stage, 'svg').attr('viewBox', `0 0 ${w} ${G.H}`).attr('width', w).attr('height', G.H).attr('role', 'img').attr('aria-label', cfg.aria);
      if (cfg.build) cfg.build(G, F); draw();
    }

    /* ---- công cụ vẽ ---- */
    const F = {
      get G() { return G; },
      // trục số ca: u = 0 là trục thường (từ 0 đến vl), u = 1 là trục log (từ 1 đến vg)
      row2: 1, set(u, vl) { F.u = u; F.vl = vl || cfg.vl; const f = v => G.h * ((1 - F.u) * v / F.vl + F.u * (v > 1 ? Math.log(v) / Math.log(cfg.vg) : 0)); F.yP = v => G.P.yB - f(v); F.yD = v => G.yB - f(v); },
      tick(v, op) {
        if (op < 0.02) return ''; const y = F.yP(v), o = []; if (y < G.P.yT - 2) return '';
        o.push(line(G.P.x0, y, G.P.x1, y, v || F.u > 0 ? 'grid' : 'base', { opacity: op }), text(G.L - 6, y, f0(v), 'ax ax-end', { dy: '.34em', opacity: op })); if (G.small && F.row2 > 0.01) o.push(text(G.L - 6, F.yD(v), f0(v), 'ax ax-end', { dy: '.34em', opacity: op * F.row2 }));
        return o;
      },
      grid() { const a = 1 - seg(F.u, 0, 0.5, flat), b = seg(F.u, 0.5, 1, flat); return [cfg.ticks.map(v => F.tick(v, a)), [1, 10, 100, 1000].map(v => F.tick(v, b))]; },
      // số ca của mùa y từ tuần a đến tuần b, mỗi tuần một cột; X(n) là hoành độ của mép trái tuần thứ n
      area(y, a, b, X, Y, yB) { const x = C.season(y); let d = `M${X(a - 1).toFixed(2)},${yB}`; for (let k = a; k <= b; k++) d += `V${Y(x[k - 1]).toFixed(2)}H${X(k).toFixed(2)}`; return d + `V${yB}Z`; },
      // khoảng tuần đang hiện trên P khi phóng to từ [a0, b0] sang [a1, b1]
      span(a0, b0, a1, b1, z) { const s0 = b0 - a0, s1 = b1 - a1, s = Math.exp(mix(Math.log(s0), Math.log(s1), z)), r = Math.abs(s0 - s1) < 1e-9 ? z : (s0 - s) / (s0 - s1), a = mix(a0, a1, r); return [a, a + s]; },
      X(d) { return n => G.P.x0 + (n - d[0]) / (d[1] - d[0]) * (G.P.x1 - G.P.x0); },
      clip(id, inner, o) { return `<clipPath id="${id}">${el('rect', { x: G.P.x0, y: G.P.yT - 2, width: G.P.x1 - G.P.x0, height: G.P.yB - G.P.yT + 3 })}</clipPath>` + grp({ 'clip-path': `url(#${id})`, ...o }, inner); },

      // xếp các chấm sát trục của D: chấm nào chồng lên chấm trước thì lùi sang trái
      heap(list, Y) {
        const done = [], step = G.small ? 1.6 : 2; list.forEach(p => { p.r0 = p.r0 || p.r; p.r = p.r0 * (G.small ? 0.78 : 1); }); const o = list.slice().sort((p, q) => q.r - p.r || p.v - q.v);
        o.forEach(p => { const y = Y(p.v); let x = -(p.r + 2.5); while (done.some(q => (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + p.r + 0.5) ** 2) && x > -G.D.x + G.D.h0 - 14) x -= step; done.push({ x, y, r: p.r }); p.hx = x; });
        return list;
      },
      dot(x, y, r, cls, op) { return op <= 0.01 || r <= 0.05 ? '' : el('circle', { cx: x, cy: y, r, class: 'dt ' + cls, opacity: op < 1 ? op : null }); },

      /* phân phối nằm nghiêng bên phải trục của D. o: { log, m, s, cuts, cls, upto, grow, op }
         Bề ngang tỷ lệ với mật độ tính theo trục đang dùng, nên phân phối log-chuẩn cân đối khi trục là log. */
      dist(o) {
        if (o.op <= 0.01 || o.grow <= 0) return ''; const Y = F.yD, u = F.u, q = z => (o.log ? Math.exp(o.m + z * o.s) : o.m + z * o.s), P = [], n = 120;
        for (let i = 0; i <= n; i++) { const z = mix(-3.3, 3.3, i / n), v = q(z); if (v < 0 || (u > 0.02 && v < 1)) continue; if (Y(v) < G.yT - 12) break;
          const pdf = Math.exp(-0.5 * z * z) / (o.s * (o.log ? v : 1)), dy = (1 - u) / F.vl + u / (v * Math.log(cfg.vg)); P.push({ z, y: Y(v), w: pdf / dy }); }
        const top = Math.max(...P.map(p => p.w)), x0 = G.D.x, wd = G.D.wd * o.grow; P.forEach(p => { p.x = x0 + p.w / top * wd; });
        const zc = [-9, ...o.cuts.map(p => C.qnorm(p)), 9], up = o.upto >= 1 ? 9 : o.upto <= 0 ? -9 : C.qnorm(o.upto), at = z => { const i = P.findIndex(p => p.z >= z); if (i <= 0) return i ? P[P.length - 1] : P[0]; const a = P[i - 1], b = P[i], r = (z - a.z) / (b.z - a.z); return { x: mix(a.x, b.x, r), y: mix(a.y, b.y, r) }; };
        const parts = o.cls.map((c, i) => { const a = zc[i], b = Math.min(zc[i + 1], up); if (b <= a) return ''; const A = at(a), B = at(b), mid = P.filter(p => p.z > a && p.z < b); return el('path', { class: 'zn ' + c, d: `M${x0},${A.y.toFixed(2)}` + [A, ...mid, B].map(p => `L${p.x.toFixed(2)},${p.y.toFixed(2)}`).join('') + `L${x0},${B.y.toFixed(2)}Z` }); });
        return grp({ opacity: o.op }, parts, el('path', { class: 'curve', d: poly(P.map(p => [p.x, p.y])) }));
      },
      axisD(op) { return op <= 0 ? '' : line(G.D.x, G.yT - 4, G.D.x, G.yB, 'axis', { opacity: op }); },
      // một ngưỡng: đường ngang từ trục của D, chữ nằm ngay trên đường (below: ngay dưới). ext: đã kéo sang C đến đâu
      mark(v, label, o) {
        const op = o.op == null ? 1 : o.op; if (op <= 0.01) return ''; const y = F.yD(v), x1 = mix(G.D.x, G.C.x0 - 2, o.grow == null ? 1 : o.grow), x2 = mix(x1, G.C.x1, o.ext || 0);
        return grp({ opacity: op, class: 'mk ' + (o.cls || '') }, line(G.D.x, y, x2, y, 'mkl'), label ? text(G.C.x0 - 7, o.below ? y + 11.5 : y - 4.5, label, 'lab halo ax-end', { opacity: seg(o.grow == null ? 1 : o.grow, 0.6, 1, flat) }) : '');
      },

      /* mùa đang xét. o: { cuts, band, line, ghost, v: [{ k, t, op }], peak } */
      season(o) {
        const { x0, x1 } = G.C, Y = F.yD, x = C.season(cfg.nam), X = k => x0 + (k - 0.5) / W * (x1 - x0), c = o.cuts.map(v => Math.max(v, o.cuts[0])), out = [];
        const ys = [G.yB, ...c.map(v => Math.max(G.yT, Math.min(G.yB, Y(v)))), G.yT];
        out.push(el('rect', { x: x0, y: G.yT, width: x1 - x0, height: G.h, class: 'frame', rx: 2 }));
        if (o.band > 0) out.push(grp({ opacity: o.band }, LV.map((_, i) => (ys[i] - ys[i + 1] < 0.2 ? '' : el('rect', { x: x0, y: ys[i + 1], width: x1 - x0, height: ys[i] - ys[i + 1], class: 'lv' + i })))));
        out.push(line(x0, G.yB, x1, G.yB, 'base'));
        const pts = x.map((v, i) => [X(i + 1), Y(v)]), id = mount.id + '-c'; out.push(`<clipPath id="${id}">${el('rect', { x: x0, y: G.yT - 1, width: x1 - x0, height: G.h + 2 })}</clipPath>`);
        if (o.ghost > 0) out.push(el('path', { d: poly(pts), class: 'ghost', opacity: o.ghost, 'clip-path': `url(#${id})` }));
        (o.v || []).forEach(q => { if (x1 - x0 < q.t.length * 6.1) q.t = q.t.split(': ').pop(); if (q.op > 0.01) out.push(grp({ opacity: q.op }, line(X(q.k) - 1.5, G.yT - 5, X(q.k) - 1.5, G.yB, 'when'), text(clamp(X(q.k) - 1.5, x0 + q.t.length * 3.05, x1 - q.t.length * 3.05), G.yT - 9, q.t, 'ax ax-mid on'))); });
        if (o.line > 0) { const n = o.line * (W - 1), a = Math.floor(n), p = pts.slice(0, a + 1); if (n - a > 1e-6) p.push([mix(pts[a][0], pts[a + 1][0], n - a), mix(pts[a][1], pts[a + 1][1], n - a)]); const d = poly(p); out.push(el('path', { d, class: 'under' }), el('path', { d, class: 'now' }));
          if (o.line < 1) out.push(el('circle', { cx: p[p.length - 1][0], cy: p[p.length - 1][1], r: 3.6, class: 'nowdot' })); }
        if (o.peak > 0) { const m = C.peak(cfg.nam), px = X(m.k), py = Y(m.v); out.push(grp({ opacity: o.peak }, el('circle', { cx: px, cy: py, r: 3.6, class: 'nowdot' }), text(px, py - 9, f0(m.v), 'lab halo hd ax-mid'))); }
        if (o.band > 0) { const nm = G.names ? LV.map((s, i) => (ys[i] - ys[i + 1] < 9 ? '' : text(x1 + 7, (ys[i] + ys[i + 1]) / 2, s, 'lab nm' + i, { dy: '.34em' }))) : spots(pts, { x0, x1, v: o.v && o.v[0].op > 0 ? X(o.v[0].k) - 1.5 : null, no: [X(C.peak(cfg.nam).k) - 13, X(C.peak(cfg.nam).k) + 13, Y(TOPV) - 21, Y(TOPV) - 5] }, ys, 10.5).map(p => (p ? text(p.x, p.y, LV[p.i], `lab sm in${p.i}` + (p.right ? ' ax-end' : ''), { dy: '.34em' }) : '')); out.push(grp({ opacity: o.band }, nm)); }
        out.push(text(x0, G.yB + 16, 'tuần 17', 'ax'), text(x1, G.yB + 16, 'tuần 16', 'ax ax-end'));
        return out;
      },
      cap(zone, s, op, sub) { if (op <= 0.01) return ''; const x = zone === 'P' ? (G.small ? 0 : G.P.x0) : zone === 'D' ? (G.small ? 0 : G.D.h0 + 4) : zone === 'R' ? (G.small ? 0 : G.R.x0) : G.C.x0, y = zone === 'P' ? 14 : G.small ? G.yT - 32 : 14; return grp({ opacity: op }, text(x, y, s, 'cap'), sub ? text(x, y + 16, sub, 'ax') : ''); }
    };

    const TOPV = C.peak(cfg.nam).v;
    function draw() { if (!G) return; const c = chapterOf(pos); svg.node().innerHTML = cfg.draw({ c, pos, end: pos >= END - 1e-6, t: n => pos - CH[n].s, seg, keys, mix, clamp }, F).flat(4).join(''); sidebar(c); }

    /* ---- chạy, dừng, nhảy bước ---- */
    function frame(now) {
      raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; let more = false;
      if (play && play.back) { const u = clamp((now - play.t0) / 320, 0, 1); if (u >= 0.45) pos = play.at; svg.style('opacity', u < 0.45 ? 1 - u / 0.45 : (u - 0.45) / 0.55); if (u >= 1) { play.back = false; svg.style('opacity', null); } more = true; }
      else if (play) { pos = Math.min(play.to, pos + dt); if (pos >= play.to) play = null; else more = true; }
      draw(); if (more) kick(); else last = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    // cuộn nhẹ để thấy trọn hình trước khi chạy
    function reveal() { const r = mount.getBoundingClientRect(); if (r.height + 20 <= innerHeight && (r.top < 0 || r.bottom > innerHeight)) mount.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
    function playFrom(a, b) {
      reveal(); const at = CH[a].s, to = CH[b].e - (b < CH.length - 1 ? 1e-4 : 0);
      if (reduce) { play = null; pos = to; draw(); return; }
      play = { at, to, back: Math.abs(pos - at) > 0.05, t0: performance.now() }; last = 0; kick();
    }
    function press() { if (play) { play = null; svg.style('opacity', null); draw(); } else if (pos < END - 1e-6) { reveal(); if (reduce) { pos = END; draw(); return; } play = { to: END }; last = 0; kick(); } else playFrom(0, CH.length - 1); }
    if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(en => { if (play && !en[en.length - 1].isIntersecting) { play = null; svg.style('opacity', null); draw(); } }).observe(mount);
    sized(stage, build);
    const api = { at: p => { play = null; pos = clamp(p, 0, END); draw(); }, CH, END }; mount.__fig = api; return api;
  }

  return { num, f0, f1, clamp, mix, seg, keys, inOut, flat, reduce, mq, add, icon, el, grp, line, text, poly, sized, crosses, spots, flow };
})(INTC);
if (typeof module !== 'undefined') module.exports = INTFLOW;
