/* cdc-keep.js vẽ hình về những năm có số ca cao hoặc thấp bất thường trong cdc-pr.qmd, lấy tuần 40 làm ví dụ.
   Hàng đầu là số ca của từng năm và phân phối nhị thức âm khớp với các số ca đó. Hai hàng dưới là số ca
   trung bình và ngưỡng khi thêm dần từng năm. Nét liền là khi giữ tất cả các năm, nét đứt là khi bỏ năm cao
   và năm thấp. Trạng thái của hình là y, năm cuối cùng có số liệu. Khi đang chạy, y có phần lẻ. */
(function () {
  'use strict';
  const K = CDCKIT, { add, f0, clamp, mix, ease } = K, { Y0 } = CDC, WK = 40, YS = 1990, YE = 2023, RULE = 2.5;
  const card = K.card('#viz-cdc-keep', 'Năm cao và năm thấp có bù trừ cho nhau không?'); if (!card) return;

  /* ---- số ca tuần 40, phân loại theo trung vị, rồi khớp lại với từng số năm ---- */
  const V = d3.range(Y0, YE + 1).map(q => CDC.cases(q, WK)), med = d3.median(V);
  const kind = V.map(v => (v > RULE * med ? 'hi' : v < med / RULE ? 'lo' : 'mid'));
  // trung bình, theta có log-likelihood lớn nhất và phân vị 75%, như glm.nb và qnbinom của R
  function fit(ys) {
    const mu = d3.mean(ys), g = (Math.sqrt(5) - 1) / 2, f = l => CDC.loglik(ys, mu, Math.exp(l)); let a = -4, b = 10;
    for (let j = 0; j < 60; j++) { const c = b - g * (b - a), d = a + g * (b - a); if (f(c) > f(d)) b = d; else a = c; }
    const th = Math.exp((a + b) / 2); return { n: ys.length, mu, lt: Math.log(th), th, q: CDC.nb(mu, th, 1200).quantile(0.75) };
  }
  const SETS = [q => fit(V.slice(0, q - Y0 + 1)), q => fit(V.slice(0, q - Y0 + 1).filter((_, j) => kind[j] === 'mid'))].map(f => new Map(d3.range(YS, YE + 1).map(q => [q, f(q)])));
  const at = (s, y) => { const a = Math.floor(y), A = SETS[s].get(a), B = SETS[s].get(Math.min(YE, a + 1)), u = y - a; return { mu: mix(A.mu, B.mu, u), th: Math.exp(mix(A.lt, B.lt, u)), q: mix(A.q, B.q, u) }; };
  const topOf = n => { const m = d3.max(V.slice(0, n)); return m > 290 ? 400 : m > 230 ? 300 : 240; };

  /* ---- nút, thanh trượt, chú giải ---- */
  let y = 2000, hov = null, G = null, S = null;             // mở trang: số liệu đến năm 2000, như mô hình của năm 2001
  const row = add(card.root, 'div', 'ctl'), btn = add(row, 'button', 'go'), sl = K.slider(row, { label: 'đến năm', min: YS, max: YE, prev: 'bớt một năm', next: 'thêm một năm', aria: 'năm cuối cùng có số liệu', on: v => { play.stop(); y = v; hov = null; draw(); } });
  let p = YS; const play = K.player(btn, 'Chạy', { start: () => { p = YS; hov = null; }, finish: () => { y = YE; draw(); },
    step: dt => { p = Math.min(YE, p + dt * 2.3); const a = Math.floor(p); y = a + ease(clamp((p - a) / 0.7, 0, 1)); draw(); return p < YE; } });
  K.legend(card.root, [['hi', 'năm cao'], ['lo', 'năm thấp'], ['mid', 'các năm còn lại'], ['sol', 'giữ tất cả các năm'], ['das', 'bỏ năm cao và năm thấp']]);
  const box = add(card.root, 'div', 'stage');
  add(card.root, 'p', 'hint').text(`Trong hình này, năm cao là năm có số ca tuần 40 trên ${Math.floor(RULE * med)} ca (gấp ${K.f1(RULE)} lần trung vị), năm thấp là năm có dưới ${f0(med / RULE)} ca (trung vị chia ${K.f1(RULE)}).`);

  function build(w) {
    const small = w < 760, L = 34, RW = small ? 84 : 290, ax = w - RW, top = 28, h1 = small ? 150 : 176, h2 = small ? 66 : 84, T2 = top + h1 + 56, T3 = T2 + h2 + 42, H = T3 + h2 + 24;
    G = { w, small, L, ax, top, h1, h2, T2, T3, reach: small ? 54 : 150, PW: ax - L };
    const svg = K.svgIn(box, w, H); S = { svg }; svg.append('defs').append('clipPath').attr('id', 'cdc-kp-clip').append('rect').attr('x', L).attr('y', 0).attr('width', ax - L).attr('height', H);
    S.cap = add(svg, 'text', 'cap').attr('x', 0).attr('y', 12); if (!small) add(svg, 'text', 'cap').attr('x', ax).attr('y', 12).text('Phân phối đã khớp');
    S.g1 = add(svg, 'g');
    const rows = [[T2, 'm', 'Số ca trung bình', 'mu'], [T3, 'q', 'Ngưỡng', 'q']].map(([t, c, name, key]) => {
      const g = add(svg, 'g'), Y = v => t + h2 - v * h2 / 140; K.grid(g, L, ax, Y, [0, 50, 100]);
      const R = { Y, c, key, name, cap: add(g, 'text', 'cap').attr('x', 0).attr('y', t - 12), gap: add(g, 'path', 'gap ' + c), l1: add(g, 'path', `tr dash ${c}`), l0: add(g, 'path', `tr ${c}`), dot: [0, 1].map(() => add(g, 'circle', 'pt ' + c).attr('r', small ? 3 : 3.6)) };
      R.lab = [0, 1].map(s => { const yy = t + h2 / 2 + (s ? 12 : -9), x = ax + (small ? 8 : 16); add(g, 'line', `tr ${c}${s ? ' dash' : ''}`).attr('x1', x).attr('x2', x + (small ? 15 : 24)).attr('y1', yy).attr('y2', yy); return add(g, 'text', `lab ${c === 'q' ? 'q75' : 'tl'}`).attr('x', x + (small ? 20 : 32)).attr('y', yy).attr('dy', '.34em'); });
      return R;
    });
    S.rows = rows; S.ticks = add(svg, 'g');
    S.bars = {}; const gb = add(svg, 'g').attr('clip-path', 'url(#cdc-kp-clip)'); ['mid', 'lo', 'hi'].forEach(k => { S.bars[k] = add(gb, 'path', k); }); S.mark = { hi: add(gb, 'path', 'hi'), lo: add(gb, 'path', 'lo') };
    S.m = [1, 0].map(s => add(svg, 'line', `mu${s ? ' dash' : ''}`)).reverse();
    // phân phối: tô nền khi giữ tất cả các năm, chỉ vẽ nét đứt khi bỏ năm cao và năm thấp
    S.fill = add(svg, 'path', 'fillA'); S.c1 = add(svg, 'path', 'curve dash'); S.c0 = add(svg, 'path', 'curve'); S.axis = add(svg, 'line', 'axis').attr('x1', ax).attr('x2', ax).attr('y1', top + h1).attr('y2', top);
    S.q = [0, 1].map(s => add(svg, 'line', `est${s ? ' dash' : ''}`).attr('x1', ax).attr('x2', ax + G.reach + (small ? 4 : 10))); S.qL = [0, 1].map(() => add(svg, 'text', 'lab halo q75'));
    // rê chuột trên hai hàng dưới để đọc giá trị của từng năm
    const hit = add(svg, 'rect', 'hit').attr('x', L).attr('y', T2 - 8).attr('width', ax - L).attr('height', T3 + h2 - T2 + 16);
    const pick = ev => { if (play.on) return; const b = svg.node().getBoundingClientRect(), q = clamp(Math.round(Y0 - 0.6 + ((ev.clientX - b.left) / b.width * w - L) / G.PW * (y + 1.2 - Y0)), YS, Math.floor(y)); if (q !== hov) { hov = q; draw(); } };
    hit.on('pointerdown', pick).on('pointermove', ev => { if (ev.pointerType === 'mouse') pick(ev); }).on('pointerleave', ev => { if (ev.pointerType === 'mouse' && hov != null) { hov = null; draw(); } });
    draw();
  }

  function draw() {
    if (!G) return; const { small, L, ax, top, h1, T3, h2, PW, reach } = G, a = Math.floor(y + 1e-9), u = y - a, n = a - Y0 + 1, step = PW / (y + 1.2 - Y0), X = q => L + (q - Y0 + 0.6) * step, bw = Math.min(small ? 12 : 24, step * 0.66);
    const TOP = mix(topOf(n), topOf(Math.min(n + 1, V.length)), u), Y = v => top + h1 - Math.min(v, TOP) * h1 / TOP, now = [at(0, y), at(1, y)], r = hov == null ? y : hov, ra = Math.round(r);
    S.cap.html(`Số ca tuần 40<tspan class="no">${small ? `, ${Y0} đến ${a}` : ` của từng năm, từ năm ${Y0} đến năm ${a}`}</tspan>`);
    S.g1.html(''); K.grid(S.g1, L, ax + reach, Y, d3.range(0, TOP + 0.5, 100));
    // các cột; cột của năm đang được thêm vào cao dần lên
    const B = { hi: [], lo: [], mid: [] }, m = small ? 3.4 : 4.6; V.forEach((v, j) => { if (j < n) B[kind[j]].push({ x: X(Y0 + j), v, o: v }); else if (j === n && u > 0) B[kind[j]].push({ x: X(Y0 + j), v: v * u, o: v }); });
    Object.keys(B).forEach(k => S.bars[k].attr('d', K.bars(B[k], bw, Y)));
    S.mark.hi.attr('d', B.hi.map(o => `M${o.x.toFixed(1)},${(Y(o.v) - 6 - m * 1.5).toFixed(1)}l${m},${m * 1.5}h${-2 * m}Z`).join('')); S.mark.lo.attr('d', B.lo.map(o => `M${o.x.toFixed(1)},${(Y(o.v) - 5).toFixed(1)}l${m},${-m * 1.5}h${-2 * m}Z`).join(''));
    S.m.forEach((l, s) => l.attr('x1', L).attr('x2', ax).attr('y1', Y(now[s].mu)).attr('y2', Y(now[s].mu)));
    // hai phân phối dùng chung một tỷ lệ, nên phân phối nào phân tán rộng hơn thì thấp hơn
    const C = now.map(z => { const D = CDC.nb(z.mu, z.th, 1200), win = Math.max(3, 0.3 * D.sd); return d3.range(0, TOP + 1, TOP / 110).map(v => [v, D.dens(v, win)]); }), pk = d3.max(C.flat(), c => c[1]), P = C.map((c, s) => c.filter(z => !s || z[1] > pk * 0.004).map(([v, d]) => `${(ax + d / pk * reach * 0.94).toFixed(1)},${Y(v).toFixed(1)}`).join('L'));
    S.c0.attr('d', 'M' + P[0]); S.c1.attr('d', 'M' + P[1]); S.fill.attr('d', `M${ax},${Y(0)}L${P[0]}L${ax},${Y(TOP)}Z`);
    const hi = now[0].q >= now[1].q ? 0 : 1; now.forEach((z, s) => { const yy = Y(z.q), x = ax + reach + (small ? 4 : 10), up = s === hi; S.q[s].attr('y1', yy).attr('y2', yy); S.qL[s].attr('x', x + (small ? 3 : 7)).attr('y', (up ? Math.min(yy, Y(now[1 - s].q) - 15) : yy) + (small ? 4 : 4.5)).text(f0(z.q) + (small ? '' : ' ca')); });
    // hai hàng dưới: giá trị tính đến từng năm
    const qs = d3.range(YS, a + 1).concat(u > 0 ? [y] : []);
    S.rows.forEach(R => {
      const pt = s => qs.map(q => [X(q), R.Y(q === y ? now[s][R.key] : SETS[s].get(q)[R.key])]), p0 = pt(0), p1 = pt(1), z = [at(0, r), at(1, r)];
      R.l0.attr('d', K.line(p0)); R.l1.attr('d', K.line(p1)); R.gap.attr('d', K.line(p0) + 'L' + p1.slice().reverse().map(q => q.map(v => v.toFixed(2)).join(',')).join('L') + 'Z');
      R.dot.forEach((d, s) => d.attr('cx', X(r)).attr('cy', R.Y(z[s][R.key]))); R.lab.forEach((t, s) => t.text(`${small ? '' : s ? 'bỏ năm cao và năm thấp: ' : 'giữ tất cả các năm: '}${f0(z[s][R.key])} ca`));
      R.cap.html(`${R.name}<tspan class="no">${R.key === 'q' && !small ? ' (phân vị 75%)' : ''}, tính đến năm ${ra}</tspan>`);
    });
    const by = step * 5 >= 34 ? 5 : step * 10 >= 34 ? 10 : 20; S.ticks.html(''); d3.range(1990, a + 1, by).forEach(q => [top + h1 + 16, T3 + h2 + 16].forEach(yy => add(S.ticks, 'text', 'ax ax-mid').attr('x', X(q)).attr('y', yy).text(q)));
    const Yr = Math.round(y), A = SETS[0].get(Yr), M = SETS[1].get(Yr); card.status(`Đến năm ${Yr}: trung bình chênh ${f0(Math.abs(A.mu - M.mu))} ca, ngưỡng chênh ${f0(Math.abs(A.q - M.q))} ca`, false);
    sl.set(Yr, String(Yr), `số liệu đến năm ${Yr}`);
    S.svg.attr('aria-label', `Tính đến năm ${Yr}, số ca trung bình của tuần 40 là ${f0(A.mu)} ca nếu giữ tất cả các năm và ${f0(M.mu)} ca nếu bỏ năm cao và năm thấp. Ngưỡng lần lượt là ${f0(A.q)} ca và ${f0(M.q)} ca.`);
  }
  K.sized(box, build);
  card.root.node().cdc = { set: (v, h) => { play.stop(); y = v; hov = h == null ? null : h; draw(); }, SETS, kind, V, med, get y() { return y; } };      // dùng khi kiểm tra
})();
