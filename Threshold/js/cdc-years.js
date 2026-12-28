/* cdc-years.js vẽ hình về số năm số liệu trong cdc-pr.qmd.
   Bên trái là một lần mô phỏng: số ca của n năm được tạo ngẫu nhiên từ phân phối thật, rồi ngưỡng được
   tính lại từ n giá trị đó. Bên phải là khoảng chứa 90% số ngưỡng tính được với mỗi n, lấy từ đoạn R
   mô phỏng (CDCPLUS). Hai bên dùng chung trục số ca, nên đường ngưỡng ở bên trái nối thẳng sang bên phải.
   Trạng thái của hình là (n, k): số năm và thứ tự của lần mô phỏng đang vẽ. */
(function () {
  'use strict';
  const K = CDCKIT, P = typeof CDCPLUS !== 'undefined' ? CDCPLUS : null, { add, f0, clamp, mix, ease } = K;
  const card = P && K.card('#viz-cdc-years', 'Ngưỡng tính từ n năm số liệu lệch bao nhiêu so với ngưỡng thật?'); if (!card) return;
  const N0 = P.nam[0], N1 = P.nam[P.nam.length - 1], RUNS = 60, TOP = 300, truth = CDC.nb(P.mu, P.theta, 1200);
  let n = 15, k = RUNS;                               // mở trang: 15 năm như mô hình của năm 2001, đã mô phỏng đủ 60 lần

  /* ---- số ngẫu nhiên: cùng n và k thì luôn ra cùng một mẫu, nên hình vẽ lại vẫn như cũ ---- */
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cache = new Map();
  function run(n, k) {                                // k từ 1 đến RUNS
    const key = n + ':' + k; if (cache.has(key)) return cache.get(key);
    const u = rng(n * 7919 + k * 104729), ys = d3.range(n).map(() => truth.quantile(u())), mu = Math.max(0.5, d3.mean(ys)), th = CDC.thetaML(ys, mu), D = CDC.nb(mu, th, 1200);
    const o = { ys, mu, th, D, q: D.quantile(0.75), jit: u() - 0.5 }; cache.set(key, o); return o;
  }

  /* ---- nút và thanh trượt ---- */
  const row = add(card.root, 'div', 'ctl'), btn = add(row, 'button', 'go'), sl = K.slider(row, { label: 'số năm', min: N0, max: N1, prev: 'bớt một năm', next: 'thêm một năm', aria: 'số năm số liệu', on: v => { play.stop(); n = v; k = RUNS; draw(); } });
  const dur = j => (j <= 4 ? 0.85 : j <= 10 ? 0.4 : 0.1);
  const play = K.player(btn, 'Mô phỏng', {
    start: () => { k = 0.001; }, finish: () => { k = RUNS; draw(); },
    step: dt => { k = Math.min(RUNS, k + dt / dur(Math.ceil(k))); draw(); return k < RUNS; } });
  // màn hình hẹp không đủ chỗ ghi chữ cạnh các đường trong hình, nên dùng chú giải
  const lg = K.legend(card.root, [['mean', 'số ca trung bình'], ['tru', 'phân phối thật'], ['cur', 'phân phối ước lượng được'], ['tht', 'ngưỡng thật'], ['thr', 'ngưỡng tính được']]);
  const box = add(card.root, 'div', 'stage');

  let G = null, S = null;
  function build(w) {
    const small = w < 700, h = small ? 190 : 250, top = small ? 24 : 28, L = 34, LW = small ? w - 4 : Math.round(w * 0.47), gap = 126;
    const RX = small ? L : LW + gap, RT = small ? top + h + 52 : top, RW = small ? w - L - 4 : w - RX - 96, H = RT + h + 38;
    const y = v => top + h - Math.min(v, TOP) * h / TOP, yr = v => RT + h - Math.min(v, TOP) * h / TOP, xn = v => RX + 10 + (v - N0) / (N1 - N0) * (RW - 20);
    const ax = LW - (small ? 84 : 108);                // trục của phân phối ở bên trái
    G = { w, small, h, top, L, LW, RX, RT, RW, y, yr, xn, ax, H, gap, dw: small ? 78 : 104 };
    lg.style('display', small ? null : 'none');
    const svg = K.svgIn(box, w, H); S = { svg };
    const def = svg.append('defs'); def.append('clipPath').attr('id', 'cdc-yr-clip').append('rect').attr('x', L).attr('y', top).attr('width', ax - L).attr('height', h);
    S.capL = add(svg, 'text', 'cap').attr('x', 0).attr('y', 12); S.capR = add(svg, 'text', 'cap').attr('x', small ? 0 : RX).attr('y', RT - top + 12).html(`1.000 lần mô phỏng<tspan class="no">${small ? '' : ' cho mỗi số năm'}</tspan>`);
    K.grid(add(svg, 'g'), L, LW, y, [0, 100, 200, 300]); K.grid(add(svg, 'g', small ? '' : 'noax'), RX, RX + RW, yr, [0, 100, 200, 300]);
    // bên phải: khoảng 90%, trung vị
    const pts = f => P.nam.map((v, j) => `${xn(v).toFixed(1)},${yr(P[f][j]).toFixed(1)}`);
    add(svg, 'path', 'band').attr('d', 'M' + pts('cao').join('L') + 'L' + pts('thap').reverse().join('L') + 'Z');
    S.col = add(svg, 'rect', 'col').attr('y', RT).attr('height', h).attr('width', small ? 15 : 24).attr('rx', 4);
    S.tick = [3, 10, 15, 20, 30, 40].map(v => ({ v, t: add(svg, 'text', 'ax ax-mid').attr('x', xn(v)).attr('y', RT + h + 16).text(v) })); S.now = add(svg, 'text', 'ax ax-mid on halo').attr('y', RT + h + 16);
    add(svg, 'text', 'ax ax-mid').attr('x', RX + RW / 2).attr('y', RT + h + 33).text('số năm số liệu');
    // bên trái: phân phối thật, các cột, phân phối tính được
    const win = 0.3 * truth.sd, pk = d3.max(d3.range(0, 160, 2), v => truth.dens(v, win)); G.dens = (D, sd) => { const wn = Math.max(3, 0.3 * sd), out = []; for (let v = 0; v <= TOP; v += 2.5) { let q = D.dens(v, wn) / pk * G.dw * 0.62; const cap = G.dw * 0.78; if (q > cap) q = cap + (G.dw - cap) * (1 - Math.exp((cap - q) / (G.dw - cap))); out.push([v, q]); } return out; };
    const T = G.dens(truth, truth.sd); add(svg, 'path', 'true').attr('d', `M${ax},${y(0)}L` + T.map(o => `${(ax + o[1]).toFixed(1)},${y(o[0]).toFixed(1)}`).join('L') + `L${ax},${y(TOP)}Z`);
    S.bars = add(add(svg, 'g').attr('clip-path', 'url(#cdc-yr-clip)'), 'path', 'head'); S.mu = add(svg, 'line', 'mu'); S.curve = add(svg, 'path', 'curve'); add(svg, 'line', 'axis').attr('x1', ax).attr('x2', ax).attr('y1', y(0)).attr('y2', y(TOP));
    // ngưỡng thật và ngưỡng tính được, đi qua cả hai bên
    [[ax, small ? LW : RX + RW, y], small ? [RX, RX + RW, yr] : null].filter(Boolean).forEach(([a, b, f]) => add(svg, 'line', 'truth').attr('x1', a).attr('x2', b).attr('y1', f(P.that)).attr('y2', f(P.that)));
    S.dots = d3.range(RUNS).map(() => add(svg, 'circle', 'dot').attr('r', small ? 2 : 2.4)); S.link = add(svg, 'line', 'est'); S.pt = add(svg, 'circle', 'pt').attr('fill', 'var(--p75)').attr('r', 4.6);
    S.trueL = add(svg, 'text', 'lab halo hd').attr('dy', '.34em').attr('x', small ? RX + RW - 2 : RX + RW + 8).attr('text-anchor', small ? 'end' : 'start').attr('y', yr(P.that) - (small ? 9 : 0)).text(small ? `ngưỡng thật: ${P.that} ca` : 'ngưỡng thật'); if (!small) add(svg, 'text', 'ax').attr('x', RX + RW + 8).attr('y', yr(P.that) + 18).text(`${P.that} ca`);
    const jb = P.nam.indexOf(small ? 6 : 7); add(svg, 'text', 'lab halo q75').attr('x', xn(P.nam[jb]) + 6).attr('y', yr(P.cao[jb]) - 8).text('khoảng chứa 90% số ngưỡng');
    S.estL = add(svg, 'text', 'lab halo q75'); S.estV = add(svg, 'text', 'lab halo q75').attr('text-anchor', 'middle');
    if (!small) ['nền xám: phân phối thật', 'nét đậm: phân phối ước lượng được'].forEach((t, j) => add(svg, 'text', 'ax halo').attr('x', ax + 12).attr('y', top + 11 + j * 16).text(t));
    if (!small) add(svg, 'text', 'ax halo ax-end').attr('x', ax - 10).attr('y', top + 11).text('đường ngang: số ca trung bình'); S.muL = add(svg, 'text', 'lab halo tl').attr('x', L + 4);
    const hit = add(svg, 'rect', 'hit').attr('x', RX).attr('y', RT).attr('width', RW).attr('height', h + 20), pick = ev => { const b = svg.node().getBoundingClientRect(), v = clamp(Math.round(N0 + ((ev.clientX - b.left) / b.width * w - RX - 10) / (RW - 20) * (N1 - N0)), N0, N1); if (v !== n || play.on) { play.stop(); n = v; k = RUNS; draw(); } };
    hit.on('pointerdown', pick).on('pointermove', ev => { if (ev.pointerType === 'mouse' && ev.buttons) pick(ev); });
    draw();
  }

  function draw() {
    if (!G) return;
    const { small, L, y, yr, xn, ax, LW } = G, kk = clamp(Math.ceil(k), 1, RUNS), u = ease(clamp((k - (kk - 1)) / 0.4, 0, 1)), a = run(n, Math.max(1, kk - 1)), b = run(n, kk), first = kk === 1, z = (p, q) => (first ? q * u : mix(p, q, u));
    const q = first ? b.q : mix(a.q, b.q, u), mu = first ? b.mu : mix(a.mu, b.mu, u), step = Math.min(small ? 22 : 27, (ax - L - 14) / n), bw = Math.min(small ? 12 : 16, step * 0.68), x0 = ax - 10 - step * n;
    S.capL.html(`Một lần mô phỏng<tspan class="no">: số ca của ${n} năm</tspan>`);
    S.bars.attr('d', K.bars(b.ys.map((v, j) => ({ x: x0 + (j + 0.5) * step, v: z(a.ys[j], v) })), bw, v => G.top + G.h - v * G.h / TOP));
    S.mu.attr('x1', L).attr('x2', ax).attr('y1', y(mu)).attr('y2', y(mu));
    const cv = u < 0.5 && !first ? a : b, D = G.dens(cv.D, cv.D.sd); S.curve.attr('d', 'M' + D.map(o => `${(ax + o[1]).toFixed(1)},${y(o[0]).toFixed(1)}`).join('L'));
    const xx = xn(n), qy = y(q); S.link.attr('x1', ax).attr('x2', small ? LW : xx).attr('y1', qy).attr('y2', qy); S.pt.attr('cx', xx).attr('cy', yr(q));
    S.dots.forEach((d, j) => { const on = j < kk - 1 || k >= RUNS; d.attr('display', on ? null : 'none'); if (on) { const r = run(n, j + 1); d.attr('cx', xx + r.jit * (small ? 11 : 19)).attr('cy', yr(r.q)); } });
    S.col.attr('x', xx - S.col.attr('width') / 2); S.now.attr('x', xx).text(n); S.tick.forEach(o => o.t.attr('display', Math.abs(xn(o.v) - xx) < 20 ? 'none' : null));
    // nhãn của ngưỡng tính được nằm trên đường nếu cao hơn ngưỡng thật, nằm dưới nếu thấp hơn
    const up = b.q >= P.that, mid = LW + G.gap / 2;
    if (small) { S.estL.attr('x', LW - 2).attr('text-anchor', 'end').attr('y', up ? qy - 7 : qy + 15).text(`${f0(b.q)} ca`); S.estV.text(''); }
    else { S.estL.attr('x', mid).attr('text-anchor', 'middle').attr('y', up ? qy - 24 : qy + 17).text('ngưỡng tính được'); S.estV.attr('x', mid).attr('y', up ? qy - 8 : qy + 33).text(`${f0(b.q)} ca`); }
    S.muL.attr('y', y(mu) - 6).html(`<tspan class="it">μ</tspan> = ${K.f1(b.mu)}`).attr('opacity', x0 - L > 74 ? 1 : 0);
    const i = P.nam.indexOf(n); card.status(`${n} năm: 90% số ngưỡng nằm trong khoảng ${f0(P.thap[i])} đến ${f0(P.cao[i])} ca`, false);
    sl.set(n, f0(n), `${n} năm`);
    S.svg.attr('aria-label', `Ngưỡng thật là ${P.that} ca. Với ${n} năm số liệu, 90% số ngưỡng tính được nằm trong khoảng từ ${f0(P.thap[i])} đến ${f0(P.cao[i])} ca. Với ${N1} năm, khoảng này là từ ${f0(P.thap[P.thap.length - 1])} đến ${f0(P.cao[P.cao.length - 1])} ca.`);
  }
  K.sized(box, build);
  card.root.node().cdc = { set: (a, b) => { play.stop(); n = a; k = b == null ? RUNS : b; draw(); }, run, get state() { return { n, k }; } };      // dùng khi kiểm tra
})();
