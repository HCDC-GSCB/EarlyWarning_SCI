/* cdc-core.js chứa số liệu và các hàm tính phân phối nhị thức âm cho hình trong cdc-pr.qmd, không vẽ gì.
   Đoạn R trong cdc-pr.qmd ghi số ca và kết quả của vòng lặp glm.nb (mu, theta, ba phân vị và ba phân vị
   đã làm trơn) vào biến CDCDATA. Mọi ngưỡng trên hình đều lấy từ biến này, trình duyệt không tính lại. */
const CDC = (function (D) {
  'use strict';
  const W = 52;                                   // số tuần của một năm trong file số liệu
  const Y0 = D.y0, YA = D.ya, YB = D.yb;          // năm đầu của số liệu, năm đầu và năm cuối có ngưỡng
  const NM = (YB - YA + 1) * W;                   // số mô hình: mỗi tuần của mỗi năm một mô hình
  const LEVELS = [60, 75, 90];
  const cases = (y, w) => { const r = D.cases[y - Y0]; return r && r[w - 1] != null ? r[w - 1] : null; };
  const at = i => ({ y: YA + Math.floor(i / W), w: (i % W) + 1 });          // mô hình thứ i là của tuần nào, năm nào

  // mô hình thứ i: các giá trị được lọc ra và kết quả của glm.nb
  function model(i) {
    const { y, w } = at(i), vals = [];
    for (let q = Y0; q < y; q++) { const v = cases(q, w); if (v != null) vals.push({ y: q, v }); }
    return { i, y, w, vals, n: vals.length, mu: D.mu[i], th: D.theta[i], q60: D.q60[i], q75: D.q75[i], q90: D.q90[i],
      s60: D.s60[i], s75: D.s75[i], s90: D.s90[i], bad: D.bad.includes(i) };
  }

  /* Phân phối nhị thức âm có trung bình mu và tham số phân tán theta.
     p(j) tính dồn từ p(0): p(j + 1) = p(j) (j + theta) / (j + 1) x mu / (mu + theta). */
  function nb(mu, th, top) {
    const J = Math.max(Math.ceil(top || 0), 40), F = new Float64Array(J + 2), r = mu / (mu + th);
    let p = Math.exp(th * Math.log(th / (th + mu))), s = 0;
    for (let j = 0; j <= J; j++) { s += p; F[j + 1] = s; p *= (j + th) / (j + 1) * r; }     // F[j + 1] = P(Y <= j)
    // xác suất của một số ca quanh mức x, lấy trung bình trên một khoảng rộng cỡ win (bỏ các số âm)
    const dens = (x, win) => { const h = 0.29 * win, a = Math.max(0, Math.ceil(x - 3 * h)), b = Math.min(J, Math.max(a, Math.floor(x + 3 * h))); let s0 = 0, s1 = 0;
      for (let j = a; j <= b; j++) { const k = Math.exp(-0.5 * ((j - x) / h) ** 2); s0 += k; s1 += k * (F[j + 1] - F[j]); }
      return s1 / s0; };
    const quantile = q => { let j = 0; while (j <= J && F[j + 1] < q) j++; return j; };     // như qnbinom() của R
    const level = q => { const j = quantile(q); return j > J ? J : Math.max(0, j - 1 + (q - F[j]) / Math.max(1e-12, F[j + 1] - F[j])); };   // như trên, nhưng liền mạch, để tô dần
    return { sd: Math.sqrt(mu + mu * mu / th), dens, quantile, level };
  }

  /* log-likelihood của các giá trị ys, như logLik(glm.nb(ys ~ 1)) khi mu và theta là kết quả khớp */
  function lgam(x) {                              // ln(gamma(x)), công thức Lanczos
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgam(1 - x);
    const c = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    x -= 1; let a = 0.99999999999980993; const t = x + 7.5;
    for (let k = 0; k < 8; k++) a += c[k] / (x + k + 1);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function loglik(ys, mu, th) {
    let s = ys.length * (th * Math.log(th) - lgam(th));
    ys.forEach(y => { s += lgam(y + th) - lgam(y + 1) + (y ? y * Math.log(mu) : 0) - (y + th) * Math.log(mu + th); });
    return s;
  }
  // theta có log-likelihood cao nhất khi mu là trung bình; chỉ khác kết quả của glm.nb ở các mô hình không hội tụ
  function thetaML(ys, mu) {
    let a = Math.log(0.02), b = Math.log(200); const g = (Math.sqrt(5) - 1) / 2, f = l => loglik(ys, mu, Math.exp(l));
    for (let n = 0; n < 60; n++) { const c = b - g * (b - a), d = a + g * (b - a); if (f(c) > f(d)) b = d; else a = c; }
    return Math.exp((a + b) / 2);
  }
  return { D, W, Y0, YA, YB, NM, LEVELS, cases, at, model, nb, loglik, thetaML };
})(typeof CDCDATA !== 'undefined' ? CDCDATA : globalThis.CDCDATA);
if (typeof module !== 'undefined') module.exports = CDC;
