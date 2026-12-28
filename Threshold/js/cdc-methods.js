/* cdc-methods.js vẽ hai hình so sánh phương pháp của Thayer với RKI 3 (#viz-cdc-rki) và Bayes (#viz-cdc-bayes)
   trong cdc-pr.qmd. Mỗi hàng là một phương pháp, đọc từ trái sang phải: những tuần được dùng làm tuần tham chiếu,
   phân phối và ngưỡng của tuần đang xét, rồi đến ngưỡng của các tuần khác.
   Trạng thái của mỗi hình là tuần đang xét t. Khi t thay đổi, view đi dần tới giá trị mới trong goal(t).
   Ngưỡng của RKI 3 và Bayes do gói surveillance tính trong đoạn R của trang (CDCPLUS), trình duyệt không tính lại. */
(function () {
  'use strict';
  const K = CDCKIT, P = typeof CDCPLUS !== 'undefined' ? CDCPLUS : null; if (!P) return;
  const { W, Y0, YA } = CDC, { add, f0, f1, clamp, mix, runs2, bars, line, weekOf, casesAt } = K;
  const T0 = (YA - Y0) * W, NT = P.rki3.length, YL = Y0 + Math.floor((T0 + NT - 1) / W);          // tuần đầu tiên có ngưỡng, số tuần, năm cuối
  const yearOf = t => Y0 + Math.floor(t / W), tOf = (y, w) => (y - Y0) * W + w - 1, vals = ts => ts.map(casesAt);

  /* ---- ba phương pháp: tuần tham chiếu, cách tính ngưỡng của tuần t, đường ngưỡng và quy tắc cảnh báo ---- */
  const THAYER = {
    name: 'Thayer', sub: ['đúng tuần đó', 'của mọi năm trước'],
    refs: t => d3.range(t - W, -1, -W).reverse().filter(s => s >= 0),
    est: t => { const i = t - T0, mu = CDC.D.mu[i], th = CDC.D.theta[i]; return { mu, size: th, q: CDC.D.q75[i], how: 'phân vị 75%' }; },
    line: d3.range(NT).map(i => CDC.D.s75[i]), rule: over => runs2(over) };
  const RKI = {
    name: 'RKI 3', sub: ['9 tuần của mỗi năm', 'trong 2 năm trước'],
    refs: t => [2, 1].flatMap(b => d3.range(-4, 5).map(d => t - b * W + d)),
    est: t => { const v = vals(RKI.refs(t)), mu = d3.mean(v), sd = d3.deviation(v), q = P.rki3[t - T0]; return { mu, sd: mu > 20 ? sd : null, q, how: mu > 20 ? `${f1(mu)} + 2 × ${f1(sd)}` : 'tra bảng Poisson' }; },
    line: P.rki3, rule: over => over };
  const BAYES = {
    name: 'Bayes', sub: ['6 tuần', 'ngay trước đó'],
    refs: t => d3.range(t - 6, t),
    // phân phối dự báo: nhị thức âm có trung bình (S + 1/2)/n và size = S + 1/2, với S là tổng số ca của n tuần
    est: t => { const v = vals(BAYES.refs(t)), a = d3.sum(v) + 0.5, mu = a / v.length; return { mu, size: a, q: P.bayes[t - T0], how: 'phân vị 95%' }; },
    line: P.bayes, rule: over => over };
  [THAYER, RKI, BAYES].forEach(m => { m.on = m.rule(m.line.map((q, i) => q != null && casesAt(T0 + i) > q)); m.count = y => d3.sum(d3.range(W), w => (m.on[tOf(y, w + 1) - T0] ? 1 : 0)); });

  // lịch: mỗi hàng là một năm, mỗi cột là một tuần, ô càng đậm thì tuần đó càng nhiều ca
  const SHADE = [[10, '#f2f6fb'], [25, '#e3ebf5'], [50, '#cfdbea'], [100, '#b2c3d9'], [200, '#8ea6c4'], [1e9, '#6584aa']];

  function compare(o) {
    const card = K.card(o.sel, o.title); if (!card) return;
    const HOME = tOf(2001, 40), rows = [THAYER, o.other], yrs = d3.range(o.from, o.to + 1), A0 = tOf(o.from, 1), A1 = Math.min(T0 + NT, tOf(o.to, W) + 1);
    let t = HOME, GO = null, view = null, raf = 0, last = 0, G = null, S = null;
    const row = add(card.root, 'div', 'ctl'), btn = add(row, 'button', 'go'), sl = K.slider(row, { label: 'tuần', min: A0, max: A1 - 1, prev: 'tuần trước', next: 'tuần sau', aria: 'tuần đang xét', on: v => { play.stop(); aim(v); } });
    // chạy lần lượt qua các tuần trong o.path, dừng một giây ở tuần cuối rồi trở về tuần ban đầu
    const path = o.path.filter(s => s >= A0 && s < A1); let n = 0;
    const play = K.player(btn, 'Chạy', { start: () => { n = 0; aim(path[0]); }, finish: () => { aim(HOME); },
      step: dt => { n += dt * o.rate; if (n >= path.length + o.rate) { aim(HOME); return false; } const s = path[Math.min(path.length - 1, Math.floor(n))]; if (s !== t) aim(s); return true; } });
    K.legend(card.root, [['tgt', 'tuần đang xét'], ['ref', 'tuần tham chiếu'], ['ser', 'số ca mỗi tuần'], ['al', 'tuần có cảnh báo'], ['thr', 'ngưỡng']]);
    const box = add(card.root, 'div', 'stage');
    add(card.root, 'p', 'hint').text(`Trong ô lịch, tuần nào nhiều ca hơn thì có màu đậm hơn. ${K.touch ? 'Chạm' : 'Di chuột'} vào một tuần ở biểu đồ ngưỡng để xem tuần đó được so với những tuần nào. Thayer chỉ cảnh báo khi số ca vượt đường ngưỡng đã làm trơn từ hai tuần liên tiếp trở lên, còn ${o.other.name} cảnh báo ngay khi có một tuần vượt ngưỡng.`);

    function build(w) {
      const small = w < 930, L = small ? 0 : 128, h = small ? 118 : 150, top = small ? 30 : 34, cw = small ? Math.round(w * 0.46) : Math.min(290, w * 0.24), dx = L + cw + (small ? 42 : 62), dw = small ? w - dx - 4 : 176, tiny = w < 280 ? '11px' : null;
      const tx = small ? 30 : dx + dw + 62, tw = w - tx - 2, th = small ? 104 : h, long = yrs.length >= 8, gap = long ? 50 : 40, part = small ? h + gap + th + (long ? 86 : 62) : h + (long ? 68 : 48), H = top + rows.length * part - (small ? 40 : long ? 22 : 26);
      const svg = K.svgIn(box, w, H); S = { svg, r: [] }; G = { w, small, L, h, top, cw, dx, dw, tx, tw, th, part };
      if (!small) [[L, 'Tuần tham chiếu', ', mỗi hàng là một năm'], [dx - 24, 'Cách tính ngưỡng', ''], [tx - 30, 'Ngưỡng và cảnh báo', `, ${o.from} đến ${o.to}`]].forEach(([x, a, b]) => add(svg, 'text', 'cap').attr('x', x).attr('y', 12).html(`${a}<tspan class="no">${b}</tspan>`));
      const tight = small || tw < 480;                  // chỗ hẹp: số tuần của các năm xếp so le trên hai dòng
      if (!small && long) add(svg, 'text', tight ? 'ax' : 'ax ax-end').attr('x', tight ? tx - 30 : tx + tw).attr('y', tight ? 28 : 12).text('số dưới trục: số tuần có cảnh báo trong năm');
      rows.forEach((m, r) => {
        const y0 = top + r * part, g = add(svg, 'g'), R = { m, y0 };
        if (small) add(g, 'text', 'cap').attr('x', 0).attr('y', y0 - 14).style('font-size', tiny).html(`${m.name}<tspan class="no">: ${m.sub.join(' ')}</tspan>`);
        else { add(g, 'text', 'cap').attr('x', 0).attr('y', y0 + 12).text(m.name); m.sub.forEach((s, j) => add(g, 'text', 'ax').attr('x', 0).attr('y', y0 + 30 + j * 16).text(s)); }
        // lịch
        const lx = L + 34, cx = (cw - 34) / W, ny = YL - Y0 + 1, cy = h / ny, X = j => lx + j * cx, Y = y => y0 + (y - Y0) * cy; Object.assign(R, { X, Y, cx, cy });
        SHADE.forEach(([hi, fill], n) => { const lo = n ? SHADE[n - 1][0] : -1; let d = ''; for (let s = 0; s < ny * W; s++) { const v = casesAt(s); if (v != null && v >= lo && v < hi) d += `M${X(s % W).toFixed(2)},${Y(yearOf(s)).toFixed(2)}h${(cx + 0.05).toFixed(2)}v${(cy + 0.05).toFixed(2)}h${(-cx - 0.05).toFixed(2)}Z`; } add(g, 'path').attr('fill', fill).attr('d', d); });
        [1986, 1995, 2005, 2015, 2024].forEach(y => add(g, 'text', 'ax ax-end').attr('x', lx - 6).attr('y', Y(y) + cy / 2).attr('dy', '.34em').text(y)); (cx * 10 < 24 ? [1, 20, 40] : [1, 10, 20, 30, 40, 50]).forEach(v => add(g, 'text', 'ax ax-mid').attr('x', X(v - 0.5)).attr('y', y0 + h + 15).text(v));
        R.refs = add(g, 'path', 'refs'); R.frame = add(g, 'path', 'frm'); R.cell = add(g, 'rect', 'tcell').attr('width', cx + 3).attr('height', cy + 3).attr('rx', 1.5);
        // phân phối
        R.dg = add(g, 'g'); R.band = [0, 1].map(j => add(g, 'path', 'sd' + j)); R.fill = add(g, 'path', 'z0'); R.curve = add(g, 'path', 'curve'); R.axis = add(g, 'line', 'axis'); R.mu = add(g, 'line', 'mu'); R.heap = add(g, 'g');
        R.q = add(g, 'line', 'est'); R.xl = add(g, 'line', 'now'); R.qL = add(g, 'text', 'lab halo q75').attr('dy', '.34em'); R.xL = add(g, 'text', 'lab halo tgt').attr('dy', '.34em'); R.how = add(g, 'text', 'ax ax-mid').attr('y', y0 + h + 15);
        // ngưỡng qua các năm
        if (small && long) add(g, 'text', 'ax ax-end').attr('x', tx + tw).attr('y', y0 + h + gap - 10).style('font-size', tiny).text('số dưới trục: số tuần có cảnh báo trong năm');
        const ty = small ? y0 + h + gap : y0, TY = v => ty + th - v * th / o.top, n = A1 - A0, TX = s => tx + (s - A0 + 0.5) * tw / (yrs.length * W), bw = Math.max(0.8, tw / (yrs.length * W) * (n > 400 ? 1.02 : 0.72)); Object.assign(R, { TX, TY, ty, bw });
        K.grid(g, tx, tx + tw, TY, o.ticks); const all = d3.range(A0, A1).map(s => ({ x: TX(s), v: casesAt(s), on: m.on[s - T0] }));
        add(g, 'path', 'ser').attr('d', bars(all.filter(b => !b.on), bw, TY)); add(g, 'path', 'al').attr('d', bars(all.filter(b => b.on), bw, TY)); R.now = add(g, 'path', 'tgtb');
        K.two(g, 'thr').d(line(d3.range(A0, A1).map(s => [TX(s), m.line[s - T0] == null ? null : TY(m.line[s - T0])])));
        R.tri = add(g, 'path', 'tri');
        // số tuần có cảnh báo của từng năm
        yrs.forEach((y, j) => { const c = m.count(y), x = tx + (j + 0.5) * tw / yrs.length; if (!long) add(g, 'text', 'ax ax-mid').attr('x', x).attr('y', ty + th + 16).style('font-size', tiny && '10.5px').html(`${y}: <tspan class="${c ? 'q75' : ''}">${c} tuần${tight ? '' : ' có cảnh báo'}</tspan>`);
          else { add(g, 'text', 'ax ax-mid ' + (c ? 'q75' : 'zero')).attr('x', x).attr('y', ty + th + 15 + (tight && j % 2 ? 11 : 0)).style('font-size', tight ? '10px' : null).text(c || (tight ? '·' : 0)); if (y % 5 === 0) add(g, 'text', 'ax ax-mid').attr('x', x).attr('y', ty + th + (tight ? 42 : 31)).text(y); } });
        S.r.push(R);
      });
      const hit = add(svg, 'rect', 'hit').attr('x', tx).attr('y', 0).attr('width', tw).attr('height', H), pick = ev => { const b = svg.node().getBoundingClientRect(), s = clamp(Math.floor(A0 + ((ev.clientX - b.left) / b.width * w - tx) / tw * yrs.length * W), A0, A1 - 1); if (s !== t) { play.stop(); aim(s); } };
      hit.on('pointerdown', pick).on('pointermove', ev => { if (ev.pointerType === 'mouse' && !play.on) pick(ev); });
      aim(t, true);
    }

    // khung quanh các tuần tham chiếu: gộp những tuần liền nhau trong cùng một năm, rồi gộp các hàng giống nhau
    function frames(R, ts) {
      const seg = []; ts.forEach(s => { const y = yearOf(s), w = s % W, a = seg[seg.length - 1]; if (a && a.y === y && a.b === w - 1) a.b = w; else seg.push({ y, a: w, b: w }); });
      const out = []; seg.forEach(s => { const p = out.find(q => q.a === s.a && q.b === s.b && q.y1 === s.y - 1); if (p) p.y1 = s.y; else out.push({ a: s.a, b: s.b, y0: s.y, y1: s.y }); });
      return out.map(q => { const x = R.X(q.a) - 1.2, y = R.Y(q.y0) - 1.2, w = R.X(q.b + 1) - R.X(q.a) + 2.4, h = R.Y(q.y1 + 1) - R.Y(q.y0) + 2.4; return `M${x.toFixed(1)},${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`; }).join('');
    }
    // giá trị cần vẽ khi tuần đang xét là s: số ca, ngưỡng, phân phối và mức cao nhất của trục
    function goal(s) {
      const x = casesAt(s), E = rows.map(m => m.est(s)), V = rows.map(m => vals(m.refs(s)));
      return { x, E, V, top: Math.max(20, K.niceTop(1.06 * d3.max([x, ...E.map(e => e.q), ...V.map(v => d3.quantile(v.slice().sort((a, b) => a - b), 0.96))]))) };
    }
    const snap = g => ({ top: g.top, x: g.x, E: g.E.map(e => ({ mu: e.mu, q: e.q, size: e.size, sd: e.sd || 0 })) });
    function aim(s, jump) {
      t = s; GO = goal(t);
      if (jump || K.reduce || !view) { view = snap(GO); draw(); return; }
      draw(); if (!raf) { last = 0; raf = requestAnimationFrame(glide); }
    }
    function glide(now) {
      const u = 1 - Math.exp(-(last ? Math.min(0.05, (now - last) / 1000) : 1 / 60) * 13), to = snap(GO), go = (a, b) => mix(a, b, u); last = now; raf = 0;
      view = { top: go(view.top, to.top), x: go(view.x, to.x), E: view.E.map((e, r) => { const b = to.E[r]; return { mu: go(e.mu, b.mu), q: go(e.q, b.q), sd: go(e.sd, b.sd), size: b.size && Math.exp(go(Math.log(e.size), Math.log(b.size))) }; }) };
      const far = Math.max(Math.abs(view.top - to.top), Math.abs(view.x - to.x), ...view.E.map((e, r) => Math.max(Math.abs(e.q - to.E[r].q), Math.abs(e.mu - to.E[r].mu)))) / to.top;
      if (far < 0.002) view = to; else raf = requestAnimationFrame(glide);
      draw();
    }

    function draw() {
      if (!G) return; const { small, h, dx, dw } = G, { x, E, V } = GO, top = view.top;
      S.r.forEach((R, r) => {
        const e = E[r], z = view.E[r], ts = R.m.refs(t), y = q => R.y0 + h - Math.min(q, top) * h / top, ax = dx + (small ? 6 : 14), reach = dw - (small ? 50 : 72), pr = small ? 1.8 : 2.3;
        R.refs.attr('d', ts.map(s => `M${R.X(s % W).toFixed(2)},${R.Y(yearOf(s)).toFixed(2)}h${R.cx.toFixed(2)}v${R.cy.toFixed(2)}h${(-R.cx).toFixed(2)}Z`).join('')); R.frame.attr('d', frames(R, ts)); R.cell.attr('x', R.X(t % W) - 1.5).attr('y', R.Y(yearOf(t)) - 1.5);
        // trục số ca của tuần đang xét
        R.dg.html(''); K.grid(R.dg, ax, ax + reach, y, [0, GO.top / 2, GO.top].filter(q => q <= top * 1.005).map(q => Math.round(q)), small ? 24 : 33); R.axis.attr('x1', ax).attr('x2', ax).attr('y1', y(0)).attr('y2', y(top));
        if (e.size) {
          const D = CDC.nb(z.mu, z.size, 1200), wn = Math.max(2.2, 0.3 * D.sd), dv = Math.max(0.4, Math.min(top / 90, D.sd / 9)), pts = d3.range(0, top + dv, dv).map(q => [q, D.dens(q, wn)]), pk = d3.max(pts, p => p[1]), px = pts.map(p => `${(ax + p[1] / pk * reach * 0.86).toFixed(1)},${y(p[0]).toFixed(1)}`);
          R.curve.attr('d', 'M' + px.join('L')); R.fill.attr('d', `M${ax},${y(0)}L${px.join('L')}L${ax},${y(top)}Z`);
        } else { R.curve.attr('d', ''); R.fill.attr('d', ''); }
        R.band.forEach((b, j) => b.attr('d', e.sd ? `M${ax},${y(z.mu + j * z.sd)}h${reach}V${y(z.mu + (j + 1) * z.sd)}h${-reach}Z` : ''));
        R.mu.attr('x1', ax).attr('x2', ax + reach).attr('y1', y(z.mu)).attr('y2', y(z.mu));
        // các giá trị của tuần tham chiếu, xếp cạnh trục
        const near = [], ds = V[r].map(q => y(q)).sort((a, b) => a - b).map(q => { let c = 0; while (near[c] != null && q - near[c] < 2 * pr) c++; near[c] = q; return { c, q }; }), J = R.heap.selectAll('circle').data(ds.filter(d => d.c < 6)); J.join('circle').attr('class', 'heap').attr('r', pr).attr('cx', d => ax - 1.5 - pr - d.c * (2 * pr - 0.4)).attr('cy', d => d.q);
        R.q.attr('x1', ax).attr('x2', ax + reach + 4).attr('y1', y(z.q)).attr('y2', y(z.q)); R.xl.attr('x1', ax).attr('x2', ax + reach + 4).attr('y1', y(view.x)).attr('y2', y(view.x));
        let a = y(z.q), b = y(view.x); if (Math.abs(a - b) < 15) { const m = clamp((a + b) / 2, R.y0 + 8, y(0) - 8), s = e.q > x ? -1 : 1; a = m + s * 7.5; b = m - s * 7.5; }
        R.qL.attr('x', ax + reach + 8).attr('y', a).text(`${e.q < 100 && e.q % 1 ? f1(e.q) : f0(e.q)}${small ? '' : ' ca'}`); R.xL.attr('x', ax + reach + 8).attr('y', b).text(`${f0(x)}${small ? '' : ' ca'}`);
        R.how.attr('x', ax + reach / 2).text(e.how);
        const xx = R.TX(t), wb = Math.max(2.4, R.bw), tip = R.TY(Math.max(x, R.m.line[t - T0] || 0)) - 4; R.now.attr('d', `M${xx - wb / 2},${R.TY(0)}V${R.TY(x)}h${wb}V${R.TY(0)}Z`); R.tri.attr('d', `M${xx},${tip}l4.5,-7h-9Z`);
      });
      const over = rows.map(m => m.on[t - T0]); card.status(`Tuần ${weekOf(t)} năm ${yearOf(t)}: ${f0(x)} ca, ${over[0] === over[1] ? (over[0] ? 'cả hai đều cảnh báo' : 'cả hai đều không cảnh báo') : `chỉ ${rows[over[0] ? 0 : 1].name} cảnh báo`}`, over[0] || over[1]);
      sl.set(t, `${weekOf(t)}/${yearOf(t)}`, `tuần ${weekOf(t)} năm ${yearOf(t)}`);
      S.svg.attr('aria-label', `Tuần ${weekOf(t)} năm ${yearOf(t)} có ${f0(x)} ca. ` + rows.map((m, r) => `${m.name} so với ${V[r].length} tuần tham chiếu, ngưỡng là ${E[r].q % 1 ? f1(E[r].q) : f0(E[r].q)} ca, ${over[r] ? 'có' : 'không'} cảnh báo.`).join(' '));
    }
    K.sized(box, build);
    card.root.node().cdc = { set: (y, w) => { play.stop(); aim(tOf(y, w), true); }, at: (y, w) => rows.map(m => { const s = tOf(y, w), e = m.est(s); return { name: m.name, n: m.refs(s).length, vals: vals(m.refs(s)), mu: e.mu, sd: e.sd || (e.size && CDC.nb(e.mu, e.size, 1200).sd), q: e.q, on: m.on[s - T0] }; }), count: y => rows.map(m => m.count(y)) };      // dùng khi kiểm tra
  }

  compare({ sel: '#viz-cdc-rki', title: 'Thayer và RKI 3 trên cùng số liệu', other: RKI, from: 2001, to: YL, top: 720, ticks: [0, 200, 400, 600], path: d3.range(2001, YL + 1).map(y => tOf(y, 40)), rate: 1.6 });
  compare({ sel: '#viz-cdc-bayes', title: 'Thayer và Bayes trên cùng số liệu', other: BAYES, from: 2001, to: 2003, top: 135, ticks: [0, 50, 100], path: d3.range(tOf(2001, 7), tOf(2003, W) + 1), rate: 9 });
})();
