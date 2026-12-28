/* int-core.js chứa số liệu và các phép tính dùng khi vẽ hình trong intensity.qmd, không vẽ gì.
   Đoạn R trong intensity.qmd ghi số ca, ngưỡng của bốn phương pháp và hệ số tăng của AEDSEO vào biến INTDATA.
   Mọi ngưỡng trên hình đều lấy từ biến này. Các hàm ở dưới chỉ tìm lại những thứ cần để vẽ,
   ví dụ tuần nào là một trong ba tuần cao nhất của mùa. */
const INTC = (function (D) {
  'use strict';
  const W = 52, Y0 = D.y0, V = D.vd, S = D.ss;
  const LV = ['nền', 'thấp', 'trung bình', 'cao', 'rất cao'];
  const season = y => D.ca[y - Y0];                               // 52 số ca của mùa y, mùa 2012 là mùa 2012/13
  const label = y => `${y}/${String(y + 1).slice(2)}`;
  const weekOf = k => (k + 15) % W + 1;                           // tuần thứ k của mùa (1 đến 52) là tuần mấy trong năm
  const yearOf = (y, k) => (k <= 36 ? y : y + 1);

  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / (a.length - 1)); };
  const median = a => { const b = a.slice().sort((p, q) => p - q), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
  const wmean = (a, w) => a.reduce((s, v, i) => s + w[i] * v, 0) / w.reduce((s, v) => s + v, 0);
  const wsd = (a, w) => { const m = wmean(a, w); return Math.sqrt(wmean(a.map(v => (v - m) * (v - m)), w)); };   // như ước lượng hợp lý cực đại có trọng số
  // phân vị của phân phối chuẩn tắc, thuật toán của Acklam rồi chỉnh một bước Newton
  function qnorm(p) {
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
      c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    let x; if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) return -qnorm(1 - p);
    else { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    return x - (pnorm(x) - p) / (Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI));
  }
  function pnorm(x) {                                             // tích phân bằng chuỗi, đủ chính xác cho |x| < 6
    if (x > 6) return 1; if (x < -6) return 0;
    let s = x, t = x; for (let n = 1; n < 200; n++) { t *= x * x / (2 * n + 1); s += t; if (Math.abs(t) < 1e-17) break; }
    return 0.5 + s * Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  }

  // các tuần có nhiều ca nhất từ tuần a đến tuần b của mùa y; nếu bằng nhau thì lấy tuần sớm hơn
  function top(y, a, b, n, min) {
    const x = season(y), o = []; for (let k = a; k <= b; k++) if (min == null || x[k - 1] >= min) o.push({ y, k, v: x[k - 1] });
    return o.sort((p, q) => q.v - p.v || p.k - q.k).slice(0, n);
  }
  const peak = y => top(y, 1, W, 1)[0];
  const level = (v, c) => (c[0] == null ? null : c.reduce((n, t) => n + (v > Math.max(t, c[0])), 0));      // 0 là mức nền, 4 là mức rất cao

  /* ---- MEM: khoảng s tuần liên tiếp chứa nhiều ca nhất, và phần tăng thêm khi thêm một tuần ---- */
  function mapCurve(y) {
    const x = season(y), tot = x.reduce((p, q) => p + q, 0), o = [{ s: 0, a: 1, p: 0 }];
    for (let s = 1; s <= W; s++) { let best = -1, a = 1, t = 0; for (let k = 0; k < W; k++) { t += x[k]; if (k >= s) t -= x[k - s]; if (k >= s - 1 && t > best) { best = t; a = k - s + 2; } } o.push({ s, a, p: 100 * best / tot }); }
    const y1 = o.map(q => q.p), n = y1.length;                     // làm trơn như sm.regression(h = 1): hồi quy tuyến tính cục bộ, nhân chuẩn
    o.forEach((q, i) => { let s0 = 0, s1 = 0, s2 = 0; for (let j = 0; j < n; j++) { const d = j - i, w = Math.exp(-0.5 * d * d); s0 += w; s1 += w * d; s2 += w * d * d; } let f = 0; for (let j = 0; j < n; j++) { const d = j - i; f += (s2 - s1 * d) * Math.exp(-0.5 * d * d) * y1[j]; } q.ps = Math.max(0, f / (s2 * s0 - s1 * s1)); });
    o.forEach((q, i) => { q.d = i ? q.ps - o[i - 1].ps : null; });
    return o;
  }
  const epidemic = (m, delta) => { const i = m.findIndex(q => q.s && q.d < delta), s = Math.max(1, (i < 0 ? W + 1 : i) - 1); return { s, a: m[s].a, b: m[s].a + s - 1, p: m[s].p }; };

  /* ---- AEDSEO: các mùa 2009/10 đến 2012/13 có hệ số tăng của từng tuần ---- */
  const A0 = 2009, at = (y, k) => (y - A0) * W + k - 1;
  const rate = (y, k) => ({ b: V.aed.he_so[at(y, k)], lo: V.aed.duoi[at(y, k)], hi: V.aed.tren[at(y, k)] });
  const grows = (y, k) => { const lo = V.aed.duoi[at(y, k)]; return lo != null && lo > 0; };
  const five = (y, k) => { const o = []; for (let j = k - 4; j <= k; j++) o.push(j >= 1 ? season(y)[j - 1] : season(y - 1)[W + j - 1]); return o; };      // số ca của 5 tuần, tính đến tuần k
  // chuỗi tuần tăng dài nhất trước đỉnh, có ít nhất 3 tuần; hai chuỗi liền nhau được nhập làm một theo quy tắc của gói aedseo
  function run(y) {
    const r = []; for (let k = 1; k <= W; k++) { if (!grows(y, k)) continue; if (r.length && r[r.length - 1].b === k - 1) { r[r.length - 1].b = k; r[r.length - 1].n++; } else r.push({ a: k, b: k, n: 1 }); }
    const m = []; let keep = false; r.forEach((q, i) => { if (keep) { m[m.length - 1].b = q.b; m[m.length - 1].n += q.n; } else m.push({ ...q }); keep = i + 1 < r.length && q.n >= 3 && r[i + 1].a - q.b <= 1; });
    const pk = peak(y).k, c = m.filter(q => q.n >= 3 && q.a <= pk).sort((p, q) => q.n - p.n || Math.abs(pk - p.b) - Math.abs(pk - q.b));
    return c.length ? { y, ...c[0], m5: mean(five(y, c[0].a)) } : null;
  }

  return { D, V, S, W, Y0, LV, season, label, weekOf, yearOf, mean, sd, median, wmean, wsd, qnorm, pnorm, top, peak, level, mapCurve, epidemic, rate, grows, five, run };
})(typeof INTDATA !== 'undefined' ? INTDATA : globalThis.INTDATA);
if (typeof module !== 'undefined') module.exports = INTC;
