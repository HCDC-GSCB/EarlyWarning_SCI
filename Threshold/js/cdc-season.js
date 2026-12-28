/* cdc-season.js vẽ hai hình về thời điểm của mùa dịch trong cdc-pr.qmd.
   Hình thứ nhất (#viz-cdc-shift) dời một mùa dịch trung bình sớm hoặc muộn hơn thường lệ rồi so với ngưỡng
   của năm 2024, bên cạnh là số liệu thật của mùa 2023/24.
   Hình thứ hai (#viz-cdc-mem) so ngưỡng của Thayer với ngưỡng dịch của MEM trên cùng một mùa dịch trung bình.
   Ngưỡng MEM được tính bằng js/mem-core.js, lấy từ sách epr. */
(function () {
  'use strict';
  const K = CDCKIT, { W, Y0 } = CDC, { add, f0, clamp, mix, ease, runs2, bars, line } = K;

  // các tuần có cảnh báo của Thayer và tuần đưa ra cảnh báo đầu tiên (tuần thứ hai liên tiếp vượt ngưỡng)
  function alarm(xs, thr) {
    const on = runs2(xs.map((v, j) => v != null && thr[j] != null && v > thr[j])), a = on.indexOf(true);
    return { on, at: a < 0 ? -1 : a + 1 };
  }

  /* ================= hình 1: mùa dịch đến sớm hoặc muộn ================= */
  (function () {
    const card = K.card('#viz-cdc-shift', 'Cùng một mùa dịch, nhưng đến sớm hoặc muộn hơn mọi năm'); if (!card) return;
    const S24 = K.wave(2024), Q0 = -10, Q1 = 58, LIM = 10, TOP = 130;
    let k = -6;                                         // số tuần dời đi: âm là đến sớm, dương là đến muộn
    const row = add(card.root, 'div', 'ctl'), btn = add(row, 'button', 'go'), sl = K.slider(row, { label: 'mùa dịch', min: -LIM, max: LIM, prev: 'sớm hơn một tuần', next: 'muộn hơn một tuần', aria: 'mùa dịch đến sớm hay muộn', on: v => { play.stop(); k = v; draw(); } });
    // chạy: từ đúng mùa sang sớm 8 tuần, sang muộn 8 tuần, rồi trở về sớm 6 tuần
    const PATH = [[0, 0], [0.6, 0], [3.4, -8], [4.4, -8], [8.8, 8], [9.8, 8], [12.4, -6]]; let t = 0;
    const play = K.player(btn, 'Chạy', { start: () => { t = 0; }, finish: () => { k = -6; draw(); },
      step: dt => { t += dt; const n = PATH.findIndex(o => t < o[0]); if (n < 0) { k = -6; draw(); return false; } const [a, p] = PATH[n - 1], [b, q] = PATH[n]; k = mix(p, q, ease((t - a) / (b - a))); draw(); return true; } });
    K.legend(card.root, [['ser', 'số ca mỗi tuần'], ['al', 'tuần có cảnh báo'], ['thr', 'ngưỡng'], ['usual', 'mọi năm']]);
    const box = add(card.root, 'div', 'stage'); let G = null, S = null;
    add(card.root, 'p', 'hint').text('Mùa dịch trung bình gồm số ca trung bình của từng tuần từ năm 1986 đến năm 2023, đã làm trơn như đường ngưỡng và được so với ngưỡng của năm 2024. Kéo thanh trượt, hoặc kéo ngang ngay trên biểu đồ mùa dịch trung bình, để dời mùa này sớm hơn hay muộn hơn.');

    // số liệu thật: tuần 27 năm 2023 đến tuần 26 năm 2024
    const R0 = (2023 - Y0) * W + 26, REAL = d3.range(W).map(j => ({ t: R0 + j, w: K.weekOf(R0 + j), v: K.casesAt(R0 + j), h: K.thayerAt(R0 + j), m: S24.at(((K.weekOf(R0 + j) - 1 - S24.i0) % W + W) % W, 0) }));
    const RA = alarm(REAL.map(o => o.v), REAL.map(o => o.h));

    function panel(svg, x0, x1, top, h, n) {            // một biểu đồ: trục, cột, ngưỡng, đường của mọi năm
      const g = add(svg, 'g'), y = v => top + h - v * h / TOP, step = (x1 - x0) / n, x = j => x0 + (j + 0.5) * step, bw = Math.max(1.6, step * 0.74);
      K.grid(g, x0, x1, y, [0, 50, 100]);
      return { g, x, y, bw, x0, x1, top, h, ser: add(g, 'path', 'ser'), al: add(g, 'path', 'al'), usual: K.two(g, 'usual'), thr: K.two(g, 'thr'), dot: add(g, 'circle', 'pt').attr('fill', 'var(--p75)').attr('r', 4), lead: add(g, 'path', 'lead'), lab: add(g, 'text', 'lab halo q75'), lab2: add(g, 'text', 'ax halo') };
    }
    function paint(p, xs, thr, usual, A, weeks) {
      p.ser.attr('d', bars(xs.map((v, j) => ({ x: p.x(j), v: A.on[j] ? 0 : v || 0 })), p.bw, p.y)); p.al.attr('d', bars(xs.map((v, j) => ({ x: p.x(j), v: A.on[j] ? v : 0 })), p.bw, p.y));
      p.thr.d(line(thr.map((v, j) => [p.x(j), v == null ? null : p.y(v)]))); p.usual.d(usual ? line(usual.map((v, j) => [p.x(j), p.y(v)])) : '');
      const on = A.at >= 0; [p.dot, p.lead, p.lab, p.lab2].forEach(e => e.attr('display', on ? null : 'none')); if (!on) return;
      const x = p.x(A.at), y = p.y(xs[A.at]), ly = p.y(Math.max(xs[A.at], thr[A.at], p.small || x + 142 > p.x1 ? 112 : 86)) - 4, end = x + 142 > p.x1;      // sát mép phải thì chữ quay sang trái
      p.dot.attr('cx', x).attr('cy', y); p.lead.attr('d', `M${x},${y - 6}V${ly + 4}`);
      p.lab.attr('x', x + (end ? 5 : -5)).attr('y', ly - 15).attr('text-anchor', end ? 'end' : 'start').text(`cảnh báo ở tuần ${weeks[A.at]}`);
      p.lab2.attr('x', x + (end ? 5 : -5)).attr('y', ly).attr('text-anchor', end ? 'end' : 'start').text(`khi có ${f0(xs[A.at])} ca trong tuần`);
    }
    const ticks = (svg, p, weeks, y) => weeks.forEach((w, j) => { if (w % 10 === 0) add(svg, 'text', 'ax ax-mid').attr('x', p.x(j)).attr('y', y).text(w); });

    function build(w) {
      const small = w < 760, h = small ? 170 : 210, top = small ? 26 : 30, L = 32, LW = small ? w - 2 : Math.round(w * 0.6), RX = small ? L : LW + 62, RT = small ? top + h + 76 : top, H = RT + h + 36;
      const svg = K.svgIn(box, w, H); S = { svg };
      S.a = panel(svg, L, LW, top, h, Q1 - Q0); S.b = panel(svg, RX, w - 2, RT, h, W); S.a.small = S.b.small = small;
      S.capA = add(svg, 'text', 'cap').attr('x', 0).attr('y', 12); add(svg, 'text', 'cap').attr('x', small ? 0 : RX - L).attr('y', RT - top + 12).html(`Số liệu thật<tspan class="no">, ${small ? 'giữa 2023 đến giữa 2024' : 'từ tuần 27/2023 đến tuần 26/2024'}</tspan>`);
      const WQ = d3.range(Q0, Q1).map(q => S24.week(q)); ticks(svg, S.a, WQ, top + h + 16); ticks(svg, S.b, REAL.map(o => o.w), RT + h + 16);
      add(svg, 'text', 'ax ax-mid').attr('x', (L + LW) / 2).attr('y', top + h + 32).text('tuần trong năm'); add(svg, 'text', 'ax ax-mid').attr('x', (RX + w) / 2).attr('y', RT + h + 32).text('tuần trong năm');
      paint(S.b, REAL.map(o => o.v), REAL.map(o => o.h), REAL.map(o => o.m), RA, REAL.map(o => o.w));
      add(svg, 'text', 'ax halo').attr('x', S.b.x(14)).attr('y', S.b.y(S24.peak) - 5).attr('text-anchor', 'middle').text('mọi năm');
      S.usualL = add(svg, 'text', 'ax halo ax-mid');
      const hit = add(svg, 'rect', 'hit').attr('x', L).attr('y', top).attr('width', LW - L).attr('height', h).style('cursor', 'ew-resize'); let from = null;
      const at = ev => { const b = svg.node().getBoundingClientRect(); return (ev.clientX - b.left) / b.width * w; }, one = (LW - L) / (Q1 - Q0);
      hit.on('pointerdown', ev => { play.stop(); from = { x: at(ev), k }; hit.node().setPointerCapture(ev.pointerId); }).on('pointermove', ev => { if (!from) return; const v = clamp(Math.round(from.k + (at(ev) - from.x) / one), -LIM, LIM); if (v !== k) { k = v; draw(); } }).on('pointerup pointercancel', () => { from = null; });
      G = { w, small }; draw();
    }
    const say = v => (Math.round(v) === 0 ? 'đúng mùa' : `${v < 0 ? 'sớm' : 'muộn'} ${Math.abs(Math.round(v))} tuần`);
    function draw() {
      if (!G) return;
      const qs = d3.range(Q0, Q1), xs = qs.map(q => S24.at(q, k)), thr = qs.map(q => S24.thr(q)), weeks = qs.map(q => S24.week(q)), A = alarm(xs, thr), r = Math.round(k);
      paint(S.a, xs, thr, Math.abs(k) > 0.4 ? qs.map(q => S24.at(q, 0)) : null, A, weeks);
      S.capA.html(`${G.w < 300 ? 'Mùa dịch' : 'Một mùa dịch'} trung bình<tspan class="no">${r === 0 ? ', đến đúng mùa' : `, đến ${say(r)}`}</tspan>`);
      const pk = d3.maxIndex(qs, q => S24.at(q, 0)); S.usualL.attr('x', S.a.x(pk) + (G.small ? 4 : 26) * (k < 0 ? 1 : -1)).attr('y', S.a.y(S24.peak) - 5).attr('display', Math.abs(k) > 2.5 ? null : 'none').text('mọi năm');
      card.status(A.at < 0 ? `${r === 0 ? 'Đúng mùa' : 'Đến ' + say(r)}: không cảnh báo` : `Đến ${say(r)}: ${A.on.filter(Boolean).length} tuần vượt ngưỡng`, A.at >= 0);
      sl.set(k, say(k), say(k));
      S.svg.attr('aria-label', `Bên trái, một mùa dịch trung bình ${r === 0 ? 'đến đúng mùa' : 'đến ' + say(r)}: ${A.at < 0 ? 'không có cảnh báo' : `có cảnh báo ở tuần ${weeks[A.at]}`}. Bên phải, số liệu thật từ tuần 27 năm 2023 đến tuần 26 năm 2024: có cảnh báo ở tuần ${REAL[RA.at].w} năm 2024.`);
    }
    K.sized(box, build);
    card.root.node().cdc = { set: v => { play.stop(); k = v; draw(); }, at: v => { const qs = d3.range(Q0, Q1), A = alarm(qs.map(q => S24.at(q, v)), qs.map(q => S24.thr(q))); return { n: A.on.filter(Boolean).length, week: A.at < 0 ? null : S24.week(qs[A.at]) }; }, real: { n: RA.on.filter(Boolean).length, week: REAL[RA.at].w }, wave: S24 };      // dùng khi kiểm tra
  })();

  /* ================= hình 2: Thayer và MEM ================= */
  (function () {
    const card = typeof MEMCORE !== 'undefined' && K.card('#viz-cdc-mem', 'Một mùa dịch trung bình đến vào ba thời điểm khác nhau'); if (!card) return;
    const M = MEMCORE, YR = 2004, DELTA = 1.2, NS = 10, V = K.wave(YR), Q0 = -10, Q1 = 62, TOP = 112, SHIFT = [-8, 0, 8];
    // MEM: mùa dịch bắt đầu từ tuần ít ca nhất, dùng 10 mùa ngay trước mùa đang xét
    const seasons = d3.range(YR - NS, YR).map(y => d3.range(W).map(j => K.casesAt((y - Y0) * W + V.i0 + j))), per = Math.round(30 / NS);
    const vals = seasons.flatMap(s => { const m = M.timing(M.season(s), DELTA); return M.topN(s, 1, m.k - 1, per).map(o => o.v); }), TS = M.mean(vals) + M.Z.p95 * M.sd(vals);
    const qs = d3.range(Q0, Q1), weeks = qs.map(q => V.week(q)), thr = qs.map(q => V.thr(q));
    const CELL = SHIFT.map(k => { const xs = qs.map(q => V.at(q, k)), over = xs.map(v => v > TS); return { k, xs, T: alarm(xs, thr), M: { on: over, at: over.indexOf(true) } }; });
    let n = qs.length;                                  // số tuần đã qua, dùng khi chạy
    const row = add(card.root, 'div', 'ctl'), btn = add(row, 'button', 'go'), box = add(card.root, 'div', 'stage'); let G = null, S = null;
    K.legend(row, [['ser', 'số ca mỗi tuần'], ['al', 'tuần có cảnh báo'], ['thr', 'ngưỡng']]).style('margin', 0);
    const play = K.player(btn, 'Chạy', { start: () => { n = 0; }, finish: () => { n = qs.length; draw(); }, step: dt => { n = Math.min(qs.length, n + dt * 9); draw(); return n < qs.length; } });
    const HEAD = [`Đến sớm ${-SHIFT[0]} tuần`, 'Đến đúng mùa', `Đến muộn ${SHIFT[2]} tuần`], NAME = [['Thayer', 'mỗi tuần', 'một ngưỡng'], ['MEM', 'một ngưỡng', 'cho cả mùa']];

    function build(w) {
      // màn hình rộng: hàng là phương pháp, cột là thời điểm. Màn hình hẹp thì đổi hàng thành cột.
      const small = w < 760, rows = small ? 3 : 2, cols = small ? 2 : 3, L = small ? 26 : 128, gx = small ? 12 : 26, h = small ? 92 : 126, top = small ? 40 : 34, gy = small ? 50 : 46, cw = (w - L - gx * (cols - 1) - 2) / cols, H = top + rows * h + (rows - 1) * gy + (small ? 20 : 34);
      const svg = K.svgIn(box, w, H); S = { svg, c: [] };
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const m = small ? c : r, s = small ? r : c, x0 = L + c * (cw + gx), y0 = top + r * (h + gy), y = v => y0 + h - v * h / TOP, step = cw / qs.length, x = j => x0 + (j + 0.5) * step, g = add(svg, 'g');
        K.grid(add(g, 'g', c ? 'noax' : ''), x0, x0 + cw, y, [0, 50, 100]);
        const o = { m, s, x, y, bw: Math.max(1.3, step * 0.74), ser: add(g, 'path', 'ser'), al: add(g, 'path', 'al'), thr: K.two(g, 'thr').d(m ? `M${x0},${y(TS)}H${x0 + cw}` : line(thr.map((v, j) => [x(j), y(v)]))), dot: add(g, 'circle', 'pt').attr('fill', 'var(--p75)').attr('r', small ? 3 : 4), lab: add(g, 'text', 'lab halo').attr('x', x0 + cw).attr('y', y0 - (small ? 5 : 7)).attr('text-anchor', 'end') };
        weeks.forEach((v, j) => { if (v % (small ? 20 : 10) === 0) add(g, 'text', 'ax ax-mid').attr('x', x(j)).attr('y', y0 + h + 15).text(v); });
        const right = small && s < 2;                       // màn hình hẹp: chữ nằm ở phía không có cột màu đỏ
        if (m && (small || !c)) add(g, 'text', 'ax halo').attr('x', right ? x0 + cw - 1 : x0 + 2).attr('text-anchor', right ? 'end' : 'start').attr('y', y(TS) - 5).text(`${f0(TS)} ca`);
        S.c.push(o);
      }
      if (w < 280) svg.selectAll('.lab').style('font-size', '10.5px');
      if (small) { NAME.forEach((t, c) => add(svg, 'text', 'cap').attr('x', L + c * (cw + gx)).attr('y', 12).text(t[0])); HEAD.forEach((t, r) => add(svg, 'text', 'ax').attr('x', L).attr('y', top + r * (h + gy) - 5).style('font-size', w < 280 ? '10.5px' : null).text(t.replace('Đến ', ''))); }
      else {
        HEAD.forEach((t, c) => add(svg, 'text', 'cap').attr('x', L + c * (cw + gx)).attr('y', 12).text(t));
        NAME.forEach((t, r) => { const y = top + r * (h + gy) + 14; add(svg, 'text', 'cap').attr('x', 0).attr('y', y).text(t[0]); add(svg, 'text', 'ax').attr('x', 0).attr('y', y + 18).text(t[1]); add(svg, 'text', 'ax').attr('x', 0).attr('y', y + 34).text(t[2]); });
        add(svg, 'text', 'ax ax-mid').attr('x', L + (w - L) / 2).attr('y', H - 2).text('tuần trong năm');
      }
      G = { small }; draw();
    }
    function draw() {
      if (!G) return; const seen = Math.floor(n);
      S.c.forEach(o => {
        const D = CELL[o.s], A = o.m ? D.M : D.T, hot = j => A.on[j] && A.at >= 0 && seen > A.at, on = A.at >= 0 && seen > A.at;
        o.ser.attr('d', bars(D.xs.map((v, j) => ({ x: o.x(j), v: j < seen && !hot(j) ? v : 0 })), o.bw, o.y)); o.al.attr('d', bars(D.xs.map((v, j) => ({ x: o.x(j), v: j < seen && hot(j) ? v : 0 })), o.bw, o.y));
        o.dot.attr('display', on ? null : 'none'); if (on) o.dot.attr('cx', o.x(A.at)).attr('cy', o.y(D.xs[A.at]));
        o.lab.text(on ? `${G.small ? '' : 'cảnh báo '}${G.small ? 'tuần' : 'ở tuần'} ${weeks[A.at]}` : seen >= qs.length ? (G.small ? 'không' : 'không cảnh báo') : '').attr('class', 'lab halo ' + (on ? 'q75' : 'tl'));
      });
    }
    card.status(`Ngưỡng của năm ${YR}`, false);
    K.sized(box, build);
    S.svg.attr('aria-label', CELL.map((D, j) => `${HEAD[j]}: Thayer ${D.T.at < 0 ? 'không cảnh báo' : 'cảnh báo ở tuần ' + weeks[D.T.at]}, MEM cảnh báo ở tuần ${weeks[D.M.at]}.`).join(' '));
    card.root.node().cdc = { set: v => { play.stop(); n = v == null ? qs.length : v; draw(); }, TS, vals, res: CELL.map(D => ({ k: D.k, T: D.T.at < 0 ? null : weeks[D.T.at], M: weeks[D.M.at] })) };      // dùng khi kiểm tra
  })();
})();
