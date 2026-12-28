/* cdc-stage.js vẽ hình trong cdc-pr.qmd. Cột trái liệt kê bảy bước của thuật toán. Bên phải là hai biểu đồ
   dùng chung trục thời gian và trục số ca:
     A (ở trên)  là chuỗi số ca ban đầu,
     B (ở dưới)  chỉ giữ lại một tuần của mỗi năm, đến bước 5 thì phóng to năm 2001.
   Nhờ dùng chung trục, mô hình được khớp ở B có thể đưa thẳng lên A mà không phải đổi tỷ lệ.
   Mỗi lần được gọi, hàm draw() vẽ lại cả hình từ trạng thái mà cdc-story.js trả về. */
(function () {
  'use strict';
  const mount = document.querySelector('#viz-cdc-pr');
  if (!mount) return;
  if (!CDC.D) { mount.textContent = 'Không có số liệu cho hình này: đoạn R ghi CDCDATA chưa chạy.'; return; }
  const { W, Y0, YA, YB, NM, LEVELS, D } = CDC, { CH, END, seg, mix, clamp, PAST } = STORY;
  const NPAST = YA - Y0;                              // 15 năm trước 2001
  const RAW = [D.q60, D.q75, D.q90], SMO = [D.s60, D.s75, D.s90];

  // số viết kiểu Việt Nam: dấu phẩy cho phần thập phân, dấu chấm cho hàng nghìn
  const num = spec => { const f = d3.format(spec); return v => f(v).replace(/[.,]/g, c => (c === '.' ? ',' : '.')); };
  const f0 = num(',.0f'), f1 = num(',.1f'), f2 = num(',.2f'), fth = v => (v >= 100 ? f0(v) : v >= 10 ? f1(v) : f2(v));
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { return false; } })();
  const sym = b => `<i class="sym">${b}</i>`, COL = ['var(--p60)', 'var(--p75)', 'var(--p90)'];

  /* ================= trạng thái ================= */
  const REST = CH[3].e - 1e-4;                        // lúc mở trang: tuần 40 năm 2001 đã khớp xong và đã nằm trong chuỗi
  let pos = REST, week = 39, shown = 39;              // week: tuần ví dụ (0 đến 51), shown: tuần đang vẽ, đuổi theo week
  let play = null, trial = null, probe = null;        // play: đang chạy, trial: { mu, th } khi tự thử, probe: tuần đang chỉ vào ở cuối
  const cache = new Map(), modelOf = i => { if (!cache.has(i)) cache.set(i, CDC.model(i)); return cache.get(i); };
  const bestTh = M => { if (!M.bad) return M.th; if (!M.ml) M.ml = CDC.thetaML(M.vals.map(o => o.v), M.mu); return M.ml; };
  let seen = false;                                   // đã xem hết bốn bước đầu: nút nên bấm tiếp là "Chạy đến năm 2024"
  const inRun = () => pos > REST + 1e-3;

  /* ================= cột trái ================= */
  const root = d3.select(mount).classed('cdc-fig', true);
  const side = root.append('div').attr('class', 'side'), stage = root.append('div').attr('class', 'stage');
  const ICON = { play: 'M3 1.8v8.4L10.2 6z', stop: 'M2.4 2H5v8H2.4zM7 2h2.6v8H7z', again: 'M6 1.6a4.4 4.4 0 1 0 4.3 5.3H8.8A3 3 0 1 1 6 3v1.7L9 2.4 6 .2z' };
  const icon = k => `<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="${ICON[k]}"/></svg>`;
  const button = (parent, cls, fn) => parent.append('button').attr('type', 'button').attr('class', cls).on('click', fn);

  const btns = side.append('div').attr('class', 'btns');
  const bWeek = button(btns, 'btn-w', () => press('week')), bRun = button(btns, 'btn-r', () => press('run'));

  const ctl = side.append('div').attr('class', 'wk');
  ctl.append('span').attr('class', 'k').text('tuần');
  const dec = button(ctl, 'step', () => pick(nowWeek() - 1)).attr('aria-label', 'tuần trước').text('−');
  const rng = ctl.append('input').attr('type', 'range').attr('class', 'rng').attr('min', 0).attr('step', 1).attr('aria-label', 'tuần đang tính ngưỡng').on('input', function () { pick(+this.value); });
  const inc = button(ctl, 'step', () => pick(nowWeek() + 1)).attr('aria-label', 'tuần sau').text('+');
  const wkv = ctl.append('span').attr('class', 'v');

  const STEPS = [
    { name: 'Lọc theo tuần', out: M => `${M.n} giá trị`,
      text: M => `Để tính ngưỡng cho tuần ${M.w} năm ${M.y}, nhóm tác giả lấy số ca tuần ${M.w} của tất cả các năm trước đó, từ năm ${Y0} đến năm ${M.y - 1}, kể cả những năm có dịch lớn. Đây là các cột màu xanh lục trong hình.`,
      code: M => `filter(df, week == <b>${M.w}</b>,\n  weekdate &lt; as.Date('<b>${M.y}</b>-01-01'))` },
    { name: 'Khớp mô hình', out: M => `${sym('μ')} ${f1(M.mu)} · ${sym('θ')} ${fth(M.th)}`,
      text: M => (M.bad
        ? `Ở tuần này, hàm <code>glm.nb</code> không hội tụ. Hàm dừng lại khi ${sym('θ')} = ${f0(M.th)}, trong khi <span class="nb">log-likelihood</span> lớn nhất ở ${sym('θ')} = ${f2(bestTh(M))}. Vì vậy, phân phối thu được hẹp hơn nhiều so với mức dao động thực tế của số ca.`
        : `Mô hình chỉ có hệ số chặn (intercept) nên đường hồi quy nằm ngang ở mức trung bình ${sym('μ')}, và số ca của các năm dao động quanh đường này. Tham số phân tán ${sym('θ')} càng nhỏ thì dao động càng mạnh. Hàm <code>glm.nb</code> tìm ${sym('μ')} và ${sym('θ')} sao cho phân phối nhị thức âm khớp nhất với ${M.n} giá trị này, tức là có <span class="nb">log-likelihood</span> lớn nhất.`),
      code: () => 'glm.nb(conf_cases ~ 1, data = ...)', inset: true },
    { name: 'Tính ba phân vị', out: M => `<span class="q60">${M.q60}</span> · <span class="q75">${M.q75}</span> · <span class="q90">${M.q90}</span>`,
      text: M => `Phân vị 75% là mức số ca mà 75% diện tích của phân phối nằm ở phía dưới và 25% nằm ở phía trên. Nói cách khác, theo mô hình này, cứ 4 năm thì có khoảng 3 năm mà số ca tuần ${M.w} không vượt quá ${M.q75}. Phân vị 60% và 90% được tính tương tự.`,
      code: M => `qnbinom(0.75, size = <b>${d3.format(M.th >= 1000 ? '.0f' : '.2f')(M.th)}</b>, mu = <b>${d3.format('.1f')(M.mu)}</b>)` },
    { name: 'Gắn vào chuỗi thời gian', out: M => `tuần ${M.w}/${M.y}`,
      text: M => `Phân phối này cho biết tuần ${M.w} năm ${M.y} có thể có bao nhiêu ca nếu năm đó giống các năm trước, nên được đặt vào đúng vị trí của tuần đó trên chuỗi số ca ban đầu. Ba chấm màu là ba phân vị vừa tính được.`,
      code: M => `bind_rows(threshold_evol, tibble(\n  year = <b>${M.y}</b>, week = <b>${M.w}</b>,\n  q60 = <b>${M.q60}</b>, q75 = <b>${M.q75}</b>, q90 = <b>${M.q90}</b>))` },
    { name: 'Lặp lại cho cả năm 2001', out: () => '52 mô hình', rule: true,
      text: () => 'Bốn bước trên được lặp lại cho cả 52 tuần của năm 2001. Vào mùa dịch, số ca của các năm trước thường cao nên phân phối nằm ở mức cao, còn ngoài mùa dịch thì nằm ở mức thấp. Vì vậy, khi nối các chấm cùng màu với nhau, ta được ba đường lên xuống theo mùa.',
      code: () => 'for (wk in 1:52) { ... }' },
    { name: 'Lặp lại đến năm 2024', out: () => '1.248 mô hình',
      text: () => 'Khi tính ngưỡng cho năm 2002, nhóm tác giả đưa thêm số ca của năm 2001 vào, nên mỗi mô hình có 16 giá trị thay vì 15. Cứ như vậy, mỗi năm lại có thêm một giá trị, và đến năm 2024 thì mỗi mô hình có 38 giá trị.',
      code: () => 'for (yr in 2001:2024)\n  for (wk in 1:52) { ... }' },
    { name: 'Làm trơn ba đường', out: () => '11 tuần', rule: true,
      text: () => 'Vì mỗi tuần được tính riêng nên ba đường còn lên xuống thất thường giữa các tuần liền nhau. Để có ba đường trơn như trong Hình 2 của bài báo, nhóm tác giả thay giá trị của mỗi tuần bằng trung bình có trọng số của 11 tuần, gồm tuần đó, 5 tuần trước và 5 tuần sau. Tuần càng gần thì trọng số càng lớn.',
      code: () => 'stats::filter(q75, c(1:6, 5:1)/36)', inset: true }];

  const algo = side.append('div').attr('class', 'algo');
  STEPS.forEach((o, c) => {
    o.box = algo.append('div').attr('class', 'st' + (o.rule ? ' rule' : ''));
    const h = button(o.box, 'st-h', () => playFrom(c, c));
    h.append('span').attr('class', 'n').text(c + 1);
    h.append('span').attr('class', 'nm').text(o.name);
    o.outEl = h.append('span').attr('class', 'out');
    const b = o.box.append('div').attr('class', 'st-b').append('div').attr('class', 'st-in');
    b.append('div').attr('class', 'st-t').text(o.name);         // tên bước, chỉ hiện trên màn hình hẹp
    o.textEl = b.append('p'); o.codeEl = b.append('pre').append('code');
    if (o.inset) o.insetEl = b.append('div').attr('class', 'inset');
  });
  const live = side.append('div').attr('class', 'sr').attr('aria-live', 'polite');
  const put = (sel, html) => { if (sel.__html !== html) { sel.__html = html; sel.html(html); } };

  /* ================= khung vẽ ================= */
  let G = null, S = null;
  const add = (p, tag, cls) => { const x = p.append(tag); if (cls) x.attr('class', cls); return x; };
  const show = (sel, on) => sel.attr('display', on ? null : 'none');

  // một mô hình: đường trung bình, phân phối nằm nghiêng, ba phân vị. Dùng cho cả A và B.
  function modelView(parent) {
    const g = add(parent, 'g'), o = { g };
    o.line = add(g, 'line', 'mu');
    o.zones = ['z0', 'z60', 'z75', 'z90'].map(z => add(g, 'path', z));
    o.out = add(g, 'path', 'curve'); o.axis = add(g, 'line', 'axis');
    o.lev = COL.map(c => add(g, 'line', 'lev').attr('stroke', c));
    o.dots = COL.map(c => add(g, 'circle', 'pt').attr('fill', c));
    o.end = add(g, 'circle', 'mudot');
    o.labs = LEVELS.map(p => add(g, 'text', 'lab halo q' + p).attr('dy', '.34em'));
    o.head = add(g, 'text', 'ax halo').text('phân vị');
    return o;
  }

  function build() {
    const w = Math.max(280, stage.node().clientWidth), small = w < 540;
    const L = small ? 28 : 40, R = small ? 92 : 158, k = small ? 0.5 : 0.84, h = 300 * k, topA = small ? 24 : 30;
    const yT = topA + h, gap = small ? 60 : 68, yB = yT + gap + h, H = yB + 24;
    G = { w, small, L, R, R2: small ? 36 : 92, k, h, topA, yT, yB, H, k2: (yB - topA) / 600, wd: small ? 34 : 82, frame: yT + (small ? 28 : 32), PW: w - L - R };
    G.bar = Math.min(small ? 9 : 19, G.PW / 16 * 0.48);
    stage.html('');
    const svg = stage.append('svg').attr('viewBox', `0 0 ${w} ${H}`).attr('width', w).attr('height', H).attr('role', 'img'), defs = svg.append('defs');
    defs.append('clipPath').attr('id', 'cdc-clip-b').append('rect').attr('x', L).attr('y', G.frame).attr('width', w - L).attr('height', yB - G.frame + 2);
    defs.append('pattern').attr('id', 'cdc-hatch').attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
      .append('line').attr('y2', 6).attr('stroke', 'var(--rule2)').attr('stroke-width', 1.6);

    S = { svg };
    S.frame = add(svg, 'rect', 'frame').attr('x', 0.5).attr('y', G.frame).attr('width', w - 1).attr('height', yB + 23 - G.frame).attr('rx', 10);
    S.lens = add(svg, 'path', 'lens');
    S.gridA = d3.range(0, 601, 100).map(v => { const g = add(svg, 'g'); return { v, g, l: add(g, 'line', v ? 'grid' : 'base'), t: add(g, 'text', 'ax ax-end').attr('x', L - 6).attr('dy', '.34em').text(v) }; });
    S.gridB = add(svg, 'g');
    d3.range(0, 301, 100).forEach(v => { const y = yB - v * k; add(S.gridB, 'line', v ? 'grid' : 'base').attr('x1', L).attr('x2', w - (small ? 4 : 10)).attr('y1', y).attr('y2', y); add(S.gridB, 'text', 'ax ax-end').attr('x', L - 6).attr('y', y).attr('dy', '.34em').text(v); });
    S.hatch = add(svg, 'rect').attr('fill', 'url(#cdc-hatch)');

    // số ca: mỗi năm một hình, vẽ theo đơn vị (tuần, ca) rồi co giãn cả nhóm bằng transform
    S.ser = add(svg, 'g');
    S.years = d3.range(Y0, YB + 1).map((y, j) => {
      let p = '', open = false;
      for (let n = 0; n < W; n++) { const v = CDC.cases(y, n + 1); if (v == null) break; if (!open) { p = `M${j * W},0`; open = true; } p += `V${v}H${j * W + n + 1}`; }
      return add(S.ser, 'path', 'ser').attr('d', open ? p + 'V0Z' : '');
    });
    S.heads = add(svg, 'path', 'head');
    const inB = add(svg, 'g').attr('clip-path', 'url(#cdc-clip-b)');
    S.bars = d3.range(NPAST).map(() => add(svg, 'rect', 'head').attr('rx', 2));
    S.trace = d3.range(W).map(() => add(inB, 'path', 'trace'));
    S.curB = COL.map(c => add(inB, 'path', 'cur').attr('stroke', c));
    S.dotB = COL.map(c => { const g = add(inB, 'g', 'pt').attr('fill', c); return d3.range(W).map(() => g.append('circle').node()); });
    S.curA = COL.map(c => add(svg, 'path', 'cur').attr('stroke', c));
    S.veil = add(svg, 'rect', 'veil');
    S.win = add(svg, 'rect', 'win');
    S.goal = [0, 1, 2].map(() => add(svg, 'line', 'goal'));
    S.mB = modelView(svg); S.mA = modelView(svg);
    S.heap = d3.range(NPAST).map(() => add(svg, 'circle', 'heap').attr('r', small ? 2.2 : 3));
    S.nums = d3.range(NPAST).map(() => add(svg, 'text', 'num halo'));
    S.muL = add(svg, 'text', 'lab halo tl');
    S.thL = add(svg, 'text', 'lab halo'); S.thW = add(svg, 'text', 'ax halo');
    S.fillL = add(svg, 'text', 'lab halo hd').attr('dy', '.34em');
    S.yearA = d3.range(Y0, YB + 1).map(y => add(svg, 'text', 'ax ax-mid').text(y)); S.now = add(svg, 'text', 'ax ax-mid on halo');
    S.yearB = d3.range(Y0, YA).map(y => add(svg, 'text', 'ax ax-mid').attr('y', yB + 16).text(y));
    S.weekB = [1, 10, 20, 30, 40, 50].map(v => ({ v, t: add(svg, 'text', 'ax ax-mid').attr('y', yB + 16).text(v === 1 ? 'tuần 1' : v) }));
    S.tip = add(svg, 'text', 'ax ax-end').attr('x', w).attr('y', 13).text(`${matchMedia('(hover: none)').matches ? 'Chạm vào' : 'Di chuột vào'} một tuần để xem lại mô hình của tuần đó`);
    S.capA = add(svg, 'text', 'cap').attr('x', 0).attr('y', small ? 11 : 13); S.capB = add(svg, 'text', 'cap').attr('x', small ? 27 : 36).attr('y', G.frame + (small ? 17 : 21));
    S.endL = LEVELS.map(p => add(svg, 'text', 'lab halo q' + p).attr('dy', '.34em').text(small ? p + '%' : `phân vị ${p}%`));
    S.note = add(svg, 'g', 'note'); S.noteP = add(S.note, 'path'); S.noteT = add(S.note, 'text', 'ax halo').text(small ? 'không hội tụ' : 'tuần 44 đến 46: glm.nb không hội tụ');
    S.tag = [1, 2, 3, 4].map(n => { const g = add(svg, 'g', 'tag'); g.append('circle').attr('r', small ? 7 : 8); g.append('text').attr('dy', '.35em').text(n); return g; });
    S.hit = add(svg, 'rect', 'hit').attr('width', w).attr('height', H);
    S.grip = add(svg, 'g', 'grip'); S.grip.append('circle').attr('r', small ? 11 : 9); S.grip.append('path').attr('d', 'M-3 -2L0 -5L3 -2M-3 2L0 5L3 2');
    bindStage(); buildInsets();
  }

  /* ================= hình dạng của phân phối ================= */
  const winOf = sd => Math.max(3, 0.36 * sd);
  function peakOf(mu, th) { const N = CDC.nb(mu, th, 330), sd = N.sd; let m = 0; for (let v = 0; v <= mu + sd; v += Math.max(0.5, sd / 40)) m = Math.max(m, N.dens(v, winOf(sd))); return m; }
  /* Bề ngang của đường cong (px) ở từng mức số ca. Đỉnh của phân phối đã khớp rộng G.wd px. Khi đang thử
     các giá trị khác của mu và theta, ref là phân phối đã khớp, nên diện tích của các đường cong bằng nhau. */
  function shape(mu, th, ref) {
    const N = CDC.nb(mu, th, 330), sd = N.sd, sc = G.wd / (ref ? peakOf(ref.mu, ref.th) : peakOf(mu, th)), cap = G.wd * 1.4, dv = clamp(sd / 36, 0.4, 2), P = [];
    for (let v = 0; v <= Math.min(300, mu + 6 * sd); v += dv) {
      let u = N.dens(v, winOf(sd)) * sc; if (u > cap) u = cap + 0.25 * G.wd * (1 - Math.exp((cap - u) / (0.25 * G.wd)));
      P.push([v, u]); if (v > mu && u < 0.4) break;
    }
    return { P, N, top: P[P.length - 1][0] };
  }
  const bis = d3.bisector(o => o[0]).left;
  const widthAt = (P, v) => { const n = bis(P, v); if (n <= 0) return P[0][1]; if (n >= P.length) return 0; const a = P[n - 1], b = P[n]; return mix(a[1], b[1], (v - a[0]) / (b[0] - a[0])); };
  const outline = (P, x, y0, k, u) => 'M' + P.map(o => `${(x + u * o[1]).toFixed(2)},${(y0 - o[0] * k).toFixed(2)}`).join('L');
  function zone(sh, x, y0, k, a, b, u) {                // phần diện tích từ mức a đến mức b
    b = Math.min(b, sh.top); if (b <= a + 1e-6) return '';
    const at = v => `${(x + u * widthAt(sh.P, v)).toFixed(2)},${(y0 - v * k).toFixed(2)}`;
    return `M${x},${(y0 - a * k).toFixed(2)}L${at(a)}` + sh.P.filter(o => o[0] > a && o[0] < b).map(o => `L${(x + u * o[1]).toFixed(2)},${(y0 - o[0] * k).toFixed(2)}`).join('') + `L${at(b)}H${x}Z`;
  }
  function dodge(a, gap, hi) {                          // tách các nhãn quá gần nhau theo chiều dọc
    a.sort((p, q) => p.y - q.y); for (let n = 1; n < a.length; n++) a[n].y = Math.max(a[n].y, a[n - 1].y + gap);
    a[a.length - 1].y = Math.min(a[a.length - 1].y, hi); for (let n = a.length - 2; n >= 0; n--) a[n].y = Math.min(a[n].y, a[n + 1].y - gap);
    return a;
  }

  /* a: { op, x, y0, k, mu, sh, q, line, lineOp, curve, fill, lev, lab, tag, pop } */
  function drawModel(o, a) {
    show(o.g, a.op > 0.01); if (a.op <= 0.01) return;
    o.g.attr('opacity', a.op);
    const { x, y0, k, sh } = a, ym = y0 - a.mu * k, B = [0, a.q[0], a.q[1], a.q[2], 1e9], filled = a.fill >= 1 ? sh.top : a.fill <= 0 ? 0 : sh.N.level(a.fill);
    o.line.attr('x1', G.L).attr('x2', mix(G.L, x, a.line)).attr('y1', ym).attr('y2', ym).attr('opacity', a.line > 0 ? a.lineOp : 0);
    o.end.attr('cx', x).attr('cy', ym).attr('r', 4 * clamp(a.line * 6 - 5, 0, 1)).attr('opacity', a.lineOp);
    o.zones.forEach((z, n) => z.attr('d', a.curve > 0 ? zone(sh, x, y0, k, Math.min(B[n], filled), Math.min(B[n + 1], filled), a.curve) : ''));
    o.out.attr('d', a.curve > 0 ? outline(sh.P, x, y0, k, a.curve) : '');
    o.axis.attr('x1', x).attr('x2', x).attr('y1', y0).attr('y2', y0 - sh.top * k * a.curve).attr('opacity', a.curve > 0 ? 1 : 0);
    const reach = G.wd + (G.small ? 3 : 6), pos3 = dodge(LEVELS.map((p, n) => ({ n, p, y: y0 - a.q[n] * k })), G.small ? 11.5 : 14, y0 - 3);
    o.lev.forEach((l, n) => l.attr('x1', x).attr('x2', x + reach * a.lev[n]).attr('y1', y0 - a.q[n] * k).attr('y2', y0 - a.q[n] * k).attr('opacity', a.lev[n] > 0 ? a.lab : 0));
    o.dots.forEach((c, n) => c.attr('cx', x).attr('cy', y0 - a.q[n] * k).attr('r', (G.small ? 2.7 : 3.6) * Math.min(1, a.pop * 4) * (1 + 0.9 * Math.sin(Math.PI * a.pop))));
    pos3.forEach(l => o.labs[l.n].attr('x', x + reach + 4).attr('y', l.y).attr('opacity', a.lab * a.lev[l.n]).text(`${l.p}%: ${f0(a.q[l.n])}`));
    o.head.attr('x', x + reach + 4 + (a.tag || 0)).attr('y', pos3[0].y - 13).attr('opacity', G.small ? 0 : a.lab * a.lev[2]);
  }

  /* ================= vẽ cả hình ================= */
  const between = (arr, r) => { const a = Math.floor(r + 1e-9), b = Math.min(arr.length - 1, a + 1), u = r - a; return u < 1e-6 ? arr[a] : mix(arr[a], arr[b], u); };
  const LT = D.theta.map(Math.log);
  // số ca của năm thứ j ở tuần r, r có thể nằm giữa hai tuần
  const valueAt = (j, r) => { const a = Math.floor(r + 1e-9), p = CDC.cases(Y0 + j, a + 1), q = a + 2 <= W ? CDC.cases(Y0 + j, a + 2) : p; return p == null ? null : mix(p, q == null ? p : q, Math.max(0, r - a)); };
  // các giá trị xếp cạnh trục của phân phối: giá trị nào chồng lên nhau thì lùi sang trái một cột
  const heaps = new Map();
  function heapOf(w) {
    const key = w + (G.small ? 's' : ''); if (heaps.has(key)) return heaps.get(key);
    const last = [], out = []; d3.range(NPAST).map(j => ({ j, y: CDC.cases(Y0 + j, w + 1) * G.k })).sort((a, b) => a.y - b.y).forEach(o => { let c = 0; while (last[c] != null && o.y - last[c] < (G.small ? 4.6 : 6.2)) c++; last[c] = o.y; out[o.j] = c; });
    heaps.set(key, out); return out;
  }

  function draw() {
    if (!G) return;
    const s = STORY.at(pos, shown), { L, k, h, yT, yB, small } = G, clean = s.clean;
    if (probe != null) Object.assign(s, { r: probe, hw: probe % W, year: CDC.at(probe).y });
    const run = s.c >= 4, i = clamp(Math.round(s.r), 0, NM - 1), M = modelOf(i), q = RAW.map(a => between(a, s.r)), mu0 = between(D.mu, s.r), th0 = Math.exp(between(LT, s.r));
    // A: nhập với B ở bước 6, rộng hết khung ở bước 7
    const PW = mix(G.PW, G.w - L - G.R2, clean), yA = mix(yT, yB, s.merge), kA = mix(k, G.k2, s.merge), topA = mix(h, 600 * G.k2, s.merge), XA = a => L + a / s.d1 * PW, px = PW / s.d1;
    // B: từ 1986 đến 2001, rồi thu lại còn năm 2001
    const span = Math.pow(PAST + W, 1 - s.zoom) * Math.pow(W, s.zoom), XB = a => L + (a - (PAST + W - span)) / span * G.PW;
    const o = { s, run, M, q, mu0, th0, PW, yA, kA, topA, XA, px, XB, clean, at: PAST + s.r + 0.5, inB: s.c < 4 || (s.c === 4 && s.zoom < 0.4) };
    drawSeries(o); drawWeeks(o); drawLines(o); drawModels(o); drawWords(o); sidebar(o);
  }

  // A: lưới, số ca, cùng một tuần ở mọi năm trước
  function drawSeries(o) {
    const { s, yA, kA, topA, XA, px, clean } = o, { L, small } = G;
    S.gridA.forEach(g => { const y = yA - g.v * kA; g.g.attr('opacity', g.v <= 300 ? 1 : seg(s.merge, 0.5, 1)); g.l.attr('x1', L).attr('x2', XA(s.d1)).attr('y1', y).attr('y2', y); g.t.attr('y', y); });
    S.ser.attr('transform', `translate(${L},${yA}) scale(${px},${-kA})`).attr('opacity', 1 - 0.4 * s.hi(0) * s.mark * (1 - clean));
    S.years.forEach((p, j) => { const y = Y0 + j; show(p, y <= s.known); p.attr('transform', y === s.known && s.grow < 1 ? `scale(1,${Math.max(0.001, s.grow)})` : null); });
    const n = s.year - Y0, added = s.c === 5 && s.grow < 1 && s.known < YB, wide = clamp(px * 3, small ? 1.4 : 1.7, 3); let dh = '';
    for (let j = 0; j < n; j++) {
      const u = j < NPAST ? s.hi(j) : added && j === n - 1 ? s.grow : 1, v = valueAt(j, s.hw); if (u <= 0.01 || v == null) continue;
      const x = XA(j * W + s.hw + 0.5), w = mix(px, wide, u);
      dh += `M${(x - w / 2).toFixed(2)},${yA}v${(-v * kA).toFixed(2)}h${w.toFixed(2)}V${yA}Z`;
    }
    S.heads.attr('d', dh).attr('opacity', (1 - clean) * s.mark);
    const a = XA((s.year - Y0) * W), b = XA((s.year - Y0 + 1) * W);
    show(S.hatch, s.c < 5 && probe == null); S.hatch.attr('x', a).attr('width', b - a).attr('y', yA - topA).attr('height', topA).attr('opacity', s.c < 4 ? 0.8 : 0.8 * (1 - s.zoom));
    // ống kính: đoạn của năm 2001 trên A ứng với cả bề ngang của B
    const lens = seg(s.zoom, 0.1, 0.7) * (1 - seg(s.merge, 0, 0.12)), x0 = Math.max(L, o.XB(PAST)), x1 = o.XB(PAST + W);
    show(S.lens, lens > 0); S.lens.attr('d', `M${a},${yA - topA}H${b}V${yA}L${x1},${G.frame}V${G.yB}H${x0}V${G.frame}L${a},${yA}Z`).attr('opacity', lens);
  }

  // B: các cột tách khỏi chuỗi, các giá trị xếp cạnh trục của phân phối
  function drawWeeks(o) {
    const { s, XB, inB, M } = o, { k, yT, yB, small } = G, fade = 1 - seg(s.zoom, 0, 0.4), fr = Math.max(0, s.drop(0) * (1 - 1.6 * s.merge)), xb = XB(o.at), c0 = heapOf(Math.floor(s.hw)), c1 = heapOf(Math.min(W - 1, Math.ceil(s.hw))), hu = s.hw - Math.floor(s.hw);
    S.frame.attr('opacity', fr); S.gridB.attr('opacity', fr); o.fr = fr; o.fade = fade; o.xb = xb;
    for (let j = 0; j < NPAST; j++) {
      const u = s.drop(j), on = inB && u > 0; show(S.bars[j], on); show(S.nums[j], on && !small && s.num > 0); const sl = s.slide(j); show(S.heap[j], on && sl > 0); if (!on) continue;
      const x = XB(j * W + s.hw + 0.5), v = valueAt(j, s.hw), w = mix(3, G.bar, s.wide), y0 = mix(yT, yB, u), seen = x > G.L - 2 ? fade : 0;
      S.bars[j].attr('x', x - w / 2).attr('width', w).attr('y', y0 - v * k).attr('height', Math.max(0.6, v * k)).attr('opacity', seen);
      S.nums[j].attr('x', x).attr('y', y0 - v * k - 5).attr('opacity', s.num * seen).text(f0(v));
      if (sl > 0) S.heap[j].attr('cx', mix(x, xb - (small ? 3.8 : 5.2) - mix(c0[j], c1[j], hu) * (small ? 4.4 : 6), sl)).attr('cy', yB - v * k).attr('opacity', fade * mix(1, 0.6, s.lift));
    }
    S.yearB.forEach((t, j) => { const x = XB(j * W + W / 2); t.attr('x', x).attr('opacity', (Y0 + j) % (small ? 5 : 2) || x < G.L ? 0 : fr * fade); });
    S.weekB.forEach(({ v, t }) => t.attr('x', XB(PAST + v - 0.5)).attr('opacity', fr * seg(s.zoom, 0.6, 1)));
  }

  // chấm và ba đường
  function curve(m, a, b, X, y0, k, sm) {              // sm: cửa sổ làm trơn đã đi đến đâu
    const val = i => { const u = sm > 0 ? clamp((sm - i - 3) / 9, 0, 1) : 0; return u <= 0 ? RAW[m][i] : SMO[m][i] == null ? null : mix(RAW[m][i], SMO[m][i], u); };
    let d = '', pen = 'M'; const put = (i, v) => { if (v == null) { pen = 'M'; return; } d += `${pen}${X(PAST + i + 0.5).toFixed(2)},${(y0 - v * k).toFixed(2)}`; pen = 'L'; }, e = Math.floor(b + 1e-9);
    for (let i = a; i <= e; i++) put(i, val(i)); if (b - e > 1e-6 && e + 1 < NM) put(b, mix(val(e), val(e + 1), b - e));
    return d;
  }
  function drawLines(o) {
    const { s, XA, XB, yA, kA, clean } = o, { k, yB, small } = G, in2001 = s.c === 4 || (s.c === 5 && s.merge < 1), to = s.link * (W - 1);
    S.trace.forEach((t, i) => { const on = in2001 && i < s.done && Math.abs(i - s.r) > 0.5; show(t, on); if (!on) return;
      if (t.__g !== G) { const m = modelOf(i); t.__g = G; t.attr('d', outline(shape(m.mu, m.th).P, 0, 0, k, 1)); }
      t.attr('transform', `translate(${XB(PAST + i + 0.5)},${yB})`).attr('opacity', mix(0.38, 0.1, s.link) * (1 - s.merge)); });
    RAW.forEach((raw, m) => {
      S.dotB[m].forEach((c, i) => { const on = in2001 && i < s.done && s.link < 1; c.setAttribute('display', on ? 'inline' : 'none'); if (!on) return; c.setAttribute('cx', XB(PAST + i + 0.5)); c.setAttribute('cy', yB - raw[i] * k); c.setAttribute('r', (small ? 2 : 2.8) * (s.link > 0 ? 1 - seg(to, i - 1, i + 3) : 1)); });
      S.curB[m].attr('d', in2001 && s.link > 0 ? curve(m, 0, to, XB, yB, k, 0) : '').attr('opacity', 1 - seg(s.merge, 0.55, 1));
      const end = !s.done ? -1 : s.c === 6 ? NM - 1 : s.c === 5 && s.grow >= 1 ? Math.max(0, s.r) : s.done - 1;
      S.curA[m].attr('d', end >= 0 ? curve(m, 0, probe != null ? NM - 1 : end, XA, yA, kA, s.smooth) : '').attr('stroke-width', s.c === 4 ? 1.1 : mix(small ? 1.3 : 1.6, small ? 1.5 : 2, clean));
    });
    show(S.veil, probe != null); if (probe != null) { const x = XA(o.at); S.veil.attr('x', x).attr('width', Math.max(0, G.w - x)).attr('y', yA - o.topA).attr('height', o.topA - 0.6); }
    show(S.win, s.sweep > 0); S.win.attr('opacity', s.sweep).attr('x', XA(PAST + s.smooth - 11)).attr('width', 11 * o.px).attr('y', yA - o.topA).attr('height', o.topA);
  }

  // mô hình: ở B khi khớp, rồi đi lên A
  function drawModels(o) {
    const { s, M, run, q, mu0, th0 } = o, { yB, k } = G, fit = s.c === 1, T = fit ? trial : null, best = bestTh(M);
    o.mu = T ? T.mu : fit ? mu0 * s.mu : mu0;
    o.th = T ? T.th : fit ? Math.exp(STORY.keys(s.thU, [[0, Math.log(6.3 * best)], [1, Math.log(0.36 * best)], [2, Math.log(th0)]], u => u)) : th0;
    const sh = shape(o.mu, o.th, fit ? { mu: mu0, th: M.bad ? best : th0 } : null), base = { mu: o.mu, sh, q, line: s.line, curve: s.curve, lev: s.lev, lineOp: 1, pop: 0 };
    drawModel(S.mB, Object.assign({}, base, { op: s.c < 1 ? 0 : (1 - seg(s.merge, 0, 0.5)) * mix(1, 0.4, s.lift * s.one), x: o.xb, y0: yB, k, fill: s.c > 2 ? 1 : s.fill, lab: 1, tag: 20 * s.one, lineOp: run ? o.fade : 1 }));
    drawModel(S.mA, Object.assign({}, base, { op: s.lift > 0 ? (probe != null ? 1 : 1 - o.clean) : 0, x: o.XA(o.at), y0: mix(yB, o.yA, s.lift), k: s.c < 4 ? k : o.kA, fill: 1, line: 1, curve: 1, lab: s.labA, lineOp: run ? 0.9 * s.mark : 1, pop: run ? 1 : s.pop }));
    o.sh = sh; o.fit = fit; o.trial = T;
  }

  // chữ trên hình
  function drawWords(o) {
    const { s, M, XA, xb, yA, kA, fit, run, clean } = o, { L, k, yB, small } = G, xa = XA(o.at), top = G.frame + (small ? 22 : 40), grip = fit && !play && s.thU > 1.99;
    S.capA.html(s.c >= 5 ? 'Số ca mỗi tuần và ba đường phân vị' : `Số ca mỗi tuần<tspan class="no"> từ năm ${Y0} đến năm ${s.known}</tspan>`);
    S.capB.attr('x', mix(small ? 27 : 36, L + 9, seg(s.zoom, 0.3, 0.5))).attr('opacity', o.fr).html(s.zoom > 0.5 ? 'Phóng to năm 2001' : `Số ca tuần ${Math.round(s.hw) + 1}<tspan class="no">${G.w < 300 ? '' : ' của từng năm'}</tspan>`);
    // tuần đang tính
    const on = s.c < 6 || probe != null, yearOnly = s.c === 5 && probe == null, half = (yearOnly ? 34 : 84) / 2, perYear = o.PW / (s.d1 / W), step = [2, 5, 10].find(n => n * perYear >= (small ? 40 : 80)) || 10;
    S.now.attr('x', clamp(xa, L + half, G.w - half)).attr('y', yA + 16).attr('opacity', on ? 1 : 0).text(yearOnly ? s.year : `tuần ${M.w}/${M.y}`);
    S.yearA.forEach((t, j) => { const y = Y0 + j, x = XA(j * W + W / 2), ok = (y % step === 0 || (y === Y0 && perYear * (step - Y0 % step) > 36)) && x < XA(s.d1) && (!on || Math.abs(x - xa) > half + 17 + (s.pop > 0 && s.one > 0 ? 15 : 0)); show(t, ok); if (ok) t.attr('x', x).attr('y', yA + 16); });
// chỗ của tuần đang tính: cùng một vị trí trên cả A và B, để trống cho đến khi có phân phối
    [[yA - G.h, yA, s.one * (1 - s.lift)], [yA + 20, G.frame, s.one * o.fr], [yB - G.h, yB, s.one * o.fr * (1 - s.curve)]].forEach(([y1, y2, op], n) => { show(S.goal[n], op > 0.01); S.goal[n].attr('x1', xa).attr('x2', xa).attr('y1', y1).attr('y2', y2).attr('opacity', op); });
    // số của bước, đặt ở chỗ tương ứng trên hình
    const tag = (n, x, y, op) => { show(S.tag[n], op > 0); if (op > 0) S.tag[n].attr('transform', `translate(${x},${y})`).attr('opacity', op).classed('on', s.c === n); }, keep = s.one, q90 = yB - o.q[2] * k;
    tag(0, small ? 15 : 22, G.frame + (small ? 13 : 16.5), keep * o.fr);
    tag(1, L + (grip ? 20 : 11), yB - o.mu * k - 11, keep * (s.c >= 1 ? s.line : 0));
    tag(2, xb + G.wd + (small ? 14 : 18), Math.min(q90, yB - (small ? 26 : 31)) - (small ? 15 : 17), keep * s.lev[2] * mix(1, 0.6, s.lift));
    tag(3, xa - half - (small ? 9 : 10), yA + 12, keep * s.pop);
    // lúc khớp
    const lx = L + (grip ? 32 : mix(5, 23, s.one)), ly = yB - o.mu * k - 6, lt = `μ = ${f1(o.mu)}`;
    show(S.muL, o.inB && s.c >= 1 && s.line > 0.3); S.muL.attr('x', lx).attr('y', ly).attr('opacity', o.fade * mix(1, 0.7, s.lift)).html(`<tspan class="it">μ</tspan>${lt.slice(1)}`);
    if (o.inB && s.c >= 1 && s.line > 0.3 && !small) S.nums.forEach(t => { if (+t.attr('x') < lx + 7 * lt.length + 8 && Math.abs(t.attr('y') - ly) < 11) t.attr('opacity', 0); });      // số nằm dưới nhãn này thì ẩn đi
    const word = o.trial ? '' : s.thU < 0.25 ? 'quá hẹp' : s.thU > 0.8 && s.thU < 1.3 ? 'quá rộng' : s.thU > 1.97 ? (M.bad ? 'không hội tụ' : 'khớp nhất') : '';
    show(S.thL, fit && s.curve > 0.6); show(S.thW, fit && s.curve > 0.6);
    S.thL.attr('x', xb + (small ? 10 : 26)).attr('y', top).html(`<tspan class="it">θ</tspan> = ${fth(o.th)}`); S.thW.attr('x', xb + (small ? 10 : 26)).attr('y', top + (small ? 13 : 17)).text(word);
    const filling = s.c === 2 && s.fill > 0.02 && s.fill < 0.9 && !LEVELS.some(p => Math.abs(s.fill - p / 100) < 0.004);
    show(S.fillL, filling); if (filling) S.fillL.attr('x', xb + G.wd + 10).attr('y', yB - o.sh.N.level(s.fill) * k).text(`${Math.round(s.fill * 100)}%`);
    // các tuần glm.nb không hội tụ
    const nt = seg(pos - CH[4].s, CH[4].d - 1.9, CH[4].d - 1.4) * (1 - seg(s.merge, 0, 0.15)); show(S.note, nt > 0);
    if (nt > 0) { const a = o.XB(PAST + 43.2), b = o.XB(PAST + 45.8), y = yB - 200 * k; S.note.attr('opacity', nt); S.noteP.attr('d', `M${a},${y + 5}V${y}H${b}V${y + 5}`); S.noteT.attr('x', b).attr('y', y - 7).attr('text-anchor', 'end'); }
    // nhãn của ba đường ở bước cuối
    const el = s.c === 6 && probe == null ? clean : 0, src = s.smooth > NM ? SMO : RAW;
    dodge(LEVELS.map((p, m) => ({ m, y: yA - src[m][NM - 1] * kA })), 14, yA - 4).forEach(l => S.endL[l.m].attr('x', XA(s.d1) + 7).attr('y', l.y).attr('opacity', el));
    show(S.grip, grip); if (grip) S.grip.attr('transform', `translate(${L},${yB - o.mu * k})`);
    show(S.tip, !small && !play && pos >= END - 1e-6 && probe == null);
    S.svg.attr('aria-label', run
      ? `Số ca mỗi tuần và ba đường phân vị 60%, 75%, 90%, tính đến tuần ${M.w} năm ${M.y}.`
      : `Biểu đồ phía trên là số ca mỗi tuần từ năm 1986 đến năm 2000. Biểu đồ phía dưới là số ca của tuần ${M.w} trong ${M.n} năm đó, cùng với đường trung bình ở mức ${f1(M.mu)} ca và phân phối nhị thức âm có phân vị 60%, 75%, 90% lần lượt là ${M.q60}, ${M.q75} và ${M.q90} ca.`);
  }

  /* ================= cập nhật cột trái ================= */
  let onStep = -1, onKey = '';
  function sidebar(o) {
    const { s, M, run } = o;
    STEPS.forEach((t, c) => { put(t.outEl, s.c >= c || (run && c < 4) ? t.out(M) : ''); t.box.classed('done', s.c > c).classed('now', s.sub === c); });
    put(STEPS[s.c].textEl, STEPS[s.c].text(M)); put(STEPS[s.c].codeEl, STEPS[s.c].code(M));
    if (s.c !== onStep) { onStep = s.c; STEPS.forEach((t, c) => { t.box.classed('on', c === onStep); t.box.select('.st-h').attr('aria-expanded', c === onStep); }); live.text(`Bước ${s.c + 1}: ${STEPS[s.c].name}.`); if (STEPS[s.c].inset && Math.abs(STEPS[s.c].insetEl.node().clientWidth - I.wide) > 2) buildInsets(); }
    if (s.c === 1) drawFitInset(M, o.mu, trial ? o.th : Math.exp(mix(Math.log(bestTh(M)), Math.log(o.th), s.thOn)), trial ? 1 : s.thOn); if (s.c === 6) drawSmoothInset(s);
    const i = nowWeek(), max = inRun() ? NM - 1 : W - 1, w = CDC.at(i);
    rng.attr('max', max).property('value', i).style('--p', (100 * i / max).toFixed(2) + '%').attr('aria-valuetext', `tuần ${w.w} năm ${w.y}`);
    dec.property('disabled', i <= 0); inc.property('disabled', i >= max); put(wkv, `${w.w}/${w.y}`);
    const a = play && play.kind === 'week' ? 'stop' : pos < REST - 1e-3 ? 'on' : '', b = play && play.kind === 'run' ? 'stop' : pos >= END - 1e-6 ? 'again' : inRun() ? 'on' : '', main = pos < END - 1e-6 && (inRun() || seen) ? 'run' : 'week', key = [a, b, main].join('|');
    if (key !== onKey) { onKey = key;
      bWeek.html(a === 'stop' ? icon('stop') + 'Dừng' : icon('play') + (a === 'on' ? 'Xem tiếp' : 'Xem từng bước')).classed('hot', a === 'stop').classed('main', main === 'week');
      bRun.html(b === 'stop' ? icon('stop') + 'Dừng' : b === 'again' ? icon('again') + 'Chạy lại' : icon('play') + (b === 'on' ? 'Chạy tiếp' : 'Chạy đến năm 2024')).classed('hot', b === 'stop').classed('main', main === 'run'); }
  }
  function nowWeek() { if (!inRun()) return week; if (probe != null) return probe; const s = STORY.at(pos, week); return s.c === 6 ? NM - 1 : clamp(s.done - 1, 0, NM - 1); }

  /* ---- log-likelihood theo mu và theo theta: khớp là tìm chỗ cao nhất ---- */
  let I = null; const TH = [0.12, 14];                  // khoảng của theta trên trục logarit
  const thX = th => clamp(Math.log(th / TH[0]) / Math.log(TH[1] / TH[0]), 0, 1), muMax = M => Math.max(20, 3 * M.mu);
  function buildInsets() {
    const wide = Math.max(230, STEPS[1].insetEl.node().clientWidth || algo.node().clientWidth - 50), pw = (wide - 27) / 2, ph = 56;
    const make = (c, H) => { const n = STEPS[c].insetEl; n.html(''); return n.append('svg').attr('viewBox', `0 0 ${wide} ${H}`).attr('width', wide).attr('height', H); };
    const svg = make(1, ph + 40); I = { wide, pw, ph };
    I.score = svg.append('text').attr('class', 'ax').attr('y', 10); I.tip = svg.append('text').attr('class', 'ax ax-end').attr('x', wide).attr('y', 10).text(wide < 262 ? 'kéo chấm để thử' : 'kéo chấm để thử giá trị khác');
    I.p = [0, 1].map(c => {
      const g = svg.append('g').attr('transform', `translate(${c * (pw + 20)},22)`), p = {};
      p.g = g; add(g, 'line', 'base').attr('x2', pw).attr('y1', ph).attr('y2', ph); p.best = add(g, 'line', 'best').attr('y2', ph); p.path = add(g, 'path', 'll'); p.dot = add(g, 'circle', 'lldot').attr('r', 5.5); p.tick = add(g, 'text', 'ax on ax-mid').attr('y', ph + 14);
      const hit = add(g, 'rect', 'hit').attr('y', -10).attr('width', pw).attr('height', ph + 28); drag(hit, ev => { const b = hit.node().getBoundingClientRect(); tryAt(c, clamp((ev.clientX - b.left) / b.width, 0, 1)); });
      return p; });
    I.sm = make(6, 98);
  }
  function drawFitInset(M, mu, th, thOn) {              // thOn: khung theta chỉ hiện khi đã bắt đầu tìm theta
    const ys = M.vals.map(v => v.v), tb = bestTh(M), best = CDC.loglik(ys, M.mu, tb), { pw, ph } = I, Y = v => clamp((best + 0.8 - v) / 23 * ph, 0, ph), mx = muMax(M), n = 60, now = CDC.loglik(ys, mu, th);
    const path = f => { let d = '', pen = 'M'; for (let j = 0; j <= n; j++) { const v = f(j / n); if (best - v > 22.2) { pen = 'M'; continue; } d += `${pen}${(j / n * pw).toFixed(1)},${Y(v).toFixed(1)}`; pen = 'L'; } return d; };
    I.p[0].path.attr('d', path(u => CDC.loglik(ys, Math.max(0.3, u * mx), th))); I.p[1].path.attr('d', path(u => CDC.loglik(ys, mu, TH[0] * Math.pow(TH[1] / TH[0], u))));
    [[mu / mx, M.mu / mx, `μ = ${f1(mu)}`], [thX(th), thX(tb), `θ = ${fth(th)}`]].forEach(([u, b, t], c) => {
      const x = clamp(u, 0, 1) * pw, p = I.p[c]; p.dot.attr('cx', x).attr('cy', Y(now)); p.best.attr('x1', b * pw).attr('x2', b * pw).attr('y1', Y(best));
      const half = p.tick.text(t).node().getComputedTextLength() / 2; p.tick.attr('x', clamp(x, half, pw + 6 - half)); });
    I.score.html(`log-likelihood <tspan class="on">${f1(now).replace('-', '−')}</tspan>`); I.tip.attr('opacity', play ? 0 : 1); I.p[1].g.attr('opacity', thOn);
  }
  function tryAt(c, u) {
    if (STORY.chapterOf(pos) !== 1) return; const M = modelOf(week); halt(); pos = CH[1].e - 1e-3;
    trial = trial || { mu: M.mu, th: M.th }; if (c) trial.th = TH[0] * Math.pow(TH[1] / TH[0], u); else trial.mu = Math.max(0.5, u * muMax(M)); snap(M); draw();
  }
  function snap(M) { if (Math.abs(trial.mu - M.mu) < 0.02 * muMax(M)) trial.mu = M.mu; if (Math.abs(Math.log(trial.th / bestTh(M))) < 0.09) trial.th = bestTh(M); }

  /* ---- cửa sổ 11 tuần: 27 tuần của năm 2010, phân vị 75% ---- */
  const WT = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  function drawSmoothInset(s) {
    const w = I.wide, n = 27, i0 = (2010 - YA) * W + 20, X = i => (i + 0.5) * w / n, raw = d3.range(n).map(i => D.q75[i0 + i]), hi = d3.max(raw) * 1.06, Y = v => 68 - v / hi * 62, c = 5 + seg(s.f, 0.4, 4.6, x => x) * (n - 11), ci = Math.round(c), g = I.sm; g.html('');
    add(g, 'rect', 'win').attr('x', X(c - 5.5)).attr('width', 11 * w / n).attr('height', 97).attr('rx', 5);
    WT.forEach((v, j) => add(g, 'rect', 'wt').attr('x', X(c - 5 + j) - w / n * 0.34).attr('width', w / n * 0.68).attr('y', 95 - v * 3.5).attr('height', v * 3.5).attr('rx', 1.2));
    add(g, 'path', 'thin').attr('d', d3.line()(raw.map((v, i) => [X(i), Y(v)]))); raw.forEach((v, i) => add(g, 'circle', 'ring').attr('cx', X(i)).attr('cy', Y(v)).attr('r', Math.abs(i - ci) <= 5 ? 2.9 : 2));
    add(g, 'path', 'cur').attr('stroke', COL[1]).attr('stroke-width', 2.2).attr('d', d3.line()(d3.range(0, ci + 1).map(i => [X(i), Y(D.s75[i0 + i])])));
    add(g, 'circle', 'pt').attr('fill', COL[1]).attr('cx', X(ci)).attr('cy', Y(D.s75[i0 + ci])).attr('r', 4.2);
  }

  /* ================= điều khiển ================= */
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; let more = false;
    if (play && play.back) {
      const u = clamp((now - play.t0) / play.ms, 0, 1); more = true;
      if (play.cut) { if (u >= 0.45) pos = play.at; S.svg.style('opacity', u < 0.45 ? 1 - u / 0.45 : (u - 0.45) / 0.55); } else pos = mix(play.from, play.at, STORY.inOut(u));
      if (u >= 1) { play.back = false; S.svg.style('opacity', null); }
    }
    else if (play) { pos = Math.min(play.to, pos + dt); if (pos >= play.to) { if (play.to === REST && play.kind === 'week') seen = true; play = null; } else more = true; }
    if (shown !== week) { shown += (week - shown) * (1 - Math.exp(-dt / 0.075)); if (Math.abs(shown - week) < 0.003) shown = week; more = true; }
    draw(); if (more) kick(); else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  // màn hình thấp: cuộn nhẹ để thấy trọn hình trước khi chạy
  function reveal() { const r = mount.getBoundingClientRect(); if (r.height + 20 <= innerHeight && (r.top < 0 || r.bottom > innerHeight)) mount.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
  // chạy từ đầu bước a đến hết bước b. Nếu hình đang ở chỗ khác thì tua nhanh về đó trước.
  function playFrom(a, b) {
    reveal();
    trial = null; probe = null; const at = CH[a].s, to = CH[b].e - (b < CH.length - 1 ? 1e-4 : 0), far = Math.abs(pos - at);
    if (reduce) { play = null; pos = to; shown = week; draw(); return; }
    play = { kind: a >= 4 ? 'run' : 'week', at, to, from: pos, back: far > 0.05, cut: far > 3 && (inRun() || a >= 4), t0: performance.now(), ms: clamp(200 + far * 14, 240, 560) }; last = 0; kick();
  }
  function goOn(kind, to) { reveal(); trial = null; probe = null; if (reduce) { pos = to; draw(); return; } play = { kind, to }; last = 0; kick(); }
  function halt() { play = null; if (S) S.svg.style('opacity', null); }
  function press(kind) {
    if (play && play.kind === kind) { halt(); draw(); }
    else if (kind === 'week') { if (pos < REST - 1e-3) goOn('week', REST); else playFrom(0, 3); }
    else if (inRun() && pos < END - 1e-6) goOn('run', END); else playFrom(4, 6);
  }
  // thanh trượt: trước vòng lặp thì chọn tuần làm ví dụ, trong vòng lặp thì tua đến tuần đó
  function pick(i) {
    halt(); trial = null; probe = null;
    if (inRun()) { pos = STORY.timeOf(clamp(i, 0, NM - 1)); draw(); return; }
    week = clamp(i, 0, W - 1); if (reduce) shown = week; pos = CH[STORY.chapterOf(pos)].e - 1e-4; kick();
  }
  function drag(sel, fn) {
    let on = false; const n = sel.node();
    sel.on('pointerdown', ev => { on = true; n.setPointerCapture(ev.pointerId); fn(ev); ev.preventDefault(); }).on('pointermove', ev => { if (on) fn(ev); }).on('pointerup pointercancel', () => { on = false; });
  }
  function bindStage() {
    const n = S.svg.node(), local = ev => { const b = n.getBoundingClientRect(); return [(ev.clientX - b.left) / b.width * G.w, (ev.clientY - b.top) / b.height * G.H]; }; let on = false;
    const weekAt = x => { const s = STORY.at(pos, shown); return Math.floor((x - G.L) / mix(G.PW, G.w - G.L - G.R2, s.clean) * s.d1); };
    // kéo ngang trên chuỗi để chọn tuần khác; ở cuối thì chỉ vào một tuần để xem lại mô hình của nó
    const choose = ev => { const a = weekAt(local(ev)[0]); if (a >= 0 && a < PAST + W) pick(a % W); };
    S.hit.on('pointerdown', ev => { if (pos >= END - 1e-6) { look(ev); return; } if (inRun() || pos < 1.2) return; on = true; choose(ev); S.hit.node().setPointerCapture(ev.pointerId); })
      .on('pointermove', ev => { if (on) choose(ev); else if (pos >= END - 1e-6 && !play) look(ev); }).on('pointerup pointercancel', () => { on = false; })
      .on('pointerleave', ev => { if (ev.pointerType === 'mouse' && probe != null) { probe = null; draw(); } });
    function look(ev) { const [x, y] = local(ev), a = weekAt(x) - PAST, was = probe; probe = a >= 0 && a < NM && y > G.topA - 6 ? a : null; if (probe !== was) draw(); }
    drag(S.grip, ev => { const M = modelOf(week); trial = trial || { mu: M.mu, th: M.th }; trial.mu = clamp((G.yB - local(ev)[1]) / G.k, 0.5, 290); snap(M); draw(); });
  }
  // phím mũi tên: bước trước, bước sau
  root.on('keydown', ev => { if (ev.target.type === 'range' || !['ArrowRight', 'ArrowLeft'].includes(ev.key)) return; const c = STORY.chapterOf(pos) + (ev.key === 'ArrowRight' ? 1 : -1); if (c >= 0 && c < CH.length) { playFrom(c, c); ev.preventDefault(); } });

  let lastW = 0; const fitWidth = () => { const w = stage.node().clientWidth; if (Math.abs(w - lastW) > 3) { lastW = w; build(); draw(); } };
  fitWidth(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fitWidth).observe(stage.node());
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(en => { if (!en[en.length - 1].isIntersecting && play) { halt(); draw(); } }).observe(mount);      // ra khỏi màn hình thì dừng
  mount.cdc = { set: (p, w) => { halt(); trial = null; probe = null; if (w != null) week = shown = w - 1; pos = p; draw(); }, get pos() { return pos; }, CH, END };          // dùng khi kiểm tra
})();
