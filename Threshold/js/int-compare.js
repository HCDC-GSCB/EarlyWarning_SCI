/* int-compare.js vẽ hình so sánh bốn phương pháp ở cuối intensity.qmd, theo cách trình bày của Hình 3 trong bài
   AEDSEO: mỗi phương pháp một ô, trục số ca là trục log, dải màu là các mức. Bên dưới là số ca của cả chuỗi, những mùa
   mà mỗi phương pháp dùng để tính ngưỡng, và mức của đỉnh trong 28 mùa. Ba phần này chung trục thời gian, mỗi mùa một cột.
   Chọn mùa nào thì cả hình vẽ cho mùa đó. Mọi ngưỡng lấy từ INTDATA.ss. */
(function (C, K) {
  'use strict';
  const mount = document.querySelector('#viz-int-compare'); if (!mount) return;
  const { W, S, LV, Y0 } = C, { f0, el, grp, line, text, poly, seg, mix, clamp, add, icon } = K;
  const M = [{ k: 'aed', name: 'AEDSEO', w: 57 }, { k: 'msd', name: 'MSD', w: 32 }, { k: 'mem', name: 'MEM', w: 34 }, { k: 'acm', name: 'WHO-ACM', w: 77 }], N = S.nam.length, VG = 2000;
  const PK = S.nam.map(C.peak), cuts = (m, i) => { const c = S[m][i]; return c[0] == null ? null : c.map(v => Math.max(v, c[0])); };
  M.forEach(m => { m.c = S.nam.map((_, i) => cuts(m.k, i)); m.lv = S.nam.map((_, i) => (m.c[i] ? C.level(PK[i].v, m.c[i]) : null)); });
  const when = { aed: { k: S.bat_dau, t: 'bắt đầu mùa dịch', s: 'bắt đầu' }, mem: { k: S.vuot, t: 'vượt ngưỡng dịch', s: 'vượt ngưỡng' } };

  // cả chuỗi: mùa thứ j tính từ 0, mùa đầu tiên được chia mức là mùa thứ N0
  const NA = C.D.ca.length, N0 = S.nam[0] - Y0, ALL = d3.range(NA).map(j => C.peak(Y0 + j));
  const RK = S.nam.map((_, i) => ({ n: N0 + i, lo: ALL.slice(0, N0 + i).filter(p => p.v < PK[i].v).length }));
  const rank = i => (RK[i].lo === RK[i].n ? `cao hơn cả ${RK[i].n} mùa trước` : RK[i].lo ? `cao hơn ${RK[i].lo} trong ${RK[i].n} mùa trước` : `thấp hơn cả ${RK[i].n} mùa trước`);
  // trọng số của từng mùa trước khi tính ngưỡng cho mùa thứ i, bằng 0 nếu mùa đó không được dùng
  const last10 = i => j => (j >= N0 + i - 10 && j < N0 + i ? 1 : 0);
  const USE = {
    msd: i => j => (j === N0 + i - 1 ? 1 : 0), mem: last10, acm: last10,
    // AEDSEO chỉ lấy những tuần không thấp hơn ngưỡng của bệnh, nên mùa không có tuần nào như vậy thì không được dùng
    aed: i => { const c = S.aed[i][0]; if (c == null) return () => 0; const ok = j => j < N0 + i && ALL[j].v >= c; let e = N0 + i - 1; while (e >= 0 && !ok(e)) e--; return j => (ok(j) ? Math.pow(0.8, e - j) : 0); }
  };
  M.forEach(m => { m.u = S.nam.map((_, i) => d3.range(NA).map(USE[m.k](i))); m.n = m.u.map(u => u.filter(v => v > 0).length); });
  let at = S.nam.indexOf(C.V.nam), shown = at, G = null, raf = 0, last = 0, run = null;

  const root = d3.select(mount).classed('cdc-fig', true).classed('sub', true).classed('int-fig', true).classed('int-cmp', true);
  const hd = add(root, 'div', 'hd'), tt = add(hd, 'div', 'tt').attr('role', 'heading').attr('aria-level', 3), pill = add(hd, 'div', 'pill').attr('aria-live', 'polite');
  const ctl = add(root, 'div', 'ctl'), go = add(ctl, 'button', 'go main').attr('type', 'button').on('click', press);
  const wk = add(ctl, 'div', 'wk'); add(wk, 'span', 'k').text('mùa');
  const dec = add(wk, 'button', 'step').attr('type', 'button').attr('aria-label', 'mùa trước').text('−').on('click', () => pick(at - 1));
  const rng = add(wk, 'input', 'rng').attr('type', 'range').attr('min', 0).attr('max', N - 1).attr('step', 1).attr('aria-label', 'mùa đang xem').on('input', function () { pick(+this.value); });
  const inc = add(wk, 'button', 'step').attr('type', 'button').attr('aria-label', 'mùa sau').text('+').on('click', () => pick(at + 1)), val = add(wk, 'span', 'v');
  const box = add(root, 'div', 'stage');
  const lg = add(root, 'div', 'lg'); LV.forEach((s, i) => { const o = add(lg, 'span'); add(o, 'i', 'lv' + i); o.append('span').text(s); }); { const o = add(lg, 'span'); add(o, 'i', 'none'); o.append('span').text('không tính được'); }
  let svg = null, back = null, fore = null, cut = null;

  const VS = 600, HATCH = '<pattern id="int-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><line y2="6" stroke="#cfe0f2" stroke-width="2.4"/></pattern>';
  function build(w) {
    const small = w < 760, cols = small ? 2 : 4, L = small ? 34 : 40, gap = small ? 12 : 20, pw = (w - L - gap * (cols - 1) - 2) / cols, ph = small ? 180 : 240, top = small ? 64 : 48, step = ph + top + 26;
    G = { w, small, cols, L, gap, pw, ph, top, step }; const y0 = Math.ceil(4 / cols) * step + (small ? 16 : 20);
    G.lab = small ? 68 : 132; G.cw = (w - G.lab - 2) / NA; G.x = j => G.lab + j * G.cw;
    G.cap = y0; G.sT = y0 + (small ? 32 : 18); G.sB = G.sT + (small ? 92 : 122); G.sy = v => G.sB - (G.sB - G.sT) * v / VS;      // số ca của cả chuỗi
    G.uT = G.sB + (small ? 44 : 46); G.uh = small ? 10 : 11; G.up = small ? 14 : 15; G.uy = n => G.uT + 9 + n * G.up;               // những mùa được dùng
    G.ch = small ? 16 : 18; G.rT = G.uy(4) + 20; G.ry = n => G.rT + 10 + n * (G.ch + 3); G.H = G.ry(4) + 18; G.key = !small && N0 * G.cw >= 245; lg.style('display', G.key ? 'none' : null);                         // mức của đỉnh
    const pts = []; for (let j = 0; j < NA; j++) C.season(Y0 + j).forEach((v, k) => pts.push([G.x(j) + (k + 0.5) / W * G.cw, G.sy(v)]));
    const d = poly(pts) + `L${G.x(NA).toFixed(2)},${G.sB}L${G.lab},${G.sB}Z`, clip = k => `<clipPath id="int-c-${k}"><rect y="${G.sT - 20}" height="${G.sB - G.sT + 20}"/></clipPath>`;
    box.html(''); svg = add(box, 'svg').attr('viewBox', `0 0 ${w} ${G.H}`).attr('width', w).attr('height', G.H).attr('role', 'img');
    svg.node().innerHTML = `<defs>${HATCH}${['past', 'over', 'on', 'next'].map(clip).join('')}</defs><g></g>` + ['past', 'over', 'on', 'next'].map(k => `<path d="${d}" class="cs ${k}" clip-path="url(#int-c-${k})"/>`).join('') + '<g></g>';
    const gs = svg.node().querySelectorAll(':scope > g'); back = gs[0]; fore = gs[1]; cut = {}; ['past', 'over', 'on', 'next'].forEach(k => { cut[k] = svg.node().querySelector(`#int-c-${k} rect`); });
    const hit = ev => { const b = svg.node().getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * w, y = (ev.clientY - b.top) / b.height * G.H, i = Math.floor((x - G.lab) / G.cw) - N0; return y > G.sT - 6 && x > G.lab && i >= 0 && i < N ? i : null; };
    svg.on('click', ev => { const i = hit(ev); if (i != null) pick(i); }); svg.on('pointermove', ev => svg.style('cursor', hit(ev) != null ? 'pointer' : null));
    draw();
  }

  // ngưỡng dưới 10 ca và trung vị lẻ nửa ca thì viết thêm một chữ số thập phân
  const fv = v => (v < 9.95 || (v % 1 && Math.abs(v * 2 % 1) < 1e-9) ? K.f1(v) : f0(v)), lg10 = v => (v > 1 ? Math.log(v) : 0);
  function draw() {
    if (!G) return; const a = Math.floor(shown + 1e-6), b = Math.min(N - 1, a + 1), r = clamp(shown - a, 0, 1), near = Math.round(shown), still = r < 0.02 || r > 0.98, out = [], ya = C.season(S.nam[a]), yb = C.season(S.nam[b]), u = K.inOut(r);
    M.forEach((m, n) => {
      const cx = G.L + (n % G.cols) * (G.pw + G.gap), oy = Math.floor(n / G.cols) * G.step, yT = oy + G.top, yB = yT + G.ph, x1 = cx + G.pw, Y = v => yB - G.ph * v / Math.log(VG), X = k => cx + (k - 0.5) / W * G.pw;
      const pts = ya.map((v, i) => [X(i + 1), Y(mix(lg10(v), lg10(yb[i]), u))]), ca = m.c[a], cb = m.c[b], have = ca && cb ? 1 : ca ? 1 - u : cb ? u : 0, cc = (ca || cb) && (ca && cb ? ca.map((v, i) => mix(lg10(v), lg10(cb[i]), u)) : (ca || cb).map(lg10));
      out.push(el('rect', { x: cx, y: yT, width: G.pw, height: G.ph, class: 'frame' }));
      if (have < 1) out.push(grp({ opacity: 1 - have }, el('rect', { x: cx, y: yT, width: G.pw, height: G.ph, fill: 'url(#int-hatch)' }), text((cx + x1) / 2, yT + 26, G.small ? 'không tính được' : 'không tính được ngưỡng', 'lab halo ax-mid')));
      const ys = cc && [yB, ...cc.map(v => clamp(Y(v), yT, yB)), yT];
      if (cc) out.push(grp({ opacity: have }, LV.map((_, i) => (ys[i] - ys[i + 1] < 0.15 ? '' : el('rect', { x: cx, y: ys[i + 1], width: G.pw, height: ys[i] - ys[i + 1], class: 'lv' + i })))));
      [1, 10, 100, 1000].forEach(v => { if (n % G.cols === 0) out.push(text(G.L - 6, Y(Math.log(v)), f0(v), 'ax ax-end', { dy: '.34em' })); out.push(line(cx, Y(Math.log(v)), x1, Y(Math.log(v)), v > 1 ? 'grid' : 'base')); });
      // thời điểm bắt đầu mùa dịch (AEDSEO) hoặc vượt ngưỡng dịch (MEM)
      const q = when[m.k], ka = q && q.k[a], kb = q && q.k[b], kv = !q ? null : ka != null && kb != null ? mix(ka, kb, u) : r < 0.5 ? ka : kb;
      if (kv != null) { const x = X(kv) - G.pw / W / 2, s = `${G.small ? q.s : q.t}: tuần ${C.weekOf(q.k[near])}`, half = s.length * 3.05; out.push(grp({ opacity: ka != null && kb != null ? 1 : r < 0.5 ? 1 - 2 * r : 2 * r - 1 }, line(x, yT - 4, x, yB, 'when'), text(clamp(x, cx + half, x1 - half), yT - 9, s, 'ax ax-mid on'))); }
      const d = poly(pts); out.push(el('path', { d, class: 'under' }), el('path', { d, class: 'now' }));
      if (cc) {                                          // tên mức, và số ca của từng ngưỡng ở mép phải
        const op = have * (still ? 1 : 0.0), c = m.c[near]; if (op > 0 && c) { const yy = [yB, ...c.map(v => clamp(Y(lg10(v)), yT, yB)), yT], vals = c.map((v, i) => ({ v: fv(v), y: yy[i + 1], i })).filter((p, i) => i === 0 || c[i] > c[i - 1] + 1e-9); let prev = 1e9; const vt = vals.map(p => { if (prev - p.y < 11 || p.y < yT + 13) return ''; prev = p.y; const w = p.v.length * 6.4; if (K.crosses(pts, x1 - w - 7, x1 - 2, p.y - 13, p.y - 2)) return ''; return text(x1 - 4, p.y - 3.5, p.v, 'val ax-end' + (p.i >= 3 ? ' on4' : '')); });
          out.push(vt, K.spots(pts, { x0: cx, x1: x1 - 34, v: q && q.k[near] != null ? X(q.k[near]) - G.pw / W / 2 : null }, yy, 10.4).map(p => (p ? text(p.x, p.y, LV[p.i], `lab in${p.i}` + (G.small || yy[p.i] - yy[p.i + 1] < 12.5 ? ' sm' : ' md') + (p.right ? ' ax-end' : ''), { dy: '.34em' }) : ''))); } }
      const p = PK[near]; if (still) out.push(el('circle', { cx: X(p.k), cy: Y(lg10(p.v)), r: 3.6, class: 'nowdot' }));
      const lv = m.lv[near]; out.push(text(cx, oy + 16, m.name, 'cap'), lv == null ? '' : grp({ transform: G.small ? `translate(${cx},${oy + 32})` : `translate(${cx + m.w + 9},${oy + 11.5})` }, el('rect', { x: 0, y: -9.5, width: LV[lv].length * 6.7 + 16, height: 19, rx: 9.5, class: 'lv' + lv + ' chip' }), text(8, 0, LV[lv], 'lab md in' + lv, { dy: '.35em' })));
      const tx = G.pw < 240 ? [1, 27, 44] : [1, 14, 27, 40]; tx.forEach(k => out.push(text(k === 1 ? cx : X(k), yB + 16, k === 1 ? 'tuần 17' : C.weekOf(k), k === 1 ? 'ax' : 'ax ax-mid')));
    });
    whole(out, a, b, u, near);
    fore.innerHTML = out.flat(4).join('');
    svg.attr('aria-label', `Mùa ${C.label(S.nam[near])}, đỉnh ${f0(PK[near].v)} ca, ${rank(near)}. ` + M.map(m => `${m.name}: ${m.lv[near] == null ? 'không tính được' : LV[m.lv[near]]}`).join('; ') + '.');
    words(near);
  }

  /* ---- cả chuỗi số ca, những mùa được dùng và mức của đỉnh, mỗi mùa một cột ---- */
  function whole(out, a, b, u, near) {
    const X = G.x, sx = X(N0 + mix(a, b, u)), v = mix(PK[a].v, PK[b].v, u), yv = G.sy(v), jn = N0 + near, mid = G.cw / 2;
    const note = (x, w, y, s) => (G.small || (sx < x + w + 4 && sx + G.cw > x - 4) ? '' : text(x, y, s, 'ax'));      // chú thích sau tên phần, bỏ đi khi khung của mùa đang xem đè lên
    const win = (k, x, w, y, h) => { const c = cut[k]; c.setAttribute('x', x.toFixed(2)); c.setAttribute('width', Math.max(0, w).toFixed(2)); if (y != null) { c.setAttribute('y', y.toFixed(2)); c.setAttribute('height', Math.max(0, h).toFixed(2)); } };
    win('past', G.lab, sx - G.lab); win('over', G.lab, sx - G.lab, G.sT - 20, yv - G.sT + 20); win('on', sx, G.cw); win('next', sx + G.cw, X(NA) - sx - G.cw);
    back.innerHTML = [el('rect', { x: sx - 0.5, y: G.sT - 8, width: G.cw + 1, height: G.ry(4) - G.sT + 9, rx: 5, class: 'sel' }), [200, 400].map(t => line(G.lab, G.sy(t), X(NA), G.sy(t), 'grid'))].flat(2).join('');
    // số ca
    out.push(text(0, G.cap, 'Số ca mỗi tuần của cả 38 mùa', 'cap'), text(G.small ? 0 : G.w - 2, G.cap + (G.small ? 17 : 0), `đỉnh ${G.w < 300 ? 'này' : 'mùa ' + C.label(S.nam[near])} ${rank(near)}`, 'lab tgt' + (G.small ? '' : ' ax-end')));
    [0, 200, 400].forEach(t => out.push(text(G.lab - 7, G.sy(t), t, 'ax ax-end', { dy: '.34em' }))); out.push(line(G.lab, G.sB, X(NA), G.sB, 'base'), line(G.lab, yv, sx + mid, yv, 'lvl'));
    const lab = d3.range(jn + 1).map(j => ({ j, v: ALL[j].v, x: G.small ? X(j) + (ALL[j].k - 0.5) / W * G.cw : X(j) + mid })), put = []; lab.sort((p, q) => (q.j === jn) - (p.j === jn) || q.v - p.v);
    lab.forEach(p => {
      p.y = G.sy(p.v) - 5; if (p.j !== jn) { if (p.v < PK[near].v && yv > p.y - 11 && yv < p.y + 2) return; if (G.small && (p.v < PK[near].v || ALL.some((q, j) => j < jn && Math.abs(j - p.j) < 3 && q.v > p.v))) return; if (G.small) p.x = Math.min(p.x, X(jn) - 13); }
      if (put.every(q => Math.abs(q.x - p.x) >= (G.small ? 25 : 21) || Math.abs(q.y - p.y) >= 13)) put.push(p);
    });
    put.forEach(p => out.push(text(Math.min(p.x, G.w - 11), p.y, f0(p.v), 'ax ax-mid halo' + (p.j === jn ? ' on' : p.v > PK[near].v ? ' hi' : ''))));
    // những mùa được dùng để tính ngưỡng
    out.push(text(0, G.uT, 'Mùa được dùng để tính ngưỡng', 'cap halo'), note(214, 142, G.uT, 'cột thấp là trọng số nhỏ'));
    M.forEach((m, n) => { const y = G.uy(n) + G.uh, ua = m.u[a], ub = m.u[b]; out.push(text(0, y - G.uh / 2, m.name, 'ax strong', { dy: '.35em' }), m.n[near] ? (G.small ? '' : text(G.lab - 10, y - G.uh / 2, `${m.n[near]} mùa`, 'ax ax-end', { dy: '.35em' })) : text(G.lab + 3, y - G.uh / 2, 'không tính được ngưỡng', 'ax', { dy: '.35em' }), m.n[near] ? line(G.lab, y, X(NA), y, 'rail') : '');
      for (let j = 0; j < NA; j++) { const h = mix(ua[j], ub[j], u); if (h > 0) out.push(el('rect', { x: X(j) + 1.2, y: y - Math.max(1.6, h * G.uh), width: G.cw - 2.4, height: Math.max(1.6, h * G.uh), rx: Math.min(1.5, h * 3), class: 'use' })); } });
    // mức của đỉnh trong 28 mùa
    out.push(text(0, G.rT, 'Mức của đỉnh trong từng mùa', 'cap halo'), note(206, 158, G.rT, 'từ mùa có đủ 10 mùa trước'));
    // mười mùa đầu chưa được chia mức, nên trên màn hình rộng thì chú giải nằm ở khoảng trống này
    if (G.key) [...LV, 'không tính được'].forEach((s, i) => { const x = G.lab + 6 + 122 * (i > 2), y = G.ry(0) + 15 + (i % 3) * 25; out.push(el('rect', { x, y: y - 6, width: 12, height: 12, rx: 3, class: 'cell' + (i < 5 ? ' lv' + i : ''), fill: i < 5 ? null : 'url(#int-hatch)' }), text(x + 19, y, s, 'ax key', { dy: '.35em' })); });
    M.forEach((m, n) => { const y = G.ry(n); out.push(text(0, y + G.ch / 2, m.name, 'ax strong', { dy: '.35em' })); m.lv.forEach((c, i) => out.push(el('rect', { x: X(N0 + i) + 1.2, y, width: G.cw - 2.4, height: G.ch, rx: 2.5, class: c == null ? null : 'cell lv' + c, fill: c == null ? 'url(#int-hatch)' : null }))); });
    const every = Math.ceil((G.small ? 38 : 42) / G.cw), tx = clamp(sx + mid, G.lab + 20, G.w - 20);
    [G.sB + 17, G.ry(4) + 13].forEach((yl, i) => { for (let j = 0; j < NA; j++) if ((j - N0) % every === 0 && Math.abs(X(j) + mid - tx) >= 40) out.push(text(X(j) + mid, yl, C.label(Y0 + j).slice(2), 'ax ax-mid'));
      if (!i) out.push(el('rect', { x: tx - 20, y: yl - 12.5, width: 40, height: 17, rx: 8.5, class: 'tab' })); out.push(text(tx, yl, C.label(S.nam[near]).slice(2), 'ax ax-mid ' + (i ? 'on' : 'intab'))); });
  }
  let said = -1;
  function words(i) {
    if (i !== said) { said = i; const y = S.nam[i], p = PK[i]; tt.text(`So sánh bốn phương pháp, mùa ${C.label(y)}`); pill.text(`đỉnh ${f0(p.v)} ca, tuần ${C.weekOf(p.k)} năm ${C.yearOf(y, p.k)}`); val.text(C.label(y)); rng.property('value', i).style('--p', (100 * i / (N - 1)).toFixed(2) + '%').attr('aria-valuetext', `mùa ${C.label(y)}`); dec.property('disabled', i <= 0); inc.property('disabled', i >= N - 1); }
    const f = run ? 'stop' : 'play'; if (go.attr('data-f') !== f) { go.attr('data-f', f).html(icon(f) + (run ? 'Dừng' : `Chạy qua ${N} mùa`)).classed('hot', !!run); }
  }

  function frame(now) {
    raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; let more = false;
    if (run) { run.t += dt; const HOLD = 0.55, MOVE = 0.45, n = Math.floor(run.t / (HOLD + MOVE)), f = run.t - n * (HOLD + MOVE), i = run.i + n; shown = Math.min(N - 1, i + clamp((f - HOLD) / MOVE, 0, 1)); at = Math.round(shown); if (shown >= N - 1) { at = shown = N - 1; run = null; } else more = true; }
    else if (shown !== at) { const d = at - shown; shown = Math.abs(d) < 0.012 ? at : shown + d * (1 - Math.exp(-dt / 0.09)); more = shown !== at; }
    draw(); if (more) kick(); else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  // mùa ở xa thì chuyển thẳng, không lướt qua các mùa ở giữa
  function pick(i) { run = null; i = clamp(Math.round(i), 0, N - 1); if (K.reduce || Math.abs(i - shown) > 1.6) shown = K.reduce ? i : i + (i > shown ? -1 : 1); at = i; last = 0; kick(); }
  function press() { if (run) { run = null; at = Math.round(shown); kick(); return; } if (K.reduce) { pick(at >= N - 1 ? 0 : at + 1); return; } const i = at >= N - 1 ? 0 : at; at = shown = i; run = { i, t: 0 }; last = 0; kick(); }
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(en => { if (run && !en[en.length - 1].isIntersecting) { run = null; at = Math.round(shown); kick(); } }).observe(mount);
  K.sized(box, build); mount.__fig = { set: v => { run = null; at = shown = v; draw(); }, M, PK, RK, ALL };
})(INTC, INTFLOW);
