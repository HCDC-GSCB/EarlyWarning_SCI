/* int-methods.js vẽ bốn hình minh họa thuật toán trong intensity.qmd: MEM, WHO-ACM, MSD và AEDSEO.
   Mỗi hình gồm danh sách bước (tên, kết quả, lời giải thích, code) và một hàm draw() trả về nội dung của hình
   ở thời điểm đang xem. Khung hình, trục số ca và nút bấm nằm trong int-flow.js. */
(function (C, K) {
  'use strict';
  const { W, V, S } = C, { f0, f1, el, grp, line, text, poly, seg, mix, clamp, keys, flat } = K;
  const T = V.nam, i0 = S.nam.indexOf(T), PAST = d3.range(T - 10, T), TOP = C.peak(T), ln = a => a.map(Math.log);
  const wk = k => `tuần ${C.weekOf(k)}`, lvl = c => C.LV[C.level(TOP.v, c)], NAM = C.label(T);
  const P404 = ['lv1', 'lv2', 'lv3', 'lv4'];
  // mùa đang xét ở bước cuối: kéo đường ngưỡng, tô dải màu, rồi vẽ số ca từ đầu đến cuối mùa
  const last = (t, a) => ({ ext: seg(t, a, a + 0.7), band: seg(t, a + 0.5, a + 1.3), line: seg(t, a + 1.3, a + 4.6, flat), ghost: 0.9 * (1 - seg(t, a + 1.1, a + 1.5)), peak: seg(t, a + 4.6, a + 5) });
  const passed = (o, k) => (o.line * (W - 1) >= k - 1 ? seg(o.line * (W - 1), k - 1, k + 2, flat) : 0);
  // trục thường được phóng to hoặc thu nhỏ: vạch lẻ 50 chỉ hiện khi đủ chỗ
  const ticks = F => { const wide = seg(F.vl, 230, 320, flat), a = 1 - seg(F.u, 0, 0.5, flat), b = seg(F.u, 0.5, 1, flat); return [[0, 50, 100, 150, 200, 300, 400, 500, 600].map(v => F.tick(v, a * (v % 200 ? (v % 100 ? 1 - wide : 1 - seg(F.vl, 450, 560, flat)) : 1))), [1, 10, 100, 1000].map(v => F.tick(v, b))]; };
  const years = (F, X, y0, n, op, step) => d3.range(n).map(i => { const x = X(i * W + W / 2), { x0, x1, yB } = F.G.P; return (y0 + i) % step || x < x0 || x > x1 ? '' : text(Math.min(x, x1 - 18), yB + 16, C.label(y0 + i), 'ax ax-mid', { opacity: op }); });
  // tuần trong năm, ở dưới một mùa được phóng to
  const weeks = (F, X, op) => [1, ...d3.range(17, W + 1, 8)].map(k => text(k === 1 ? F.G.P.x0 : X(k), F.G.P.yB + 16, k === 1 ? 'tuần 17' : C.weekOf(k), k === 1 ? 'ax' : 'ax ax-mid', { opacity: op }));
  // chấm bay từ chuỗi số ca (P) sang trục của D
  const fly = (F, p, x, yP, yD, u, cls, op) => F.dot(mix(x, F.G.D.x + p.hx, u), mix(yP, yD, u), p.r, cls, op);

  /* ============================== MEM ============================== */
  (function () {
    const c = S.mem[i0], tm = PAST.map((y, i) => ({ y, i, a: V.mem.bd[i], b: V.mem.kt[i] }));
    const pre = tm.flatMap(o => C.top(o.y, 1, o.a - 1, 3).map((d, j) => ({ ...d, i: o.i, j, r: 3.1 }))), epi = tm.flatMap(o => C.top(o.y, o.a, o.b, 3).map((d, j) => ({ ...d, i: o.i, j, r: 3.1 })));
    const pv = pre.map(d => d.v), ev = ln(epi.map(d => d.v)), PM = { m: C.mean(pv), s: C.sd(pv) }, EM = { m: C.mean(ev), s: C.sd(ev) };
    const Z = PAST.indexOf(2007), MC = C.mapCurve(2007), EP = C.epidemic(MC, 2.8), SX = 30;
    const len = tm.map(o => o.b - o.a + 1);
    K.flow('#viz-int-mem', {
      nam: T, vl: 620, vg: 1000, ticks: [], aria: `Cách tính ngưỡng của MEM cho mùa ${NAM}: ngưỡng dịch ${f0(c[0])} ca, ba ngưỡng cường độ ${f0(c[1])}, ${f0(c[2])} và ${f0(c[3])} ca.`,
      steps: [
        { name: 'Tìm đợt dịch của từng mùa', d: 11.6, out: `${d3.min(len)} đến ${d3.max(len)} tuần`,
          text: `MEM thử lần lượt các đợt dịch dài 1 tuần, 2 tuần, 3 tuần…, mỗi lần chọn những tuần liên tiếp có tổng số ca lớn nhất. Khi thêm một tuần mà tổng số ca tăng chưa đến 2,8% số ca của cả mùa (tham số δ) thì dừng lại. Ở mùa ${C.label(2007)}, đợt dịch dài ${EP.s} tuần và chiếm ${f0(EP.p)}% số ca.`,
          code: 'i.method = 2, i.param = 2.8' },
        { name: 'Lấy các tuần cao nhất', d: 3.6, out: '30 và 30 tuần',
          text: 'Ở mỗi mùa, MEM lấy 3 tuần cao nhất trước đợt dịch (<span class="k-pre">chấm xanh</span>) và 3 tuần cao nhất trong đợt dịch (<span class="k-epi">chấm đỏ</span>), nên 10 mùa có 30 tuần mỗi loại. Nếu có ít mùa hơn thì mỗi mùa lấy nhiều tuần hơn, sao cho tổng số vẫn khoảng 30.',
          code: 'i.seasons = 10, i.n.max = -1' },
        { name: 'Tính ngưỡng dịch', d: 5, out: `${f0(c[0])} ca`,
          text: `Ngưỡng dịch được tính từ các tuần trước đợt dịch, bằng trung bình cộng với 1,645 lần độ lệch chuẩn (phân vị 95% của phân phối chuẩn). Những tuần không vượt ngưỡng này thuộc mức nền.`,
          code: 'mean(truoc) + qnorm(0.95) * sd(truoc)' },
        { name: 'Tính ba ngưỡng cường độ', d: 7.4, out: `${f0(c[1])} · ${f0(c[2])} · ${f0(c[3])}`,
          text: `Ngưỡng cường độ được tính từ các tuần trong đợt dịch. MEM lấy log số ca, khớp phân phối chuẩn, rồi lấy phân vị 40%, 90% và 97,5%. Đổi ngược từ thang log về số ca thì được ba ngưỡng ${f0(c[1])}, ${f0(c[2])} và ${f0(c[3])} ca.`,
          code: 'exp(mean(log(trong)) +\n  qnorm(c(0.40, 0.90, 0.975)) *\n  sd(log(trong)))' },
        { name: `Chia mức cho mùa ${NAM}`, d: 6.2, out: `đỉnh: ${lvl(c)}`,
          text: `Đỉnh của mùa ${NAM} là ${f0(TOP.v)} ca, vượt ngưỡng 90% nhưng chưa đến ngưỡng 97,5%, nên ở mức cao. Số ca bắt đầu vượt ngưỡng dịch từ ${wk(S.vuot[i0])}. Khi ngưỡng 40% (${f0(c[1])} ca) thấp hơn ngưỡng dịch (${f0(c[0])} ca), MEM lấy ngưỡng dịch thay cho ngưỡng 40% (<a href="https://doi.org/10.1111/irv.12330">Vega và cộng sự, 2015</a>). Vì vậy, mức trung bình bắt đầu từ ${f0(c[0])} ca và không có mức thấp.` }],
      build(G, F) { F.set(0, 240); F.heap(pre, F.yD); F.set(1); F.heap(epi, F.yD); },
      draw(s, F) {
        const { G } = F, t1 = s.t(0), t2 = s.t(1), t3 = s.t(2), t4 = s.t(3), t5 = s.t(4), o = last(t5, 0.1), out = [];
        const z = seg(t1, 0.1, 1.1) * (1 - seg(t1, 8.5, 9.7)), u = seg(t4, 0.4, 1.6), vl = mix(620, 240, seg(t3, 0.1, 1.1)); F.set(u, vl);
        const dom = F.span(0, 10 * W, Z * W, Z * W + W, z), X = F.X(dom), bot = G.P.yB, zoomed = 1 - seg(z, 0, 0.5), aux = seg(t1, 1.1, 1.6) * (1 - seg(t1, 8.4, 8.9)); F.row2 = 1 - aux;
        // P: số ca của 10 mùa, phần trong đợt dịch được tô màu
        const sf = keys(t1, [[1.7, 1], [5.9, EP.s + 1], [6.6, EP.s + 1], [7.1, EP.s]], flat), si = Math.floor(sf + 1e-9), A = MC[si], B = MC[Math.min(W, si + 1)], e0 = mix(A.a, B.a, sf - si) - 1, on = seg(t1, 1.2, 1.7);
        const inner = PAST.map((y, i) => ((i + 1) * W < dom[0] || i * W > dom[1] ? '' : el('path', { class: 'ser', d: F.area(y, 1, W, k => X(i * W + k), F.yP, bot) })));
        tm.forEach(q => { const f = q.i === Z ? on : seg(t1, 9.8 + 0.1 * q.i, 10.3 + 0.1 * q.i); if (!f || (q.i + 1) * W < dom[0] || q.i * W > dom[1]) return; const a = q.i === Z && t1 < 7.1 ? A.a : q.a, b = q.i === Z && t1 < 7.1 ? A.a + si - 1 : q.b, x1 = q.i === Z && t1 < 7.1 ? e0 : a - 1, x2 = q.i === Z && t1 < 7.1 ? e0 + sf : b;
          inner.push(el('rect', { x: X(q.i * W + x1), y: G.P.yT, width: X(q.i * W + x2) - X(q.i * W + x1), height: G.h, class: 'span', opacity: f }), el('path', { class: 'ser epi', d: F.area(q.y, a, b, k => X(q.i * W + k), F.yP, bot), opacity: f })); });
        out.push(ticks(F), F.clip('int-mem-p', inner), line(G.P.x0, bot, G.P.x1, bot, 'base'), F.cap('P', `Số ca mỗi tuần của 10 mùa trước`, zoomed), F.cap('P', `Mùa ${C.label(2007)}`, z > 0.5 ? seg(z, 0.5, 1) : 0));
        out.push(years(F, X, PAST[0], 10, zoomed, G.small ? 3 : 2), weeks(F, k => X(Z * W + k - 0.5), seg(z, 0.7, 1)));
        if (z > 0.6 && on > 0) out.push(text(clamp(X(Z * W + e0 + sf / 2), G.P.x0 + 62, G.P.x1 - 62), G.P.yT + 12, `${si} tuần: ${f0(A.p)}% số ca`, 'lab halo hd ax-mid', { opacity: on * seg(z, 0.6, 1) }));
        // hình phụ của bước 1: tổng số ca trong khoảng này và phần tăng thêm khi kéo dài một tuần
        if (aux > 0.01) out.push(chart(F, aux, sf, t1));
        // các tuần cao nhất, lúc đầu nằm trên chuỗi, sau đó sang D
        const pop = q => seg(t2, 0.15 + 0.2 * q.i + 0.07 * q.j, 0.5 + 0.2 * q.i + 0.07 * q.j), fp = q => seg(t3, 0.2 + 0.03 * q.i + 0.02 * q.j, 1.4 + 0.03 * q.i + 0.02 * q.j), fe = q => seg(t4, 1.6 + 0.03 * q.i + 0.02 * q.j, 2.8 + 0.03 * q.i + 0.02 * q.j), gone = 1 - seg(t4, 0, 0.5);
        if (t2 > 0) [[pre, fp, 'pre', gone], [epi, fe, 'epi', 1]].forEach(([list, f, cls, keep]) => list.forEach(q => { const x = X(q.i * W + q.k - 0.5), y = F.yP(q.v), v = f(q), r = pop(q); if (!r) return; if (y > G.P.yT - 6) out.push(F.dot(x, y, q.r * r, cls, v > 0 ? 0.42 : 1)); if (v > 0) out.push(fly(F, q, x, y, F.yD(q.v), v, cls, keep)); }));
        // D: hai phân phối, mỗi lúc một cái
        const g3 = seg(t3, 1.6, 2.2), g4 = seg(t4, 3, 3.6), up4 = keys(t4, [[3.6, 0], [4.4, 0.4], [4.7, 0.4], [5.4, 0.9], [5.7, 0.9], [6.2, 0.975], [6.4, 0.975], [6.7, 1]]);
        out.push(F.axisD(Math.max(seg(t3, 0.1, 0.5) * gone, seg(t4, 1.4, 1.9))));
        out.push(F.dist({ log: false, ...PM, cuts: [0.95], cls: ['lv0', 'tail'], upto: keys(t3, [[2.3, 0], [3.3, 0.95], [3.6, 0.95], [3.9, 1]]), grow: g3, op: gone }), F.dist({ log: true, ...EM, cuts: [0.4, 0.9, 0.975], cls: P404, upto: up4, grow: g4, op: 1 }));
        out.push(F.cap('D', '30 tuần trước dịch', seg(t3, 0.2, 0.8) * gone), F.cap('D', '30 tuần trong dịch', seg(t4, 1.4, 2)), F.cap('C', G.small ? NAM : `Mùa ${NAM}`, 1 - aux));
        out.push(F.season({ cuts: c, ...o, v: [{ k: S.vuot[i0], t: `vượt ngưỡng: ${wk(S.vuot[i0])}`, op: passed(o, S.vuot[i0]) }] }).map(q => (aux > 0 ? grp({ opacity: 1 - aux }, q) : q)));
        out.push(F.mark(c[0], `ngưỡng dịch: ${f0(c[0])}`, { op: seg(t3, 3.2, 3.5), grow: seg(t3, 3.2, 3.8), ext: o.ext }));
        [[c[1], '40%', 4.3], [c[2], '90%', 5.3], [c[3], '97,5%', 6.1]].forEach(([v, p, a], n) => out.push(F.mark(v, `${p}: ${f0(v)}`, { op: seg(t4, a, a + 0.3), grow: seg(t4, a, a + 0.6), ext: n ? o.ext : 0, cls: n ? '' : 'off' })));
        return out;
      }
    });
    function chart(F, op, sf, t) {
      const { G } = F, { x0, x1 } = G.R, sm = G.small, L = x0 + 34, w = x1 - L, h1 = sm ? 64 : G.h * 0.5, y1 = G.yT + (sm ? -14 : 16) + h1, h2 = sm ? 70 : G.h * 0.27, y2 = G.yB, X = q => L + q / SX * w, Y1 = p => y1 - p / 100 * h1, Y2 = d => y2 - d / 10 * h2, n = Math.min(SX, Math.floor(sf + 1e-9)), out = [], far = seg(t, 5.9, 6.6);
      const done = t > 5.9, m = done ? EP.s + 1 : n;
      [0, 50, 100].forEach(p => out.push(line(L, Y1(p), x1, Y1(p), p ? 'grid' : 'base'), text(L - 6, Y1(p), p + '%', 'ax ax-end', { dy: '.34em' })));
      [0, 5, 10].forEach(p => out.push(line(L, Y2(p), x1, Y2(p), p ? 'grid' : 'base'), text(L - 6, Y2(p), p + '%', 'ax ax-end', { dy: '.34em' })));
      if (far > 0) out.push(el('path', { d: poly(MC.slice(EP.s, SX + 1).map(q => [X(q.s), Y1(q.p)])), class: 'rest', opacity: far }));
      out.push(el('path', { d: poly([...MC.slice(0, m + 1).map(q => [X(q.s), Y1(q.p)]), ...(done ? [] : [[X(sf), Y1(mix(MC[n].p, MC[n + 1].p, sf - n))]])]), class: 'mapc' }));
      const c = done ? EP.s : sf; out.push(line(X(c), Y1(mix(MC[Math.floor(c)].p, MC[Math.ceil(c)].p, c % 1)), X(c), y1, 'goal'), line(X(c), Y2(10), X(c), y2, 'goal'), el('circle', { cx: X(c), cy: Y1(mix(MC[Math.floor(c)].p, MC[Math.ceil(c)].p, c % 1)), r: 4.5, class: 'nowdot' }));
      const bw = Math.max(3, w / SX * 0.62); for (let k = 1; k <= m; k++) out.push(el('rect', { x: X(k) - bw / 2, y: Y2(MC[k].d), width: bw, height: Y2(0) - Y2(MC[k].d), class: k > EP.s ? 'inc off' : 'inc', rx: 1 }));
      out.push(line(L, Y2(2.8), x1, Y2(2.8), 'delta'), text(x1, Y2(2.8) - 5, 'δ = 2,8%', 'lab halo q ax-end'));
      out.push(text(x0, G.yT - 32, 'Tỷ lệ số ca nằm trong khoảng này', 'cap'), text(x0, y1 + (sm ? 24 : 27), 'Tăng thêm khi kéo dài một tuần', 'cap'));
      if (done) out.push(text(X(EP.s) + 9, Y1(EP.p) + 16, `${EP.s} tuần: ${f0(EP.p)}%`, 'lab halo hd', { opacity: far }), text(X(EP.s + 1) + bw, Y2(MC[EP.s + 1].d) - 20, `tuần thứ ${EP.s + 1}: ${f1(MC[EP.s + 1].d)}%`, 'lab halo', { opacity: far }));
      [1, 10, 20, 30].forEach(k => out.push(text(X(k), y2 + 16, k === 30 ? '30 tuần' : k, k === 30 ? 'ax ax-end' : 'ax ax-mid')));
      return grp({ opacity: op }, out);
    }
  })();

  /* ============================== WHO-ACM ============================== */
  (function () {
    const c = S.acm[i0], pk = PAST.map((y, i) => ({ ...C.peak(y), i, r: 3.6 })), mk = C.median(pk.map(d => d.k)), sh = pk.map(d => mk - d.k), pv = ln(pk.map(d => d.v)), PM = { m: C.mean(pv), s: C.sd(pv) };
    // trung bình trên thang log ở từng tuần, trước và sau khi dời; chỉ vẽ những tuần có từ 8 mùa trở lên
    const curve = q => d3.range(1, W + 1).map(k => { const v = PAST.map((y, i) => C.season(y)[k - 1 - q * sh[i]]).filter(d => d != null); return { k, n: v.length, v: Math.exp(C.mean(ln(v))) }; }).filter(d => d.n >= 8);
    const A0 = curve(0), A1 = curve(1), hi0 = d3.max(A0, d => d.v), gm = Math.exp(PM.m), all = PAST.flatMap(C.season);
    const bins = d3.range(0, 3, 0.125).map(a => ({ a: Math.pow(10, a), b: Math.pow(10, a + 0.125) })); bins.forEach(b => { b.lo = all.filter(v => v >= b.a && v < b.b && v <= c[0]).length; b.n = all.filter(v => v >= b.a && v < b.b).length; }); const bm = d3.max(bins, b => b.n);
    K.flow('#viz-int-acm', {
      nam: T, vl: 620, vg: 1000, ticks: [0, 200, 400, 600], aria: `Cách tính ngưỡng của WHO-ACM cho mùa ${NAM}: ngưỡng mùa dịch ${f1(c[0])} ca, ba ngưỡng cường độ ${f0(c[1])}, ${f0(c[2])} và ${f0(c[3])} ca.`,
      steps: [
        { name: 'Dời các mùa cho trùng đỉnh', d: 6.2, out: wk(mk),
          text: `Mỗi mùa đạt đỉnh vào một tuần khác nhau, nên nếu lấy trung bình ngay thì đường cong bị bẹt xuống (nét đứt), đỉnh chỉ còn ${f0(hi0)} ca. Vì vậy, WHO-ACM dời từng mùa sang trái hoặc sang phải cho các đỉnh nằm cùng một tuần, là trung vị của 10 tuần đỉnh.`,
          code: 'median(tuan_dinh)' },
        { name: 'Vẽ đường cong trung bình', d: 4.6, out: `đỉnh ${f0(gm)} ca`,
          text: `Sau khi dời, lấy trung bình số ca của 10 mùa ở từng tuần thì được đường cong trung bình (average curve) của một mùa dịch. Đỉnh các mùa chênh nhau nhiều lần, từ ${d3.min(pk, d => d.v)} đến ${d3.max(pk, d => d.v)} ca, nên trung bình được tính trên thang log.`,
          code: 'exp(mean(log(so_ca)))' },
        { name: 'Tính ngưỡng mùa dịch', d: 4.4, out: `${f1(c[0])} ca`,
          text: `Ngưỡng này là trung vị của số ca trong tất cả các tuần của 10 mùa (520 tuần), nên một nửa số tuần nằm dưới ngưỡng. Những tuần này thuộc mức nền.`,
          code: 'median(so_ca)' },
        { name: 'Tính ba ngưỡng cường độ', d: 7, out: `${f0(c[1])} · ${f0(c[2])} · ${f0(c[3])}`,
          text: `Khác với MEM, WHO-ACM chỉ lấy một tuần cao nhất của mỗi mùa, nên 10 mùa có 10 giá trị. Ba ngưỡng cũng là phân vị 40%, 90% và 97,5% của phân phối log-chuẩn. Trung vị của phân phối này chính là đỉnh của đường cong trung bình (${f0(gm)} ca).`,
          code: 'exp(mean(log(dinh)) +\n  qnorm(c(0.40, 0.90, 0.975)) *\n  sd(log(dinh)))' },
        { name: `Chia mức cho mùa ${NAM}`, d: 6.2, out: `đỉnh: ${lvl(c)}`,
          text: `Đỉnh ${f0(TOP.v)} ca nằm giữa hai ngưỡng ${f0(c[2])} và ${f0(c[3])} ca nên ở mức cao, giống kết quả của MEM. Ngưỡng dưới cùng thấp hơn nhiều so với ngưỡng dịch của MEM, nên có đủ năm mức.` }],
      build(G, F) { F.set(1); F.heap(pk, F.yD); },
      draw(s, F) {
        const { G } = F, t1 = s.t(0), t2 = s.t(1), t3 = s.t(2), t4 = s.t(3), t5 = s.t(4), o = last(t5, 0.1), out = [], bot = G.P.yB;
        const q = seg(t1, 3.4, 5.4), u = seg(t2, 0.2, 1.4); F.set(u); const X = F.X([0, W]);
        const thin = 1 - 0.45 * seg(t2, 1.4, 2), path = (A, n) => poly(A.slice(0, Math.max(1, Math.ceil(n * A.length))).map(d => [X(d.k - 0.5), F.yP(d.v)]));
        const lines = PAST.map((y, i) => el('path', { class: 'past', d: poly(C.season(y).map((v, j) => [X(j + 0.5 + q * sh[i]), F.yP(v)])), opacity: thin }));
        out.push(F.grid(), line(X(mk - 0.5), G.P.yT - 4, X(mk - 0.5), bot, 'goal', { opacity: seg(t1, 3, 3.5) }), F.clip('int-acm-p', lines), line(G.P.x0, bot, G.P.x1, bot, 'base'));
        const a0 = seg(t1, 1.4, 2.7, flat); if (a0 > 0) out.push(el('path', { class: 'avg0', d: path(A0, a0), opacity: 1 - seg(t2, 1.6, 2.6) }));
        const a1 = seg(t2, 1.6, 3.3, flat); if (a1 > 0) { const d = path(A1, a1); out.push(el('path', { class: 'under', d }), el('path', { class: 'avg', d })); }
        out.push(F.cap('P', 'Số ca mỗi tuần của 10 mùa trước', 1));
        const w0 = 1 - seg(q, 0, 0.4, flat), w1 = seg(q, 0.6, 1, flat); if (w0 > 0) out.push(weeks(F, k => X(k - 0.5), w0));
        if (w1 > 0) out.push([-20, -10, 0, 10, 20].map(k => text(X(mk - 0.5 + k), bot + 16, k ? (k > 0 ? '+' : '−') + Math.abs(k) : 'tuần đỉnh', 'ax ax-mid' + (k ? '' : ' on'), { opacity: w1 })));
        // đỉnh của từng mùa
        const pop = d => seg(t1, 0.2 + 0.08 * d.i, 0.5 + 0.08 * d.i), f4 = d => seg(t4, 0.6 + 0.05 * d.i, 1.7 + 0.05 * d.i);
        pk.forEach(d => { const x = X(d.k - 0.5 + q * sh[d.i]), y = F.yP(d.v), v = f4(d); out.push(F.dot(x, y, d.r * pop(d), 'epi', v > 0 ? 0.42 : 1)); if (v > 0) out.push(fly(F, d, x, y, F.yD(d.v), v, 'epi', 1)); });
        const g = seg(t2, 3.3, 3.8); if (g > 0) { out.push(el('circle', { cx: X(mk - 0.5), cy: F.yP(gm), r: 5 * g, class: 'avgdot' }), text(X(mk - 0.5) + 10, F.yP(gm) - 9, f0(gm), 'lab halo tl', { opacity: g })); }
        // D: số tuần ở mỗi mức số ca, rồi phân phối của 10 đỉnh
        const h = seg(t3, 0.2, 1.4), hide = 1 - seg(t4, 0, 0.5), med = seg(t3, 1.7, 2.3);
        out.push(F.axisD(seg(t3, 0, 0.4)));
        if (h > 0 && hide > 0) out.push(grp({ opacity: hide }, bins.map(b => { const y1 = F.yD(b.b), y0 = F.yD(b.a), r = v => v / bm * G.D.wd * h; return b.n ? el('rect', { x: G.D.x, y: y1 + 0.5, width: r(b.n), height: y0 - y1 - 1, class: 'hist' }) + el('rect', { x: G.D.x, y: y1 + 0.5, width: r(b.lo), height: y0 - y1 - 1, class: 'hist lo', opacity: med }) : ''; })));
        const up = keys(t4, [[2.8, 0], [3.7, 0.4], [4, 0.4], [4.8, 0.9], [5.1, 0.9], [5.6, 0.975], [5.8, 0.975], [6.1, 1]]);
        out.push(F.dist({ log: true, ...PM, cuts: [0.4, 0.9, 0.975], cls: P404, upto: up, grow: seg(t4, 2.1, 2.7), op: 1 }));
        out.push(F.cap('D', '520 tuần', seg(t3, 0.1, 0.6) * hide), F.cap('D', 'Đỉnh của 10 mùa', seg(t4, 0.5, 1)), F.cap('C', G.small ? NAM : `Mùa ${NAM}`, 1), F.season({ cuts: c, ...o }));
        out.push(F.mark(c[0], `trung vị: ${f1(c[0])}`, { op: med, grow: med, ext: o.ext }));
        [[c[1], '40%', 3.6], [c[2], '90%', 4.7], [c[3], '97,5%', 5.5]].forEach(([v, p, a]) => out.push(F.mark(v, `${p}: ${f0(v)}`, { op: seg(t4, a, a + 0.3), grow: seg(t4, a, a + 0.6), ext: o.ext })));
        return out;
      }
    });
  })();

  /* ============================== MSD ============================== */
  (function () {
    const c = S.msd[i0], y = T - 1, x = C.season(y), m = C.mean(x), sd = C.sd(x), dots = x.map((v, i) => ({ v, k: i + 1, r: 2.7 })), over = C.season(T).filter(v => v > c[3]).length;
    K.flow('#viz-int-msd', {
      nam: T, vl: 170, vg: 1000, ticks: [], aria: `Cách tính ngưỡng của MSD cho mùa ${NAM}: ${c.map(f0).join(', ')} ca.`,
      steps: [
        { name: 'Lấy 52 tuần của mùa trước', d: 4.4, out: C.label(y),
          text: `MSD chỉ dùng một mùa, là mùa liền trước, nhưng lấy cả 52 tuần, kể cả những tuần ngoài mùa dịch. Các mùa trước nữa không được dùng.` },
        { name: 'Tính trung bình và độ lệch chuẩn', d: 5, out: `${f1(m)} và ${f1(sd)}`,
          text: `Trung bình của 52 tuần này là ${f1(m)} ca, độ lệch chuẩn là ${f1(sd)} ca. Những tuần không vượt quá mức trung bình thuộc mức nền.`,
          code: 'mean(mua_truoc)\nsd(mua_truoc)' },
        { name: 'Cộng 1, 3 và 5 độ lệch chuẩn', d: 4.2, out: c.slice(1).map(f0).join(' · '),
          text: `Ba ngưỡng còn lại là trung bình cộng với 1, 3 và 5 lần độ lệch chuẩn (SD). Hệ số 3 và 5 được nhóm tác giả chọn bằng cách thử trên số liệu COVID-19 ở Anh, không ứng với phân vị nào.`,
          code: 'mean(mua_truoc) +\n  c(1, 3, 5) * sd(mua_truoc)' },
        { name: `Chia mức cho mùa ${NAM}`, d: 6.8, out: `đỉnh: ${lvl(c)}`,
          text: `Mùa ${C.label(y)} có ít ca nên cả bốn ngưỡng đều thấp. Vì vậy, mùa ${NAM} có đến ${over} tuần ở mức rất cao, và đỉnh ${f0(TOP.v)} ca cao gấp ${f1(TOP.v / c[3])} lần ngưỡng cao nhất.` }],
      build(G, F) { F.set(0, 170); F.heap(dots, F.yD); },
      draw(s, F) {
        const { G } = F, t1 = s.t(0), t2 = s.t(1), t3 = s.t(2), t4 = s.t(3), vl = mix(170, 440, seg(t4, 0.1, 1.2)), out = [], bot = G.P.yB, o = last(t4, 1); F.set(0, vl);
        const z = seg(t1, 0.4, 1.6), dom = F.span(0, 10 * W, 9 * W, 10 * W, z), X = F.X(dom);
        out.push(ticks(F), F.clip('int-msd-p', PAST.map((p, i) => ((i + 1) * W < dom[0] ? '' : el('path', { class: p === y ? 'ser one' : 'ser', d: F.area(p, 1, W, k => X(i * W + k), F.yP, bot), opacity: p === y ? 1 : 0.8 })))), line(G.P.x0, bot, G.P.x1, bot, 'base'));
        out.push(F.cap('P', 'Số ca mỗi tuần của 10 mùa trước', 1 - seg(z, 0, 0.5)), F.cap('P', `Mùa ${C.label(y)}`, seg(z, 0.5, 1)), years(F, X, PAST[0], 10, 1 - seg(z, 0, 0.4), G.small ? 3 : 2), weeks(F, k => X(9 * W + k - 0.5), seg(z, 0.7, 1)));
        dots.forEach(d => { const px = X(9 * W + d.k - 0.5), py = F.yP(d.v), r = seg(t1, 1.8 + 0.035 * d.k, 2.1 + 0.035 * d.k), v = seg(t2, 0.2 + 0.012 * d.k, 1.4 + 0.012 * d.k); if (r) { out.push(F.dot(px, py, d.r * r, 'pre', v > 0 ? 0.42 : 1)); if (v > 0) out.push(fly(F, d, px, py, F.yD(d.v), v, 'pre', 1)); } });
        out.push(F.axisD(seg(t2, 0, 0.4)), F.cap('D', '52 tuần', seg(t2, 0.1, 0.6)), F.cap('C', G.small ? NAM : `Mùa ${NAM}`, 1), F.season({ cuts: c, ...o }));
        // độ lệch chuẩn là khoảng cách từ trung bình đến +1; sau đó xếp chồng lên thành bậc thang
        const xs = G.D.x + 16, y0 = F.yD(m), one = F.yD(m + sd), b1 = seg(t2, 3.1, 3.7);
        if (b1 > 0) out.push(grp({ opacity: b1 }, line(xs, y0, xs, mix(y0, one, b1), 'sdl'), el('path', { class: 'sdh', d: `M${xs - 3.4},${one + 5}L${xs},${one + 0.8}L${xs + 3.4},${one + 5}` })));
        if (b1 > 0 && t3 < 0.6) out.push(text(xs + 9, (y0 + one) / 2, '1 độ lệch chuẩn', 'ax halo', { dy: '.34em', opacity: b1 * (1 - seg(t3, 0, 0.4)) }));
        [2, 3, 4, 5].forEach(n => { const a = [0, 0, 1, 1.3, 2.2, 2.5][n], q = seg(t3, a, a + 0.35), ya = F.yD(m + (n - 1) * sd), yb = F.yD(m + n * sd); if (q > 0) out.push(line(xs, ya, xs, mix(ya, yb, q), 'sdl'), el('path', { class: 'sdh', d: `M${xs - 3.4},${yb + 5}L${xs},${yb + 0.8}L${xs + 3.4},${yb + 5}`, opacity: q })); });
        out.push(F.mark(c[0], `trung bình: ${f1(c[0])}`, { op: seg(t2, 2.1, 2.4), grow: seg(t2, 2.1, 2.7), ext: o.ext, below: G.small }));
        [[c[1], '+1 SD', 0.3], [c[2], '+3 SD', 1.7], [c[3], '+5 SD', 2.9]].forEach(([v, p, a]) => out.push(F.mark(v, `${p}: ${f0(v)}`, { op: seg(t3, a, a + 0.3), grow: seg(t3, a, a + 0.6), ext: o.ext })));
        return out;
      }
    });
  })();

  /* ============================== AEDSEO ============================== */
  (function () {
    const c = S.aed[i0], ALL = d3.range(C.Y0, T), N = ALL.length, B0 = (y, k) => (y - C.Y0) * W + k, EX = T - 2;      // EX: mùa làm ví dụ ở bước 1
    const runs = [T - 3, T - 2, T - 1].map(C.run).filter(Boolean), ny = d3.max(runs, d => d.y); runs.forEach(d => { d.w = Math.pow(0.8, ny - d.y); d.v = d.m5; d.r = 6 * Math.sqrt(d.w); });
    const rw = runs.map(d => d.w), rl = ln(runs.map(d => d.v)), RM = { m: C.wmean(rl, rw), s: C.wsd(rl, rw) };
    const tops = ALL.flatMap(y => C.top(y, 1, W, 3, c[0]).map((d, j) => ({ ...d, j }))), ty = d3.max(tops, d => d.y); tops.forEach(d => { d.w = Math.pow(0.8, ty - d.y); d.r = Math.max(0.8, 5.4 * Math.sqrt(d.w)); });
    const TM = { m: V.aed.par[0], s: V.aed.par[1] }, step = Math.pow(c[3] / c[0], 1 / 3), KE = 21, on = S.bat_dau[i0], seasons = new Set(tops.map(d => d.y)).size, pc = b => 100 * (Math.exp(b) - 1), sg = v => (v < 0 ? '−' : '') + f0(Math.abs(v));
    K.flow('#viz-int-aedseo', {
      nam: T, vl: 620, vg: 1000, ticks: [0, 200, 400, 600], aria: `Cách tính ngưỡng của AEDSEO cho mùa ${NAM}: ${c.map(f0).join(', ')} ca.`,
      steps: [
        { name: 'Tìm những tuần số ca đang tăng', d: 10.4, out: '5 tuần một',
          text: `Với mỗi tuần, AEDSEO khớp một đường cong tăng theo cấp số nhân (GLM quasi-Poisson) với số ca của 5 tuần gần nhất. Nếu khoảng tin cậy 95% của mức tăng nằm hoàn toàn phía trên 0 thì tuần đó được coi là đang tăng (<span class="k-pre">cột xanh</span>).`,
          code: 'glm(so_ca ~ tuan, family = quasipoisson)' },
        { name: 'Tính ngưỡng riêng của bệnh', d: 8.2, out: `${f0(c[0])} ca`,
          text: `AEDSEO xét 3 mùa gần nhất. Ở mỗi mùa, chọn chuỗi tuần tăng dài nhất trước đỉnh, rồi tính trung bình 5 tuần tại lúc chuỗi này bắt đầu. Ngưỡng của bệnh là phân vị 25% của phân phối log-chuẩn khớp với ba giá trị này, trong đó mùa càng gần thì trọng số càng lớn.`,
          code: 'use_prev_seasons_num = 3,\nseason_importance_decay = 0.8' },
        { name: 'Lấy ba tuần cao nhất của mỗi mùa', d: 4.4, out: `${tops.length} tuần`,
          text: `AEDSEO dùng tất cả các mùa trước, ở đây là ${N} mùa từ ${C.label(C.Y0)}. Mỗi mùa lấy tối đa 3 tuần cao nhất, với điều kiện không thấp hơn ngưỡng của bệnh. Cứ lùi lại một mùa thì trọng số, thể hiện bằng cỡ chấm, lại nhân với 0,8.`,
          code: 'n_peak = 3, decay_factor = 0.8' },
        { name: 'Tính ngưỡng cao', d: 5.2, out: `${f0(c[3])} ca`,
          text: `Khớp phân phối log-chuẩn có trọng số với các giá trị này rồi lấy phân vị 97,5%. Đây là ngưỡng giữa mức cao và mức rất cao.`,
          code: 'family = "lnorm", conf_levels = 0.975' },
        { name: 'Chia đều trên thang log', d: 4.4, out: `${f0(c[1])} và ${f0(c[2])}`,
          text: `Hai ngưỡng còn lại không phải là phân vị. Chúng chia khoảng từ ${f0(c[0])} đến ${f0(c[3])} ca thành ba phần bằng nhau trên thang log, nên mỗi ngưỡng gấp ${f1(step)} lần ngưỡng ngay dưới nó.`,
          code: 'pracma::logseq(27.3, 672.6, n = 4)' },
        { name: `Chia mức cho mùa ${NAM}`, d: 6.4, out: `đỉnh: ${lvl(c)}`,
          text: `Đỉnh ${f0(TOP.v)} ca ở mức cao. AEDSEO còn cho biết mùa dịch bắt đầu từ ${wk(on)}, là tuần đầu tiên số ca đang tăng và trung bình 5 tuần vượt ngưỡng của bệnh, sớm hơn ${S.vuot[i0] - on} tuần so với lúc số ca vượt ngưỡng dịch của MEM.` }],
      build(G, F) { F.set(1); F.heap(runs, F.yD); F.heap(tops, F.yD); },
      draw(s, F) {
        const { G } = F, t1 = s.t(0), t2 = s.t(1), t3 = s.t(2), t4 = s.t(3), t5 = s.t(4), t6 = s.t(5), o = last(t6, 0.1), out = [], bot = G.P.yB;
        const u = seg(t2, 2.9, 4.1), aux = seg(t1, 1.4, 1.9) * (1 - seg(t2, 0, 0.5)); F.set(u); F.row2 = 1 - aux; const full = [0, N * W], one = [B0(EX, 0) - 5, B0(EX, 40)], three = [B0(T - 3, 0), N * W], z1 = seg(t1, 0.2, 1.4), z2 = seg(t2, 0, 1.2), z3 = seg(t3, 0, 1.3);
        const dom = t3 > 0 ? F.span(...three, ...full, z3) : t2 > 0 ? F.span(...one, ...three, z2) : F.span(...full, ...one, z1), X = F.X(dom);
        const kf = keys(t1, [[2, 1], [3.6, 3], [6.8, 11], [9.6, KE]], flat), ki = Math.round(kf);
        // P: số ca; những tuần đang tăng được tô màu
        const inner = ALL.map((y, i) => ((i + 1) * W < dom[0] || i * W > dom[1] ? '' : el('path', { class: 'ser', d: F.area(y, 1, W, k => X(i * W + k), F.yP, bot) })));
        const keep = 1 - seg(t3, 0, 1), upw = (y, n, op) => { let d = ''; for (let k = 1; k <= n; k++) if (C.grows(y, k)) d += F.area(y, k, k, q => X(B0(y, q)), F.yP, bot); return el('path', { class: 'ser up', d, opacity: op }); };
        if (z1 > 0.5 && keep > 0) { inner.push(upw(EX, t2 > 0 ? W : t1 < 2 ? 0 : ki, keep)); const q = seg(t2, 0.9, 1.4) * keep; if (q > 0) inner.push(upw(T - 3, W, q), upw(T - 1, W, q)); }
        if (aux > 0) inner.push(el('rect', { x: X(B0(EX, kf - 5)), y: G.P.yT, width: X(5) - X(0), height: G.h, class: 'span win', opacity: aux }));
        const rq = seg(t2, 1.4, 1.9) * keep; if (rq > 0) runs.forEach(d => inner.push(el('rect', { x: X(B0(d.y, d.a - 1)), y: G.P.yT, width: X(d.n) - X(0), height: G.h, class: 'span run', opacity: rq })));
        out.push(F.grid(), F.clip('int-aed-p', inner), line(G.P.x0, bot, G.P.x1, bot, 'base'));
        const w1 = z1 * (1 - z2), w2 = z2 * (1 - z3), w3 = t1 > 0.2 && t3 <= 0 ? 1 - z1 : z3;
        out.push(F.cap('P', `Mùa ${C.label(EX)}`, seg(w1, 0.5, 1)), F.cap('P', 'Số ca mỗi tuần của 3 mùa gần nhất', seg(w2, 0.5, 1)), F.cap('P', `Số ca mỗi tuần của ${N} mùa trước`, t1 <= 0.2 && t3 <= 0 ? 1 : seg(w3, 0.5, 1)));
        if (w3 > 0.5 || t1 <= 0.2) out.push(years(F, X, C.Y0, N, t1 <= 0.2 ? 1 : seg(w3, 0.5, 1), G.small ? 10 : 5)); if (w2 > 0.5) out.push(years(F, q => X(B0(T - 3, q)), T - 3, 3, seg(w2, 0.5, 1), 1));
        if (w1 > 0.5) out.push([1, ...d3.range(13, 40, 6)].map(k => text(X(B0(EX, k - 0.5)), bot + 16, k === 1 ? 'tuần 17' : C.weekOf(k), 'ax ax-mid', { opacity: seg(w1, 0.5, 1) })));
        if (aux > 0.01) out.push(fit(F, aux, kf));
        // ba giá trị để tính ngưỡng của bệnh
        const away = 1 - seg(t3, 0, 0.6), f2 = i => seg(t2, 4.2 + 0.12 * i, 5.3 + 0.12 * i), r2 = i => seg(t2, 1.9 + 0.2 * i, 2.3 + 0.2 * i);
        if (away > 0 && t2 > 0) runs.forEach((d, i) => { const x = X(B0(d.y, d.a - 0.5)), y = F.yP(d.v), v = f2(i); out.push(F.dot(x, y, d.r * r2(i), 'mean', (v > 0 ? 0.42 : 1) * away), text(x - d.r - 4, y - 5, f0(d.v), 'lab halo tl ax-end', { opacity: r2(i) * away })); if (v > 0) out.push(fly(F, d, x, y, F.yD(d.v), v, 'mean', away)); });
        out.push(F.axisD(Math.max(seg(t2, 3.9, 4.4) * away, seg(t4, 0, 0.4))));
        out.push(F.dist({ log: true, ...RM, cuts: [0.25], cls: ['lv0', 'plain'], upto: keys(t2, [[6.1, 0], [6.8, 0.25], [7.1, 0.25], [7.5, 1]]), grow: seg(t2, 5.6, 6.1), op: away }));
        // ba tuần cao nhất của mỗi mùa, từ mùa gần nhất lùi về trước
        const p3 = d => seg(t3, 1.4 + 0.085 * (T - 1 - d.y) + 0.03 * d.j, 1.7 + 0.085 * (T - 1 - d.y) + 0.03 * d.j), f4 = d => seg(t4, 0.2 + 0.03 * (T - 1 - d.y), 1.3 + 0.03 * (T - 1 - d.y));
        if (t3 > 0) tops.slice().reverse().forEach(d => { const x = X(B0(d.y, d.k - 0.5)), y = F.yP(d.v), v = f4(d), r = p3(d); if (!r) return; out.push(F.dot(x, y, d.r * r, 'epi', v > 0 ? 0.42 : 1)); if (v > 0) out.push(fly(F, d, x, y, F.yD(d.v), v, 'epi', 1)); });
        out.push(F.dist({ log: true, ...TM, cuts: [0.975], cls: ['plain', 'lv4'], upto: keys(t4, [[2.7, 0], [3.7, 0.975], [4, 0.975], [4.3, 1]]), grow: seg(t4, 2.1, 2.7), op: 1 }));
        out.push(F.cap('D', 'Lúc bắt đầu tăng', seg(t2, 4, 4.6) * away), F.cap('D', '3 tuần cao nhất mỗi mùa', seg(t4, 0.1, 0.6)), F.cap('C', G.small ? NAM : `Mùa ${NAM}`, 1 - aux));
        out.push(F.season({ cuts: c, ...o, v: [{ k: on, t: `bắt đầu: ${wk(on)}`, op: passed(o, on) }] }).map(q => (aux > 0 ? grp({ opacity: 1 - aux }, q) : q)));
        out.push(F.mark(c[0], (G.small && t5 > 0 ? '' : 'ngưỡng của bệnh: ') + f0(c[0]), { op: seg(t2, 6.7, 7), grow: seg(t2, 6.7, 7.3), ext: o.ext }), F.mark(c[3], `97,5%: ${f0(c[3])}`, { op: seg(t4, 3.6, 3.9), grow: seg(t4, 3.6, 4.2), ext: o.ext }));
        // chia đều trên thang log
        const xs = G.D.x + 14; [0, 1, 2].forEach(n => { const a = 0.4 + 0.95 * n, q = seg(t5, a, a + 0.7), ya = F.yD(c[n]) - 1, yb = F.yD(c[n + 1]) + 1, e = mix(ya, yb, q); if (q > 0) out.push(line(xs, ya, xs, e, 'sdl'), el('path', { class: 'sdh', d: `M${xs - 3.4},${e + 5}L${xs},${e + 0.8}L${xs + 3.4},${e + 5}` }), text(xs + 7, (ya + yb) / 2, `× ${f1(step)}`, 'lab x', { dy: '.34em', opacity: seg(q, 0.5, 1) })); });
        [[c[1], 1.0], [c[2], 1.95]].forEach(([v, a]) => out.push(F.mark(v, f0(v), { op: seg(t5, a, a + 0.3), grow: seg(t5, a, a + 0.6), ext: o.ext })));
        return out;
      }
    });
    // hình phụ của bước 1: phóng to 5 tuần đang xét, với đường cong đã khớp và khoảng tin cậy của mức tăng
    function fit(F, op, kf) {
      const { G } = F, { x0, x1 } = G.R, k = Math.round(kf), a = Math.floor(kf), b = Math.min(KE, a + 1), r = kf - a, w5 = C.five(EX, k), q = C.rate(EX, k), up = C.grows(EX, k), L = x0 + 34, w = x1 - L - 8, h = G.small ? 74 : G.h * 0.6, y0 = G.yT + (G.small ? -12 : 10) + h, mx = mix(d3.max(C.five(EX, a)), d3.max(C.five(EX, b)), r) * 1.18, Y = v => y0 - v / mx * h, X = j => L + (j + 0.5) / 5 * w, out = [];
      d3.ticks(0, mx, 3).forEach(v => out.push(line(L, Y(v), x1, Y(v), v ? 'grid' : 'base'), text(L - 6, Y(v), f0(v), 'ax ax-end', { dy: '.34em' })));
      const tot = d3.sum(w5), g = d3.range(5).map(j => Math.exp(q.b * j)), A = tot / d3.sum(g), bw = w / 5 * 0.56;
      w5.forEach((v, j) => out.push(el('rect', { x: X(j) - bw / 2, y: Y(v), width: bw, height: Y(0) - Y(v), class: j === 4 && up ? 'ser up' : 'ser' }), text(X(j), y0 + 16, C.weekOf((k - 4 + j + W - 1) % W + 1), 'ax ax-mid')));
      const d = poly(d3.range(-0.35, 4.36, 0.1).map(j => [X(j), Y(A * Math.exp(q.b * j))])); out.push(el('path', { class: 'under', d }), el('path', { class: 'fitc', d }));
      // khoảng tin cậy của mức tăng mỗi tuần
      const yb = G.small ? G.yB : y0 + G.h * 0.3, S0 = v => L + (clamp(v, -20, 45) + 20) / 65 * w, lo = pc(q.lo), hi = pc(q.hi), m = pc(q.b);
      out.push(line(L, yb, x1, yb, 'base'), line(S0(0), yb - 26, S0(0), yb + 4, 'zero'), [-20, 0, 20, 40].map(v => text(S0(v), yb + 16, `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`, 'ax ax-mid')));
      out.push(line(S0(lo), yb - 13, S0(hi), yb - 13, 'ci' + (up ? ' up' : '')), el('circle', { cx: S0(m), cy: yb - 13, r: 4.6, class: 'cidot' + (up ? ' up' : '') }));
      out.push(text(x0, 14, `Mô hình khớp với 5 tuần, đến ${wk(k)}`, 'cap', G.small ? { y: G.yT - 32 } : null), text(x0, yb - (G.small ? 53 : 38), `Mức tăng mỗi tuần: ${sg(m)}%`, 'lab ' + (up ? 'tl' : '')), text(G.small ? x0 : x0 + 172, yb - 38, `khoảng tin cậy 95%: ${sg(lo)}% đến ${sg(hi)}%`, 'ax'));
      return grp({ opacity: op }, out);
    }
  })();
})(INTC, INTFLOW);
