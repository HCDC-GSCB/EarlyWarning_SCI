/* cdc-story.js quy định thứ tự và thời gian của từng bước trong hình của cdc-pr.qmd, không vẽ gì.
   Trạng thái của hình chỉ phụ thuộc vào pos, tức là số giây tính từ lúc bắt đầu. Hàm at(pos, e) đổi pos
   thành trạng thái, ví dụ đang tính tuần nào, các cột đã tách ra đến đâu và đường nào đã hiện. Nhờ vậy,
   có thể dừng, tua lại hoặc nhảy đến bất kỳ thời điểm nào mà hình vẫn đúng.
   Tham số e là tuần đang được chọn làm ví dụ, từ 0 đến 51. */
const STORY = (function (C) {
  'use strict';
  const { W, Y0, YA, YB, NM } = C, PAST = (YA - Y0) * W;                   // PAST: số tuần từ 1986 đến hết năm 2000
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
  const inOut = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), line = u => u;
  const seg = (t, a, b, ez) => (ez || inOut)(clamp((t - a) / (b - a), 0, 1));          // 0 trước a, 1 sau b
  function keys(t, K, ez) {                                                 // đi qua các mốc [thời điểm, giá trị]
    if (t <= K[0][0]) return K[0][1];
    for (let n = 1; n < K.length; n++) if (t < K[n][0]) return mix(K[n - 1][1], K[n][1], (ez || inOut)((t - K[n - 1][0]) / (K[n][0] - K[n - 1][0])));
    return K[K.length - 1][1];
  }

  /* ---- 52 tuần của năm 2001: ba tuần đầu chậm để thấy từng việc, sau đó nhanh dần ---- */
  const wkDur = k => (k < 3 ? [1.5, 1.2, 0.9][k] : k < 10 ? mix(0.5, 0.14, (k - 3) / 7) : 0.115);
  const wkMove = k => (k < 3 ? 0.42 : k < 10 ? mix(0.5, 1, (k - 3) / 7) : 1);               // phần thời gian dùng để chuyển sang tuần k
  const WK = []; let acc = 1.7;                                              // 1.7 giây đầu: phóng to năm 2001
  for (let k = 0; k < W; k++) { WK.push({ s: acc, d: wkDur(k), m: k ? wkDur(k) * wkMove(k) : 0 }); acc += wkDur(k); }
  const LINK = [acc + 0.25, acc + 1.75], D5 = acc + 3.6;

  /* ---- các năm 2002 đến 2024: đầu mỗi năm thêm số ca của năm trước, rồi chạy 52 tuần ---- */
  const YR = []; acc = 1.7;                                                  // 1.7 giây đầu: nhập hai biểu đồ làm một
  for (let y = YA + 1; y <= YB; y++) { const n = y - YA, g = n < 3 ? 0.5 : 0.26, r = n < 4 ? [0, 2.4, 1.6, 1.1][n] : mix(0.8, 0.45, (n - 4) / 19); YR.push({ y, s: acc, g, r }); acc += g + r; }
  const LAST = [acc + 0.1, acc + 0.6], D6 = acc + 1.8;

  const CH = [4.2, 10, 5.4, 4, D5, D6, 6.2].map((d, c) => ({ c, d }));
  let t0 = 0; CH.forEach(o => { o.s = t0; t0 += o.d; o.e = t0; });
  const END = t0, chapterOf = pos => { const c = CH.findIndex(o => pos < o.e); return c < 0 ? CH.length - 1 : c; };

  function at(pos, e) {
    const t = c => pos - CH[c].s, a = t(0), b = t(1), p = t(2), l = t(3), n = t(4), d = t(5), f = t(6), N = YA - Y0;
    const s = { pos, c: chapterOf(pos), r: e, hw: e, year: YA, d1: PAST + W, known: YA - 1, grow: 1, done: 0, link: 0, sub: null };
    // 1. lọc
    s.hi = j => seg(a, 0.3 + 0.03 * j, 0.7 + 0.03 * j);
    s.drop = j => seg(a, 1.3 + 0.035 * j, 2.5 + 0.035 * j);
    s.wide = seg(a, 2.9, 3.4); s.num = seg(a, 3.1, 3.6);
    // 2. khớp: mức trung bình đi qua hai mức thử rồi dừng, sau đó đến độ rộng của phân phối. mu và th là số lần của kết quả
    s.line = seg(b, 0.1, 0.9); s.mu = keys(b, [[0.9, 2.1], [2.2, 0.45], [3.4, 1]]);
    s.slide = j => seg(b, 3.7 + 0.04 * j, 4.6 + 0.04 * j);
    s.curve = seg(b, 5.1, 5.7); s.thU = keys(b, [[6.2, 0], [7.5, 1], [7.7, 1], [8.9, 2]]);   // 0: quá hẹp, 1: quá rộng, 2: kết quả
    s.thOn = seg(b, 5.1, 5.7);                                                 // trước đó mới tìm mu, chưa xét đến theta
    // 3. phân vị
    s.fill = keys(p, [[0.2, 0], [1.5, 0.6], [1.9, 0.6], [2.6, 0.75], [3, 0.75], [3.6, 0.9], [3.9, 0.9], [4.3, 1]]);
    s.lev = [seg(p, 1.4, 1.8), seg(p, 2.5, 2.9), seg(p, 3.5, 3.9)];
    // 4. gắn vào chuỗi
    s.lift = seg(l, 0.3, 1.9); s.pop = seg(l, 1.9, 2.4);
    // 5. cả năm 2001
    s.zoom = seg(n, 0, 1.5) * (1 - seg(d, 0, 1.5)); s.merge = seg(d, 0, 1.5);
    s.one = 1 - seg(n, 0, 0.5);                                                // 1 khi còn nói về một tuần, 0 khi đã vào vòng lặp
    s.labA = Math.max(s.one, seg(d, 0.2, 1));
    if (n > 0) {
      s.r = mix(e, 0, seg(n, 0.15, 1.5));
      for (let k = 0; k < W; k++) { const o = WK[k]; if (n < o.s) break;
        if (k) s.r = k - 1 + (k < 10 ? seg(n, o.s, o.s + o.m) : seg(n, o.s, o.s + o.d, line));
        if (k < 3 && n < o.s + o.d) s.sub = Math.min(3, Math.floor((n - o.s) / o.d * 4));
        if (n >= o.s + (k < 3 ? 0.78 * o.d : k < 10 ? Math.max(o.m, 0.6 * o.d) : 0.9 * o.d)) s.done = k + 1; }
      s.hw = s.r; s.link = seg(n, LINK[0], LINK[1]);
    }
    // 6. từ 2002 đến 2024. Sang năm 2003 hình chạy nhanh, nên các cột của tuần đang tính và đường trung bình được ẩn đi cho dễ nhìn
    s.mark = 1 - seg(d, YR[1].s, YR[1].s + 0.9);
    if (d > 0) {
      s.done = W; s.r = s.hw = W - 1; s.known = YA - 1;
      for (const o of YR) { if (d < o.s) break;
        const k = (o.y - YA) * W, g = seg(d, o.s, o.s + o.g), u = seg(d, o.s + o.g, o.s + o.g + o.r, line);
        s.year = o.y; s.known = o.y - 1; s.grow = g; s.d1 = PAST + k + W * g;
        s.r = g < 1 ? k - 1 + g : k + u * (W - 1); s.hw = g < 1 ? (W - 1) * (1 - g) : u * (W - 1); s.done = g < 1 ? k : k + Math.floor(u * (W - 1) + 1e-6) + 1; }
      if (d > LAST[0]) { s.known = YB; s.grow = seg(d, LAST[0], LAST[1]); }
    }
    // 7. làm trơn: quét từ đầu năm 2001 đến hết năm 2024
    s.smooth = f > 0 ? seg(f, 0.5, 4.3) * (NM + 14) : 0; s.sweep = f > 0 ? seg(f, 0.1, 0.5) * (1 - seg(f, 4.3, 4.7)) : 0; s.clean = seg(f, 0, 0.5);
    s.f = f;
    return s;
  }
  // thời điểm mà tuần thứ i vừa tính xong, dùng cho thanh trượt
  function timeOf(i) {
    if (i < W) { const o = WK[i]; return CH[4].s + o.s + Math.max(o.d * 0.95, 0.01); }
    const o = YR[Math.floor(i / W) - 1]; return CH[5].s + o.s + o.g + o.r * (i % W) / (W - 1) + 1e-4;
  }
  return { CH, END, at, timeOf, chapterOf, seg, keys, mix, clamp, inOut, PAST };
})(CDC);
if (typeof module !== 'undefined') module.exports = STORY;
