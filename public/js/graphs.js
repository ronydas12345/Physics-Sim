import { formatFitEquation, formatR2, polynomialFit, sampleFit } from "/lib/regression.js";
import { distinctPlotColors, plotColor, plotPalette, themeCanvas, withAlpha } from "./platform/theme.js";

function curveColor() {
  return plotPalette().dx;
}

function nowColor() {
  return plotPalette().now;
}

function seriesColor({ color, yKey, fitYName, label }) {
  if (typeof color === "string" && color.trim()) return color.trim();
  return plotColor(yKey, fitYName, label) || curveColor();
}

function axisColor() {
  return themeCanvas().muted;
}

function gridColor() {
  return themeCanvas().line;
}

function pointColor() {
  return themeCanvas().ink;
}

function setup(canvas) {
  if (!canvas) return null;
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  if (cssW < 40 || cssH < 40) return null;
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = themeCanvas().fill;
  ctx.fillRect(0, 0, cssW, cssH);
  return { ctx, cssW, cssH, pad: { l: 44, r: 16, t: 16, b: 32 } };
}

function drawFrame(ctx, pad, w, h, xLabel, yLabel, yMax) {
  const left = pad.l;
  const right = w - pad.r;
  const top = pad.t;
  const bottom = h - pad.b;

  ctx.strokeStyle = gridColor();
  ctx.fillStyle = axisColor();
  ctx.font = "11px IBM Plex Mono, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i += 1) {
    const t = i / yTicks;
    const y = bottom - t * (bottom - top);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    const value = t * yMax;
    const text = yMax === 0 ? "0" : yMax < 10 ? value.toFixed(1) : value.toFixed(0);
    ctx.fillText(text, left - 6, y);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const ang of [0, 30, 45, 60, 90]) {
    const x = left + (ang / 90) * (right - left);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.fillText(`${ang}°`, x, bottom + 6);
  }

  ctx.strokeStyle = axisColor();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();

  ctx.font = "600 11px Figtree, sans-serif";
  ctx.fillStyle = axisColor();
  ctx.textAlign = "center";
  ctx.fillText(xLabel, (left + right) / 2, h - 14);
  ctx.save();
  ctx.translate(12, (top + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();

  return { left, right, top, bottom };
}

function xOf(angle, box) {
  return box.left + (angle / 90) * (box.right - box.left);
}

function yOf(value, yMax, box) {
  const span = Math.max(yMax, 1e-6);
  return box.bottom - (value / span) * (box.bottom - box.top);
}

function emptyMessage(ctx, cssW, cssH, text) {
  ctx.fillStyle = axisColor();
  ctx.font = "500 13px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cssW / 2, cssH / 2);
}

export function renderTheoryGraphs({ rangeCanvas, heightCanvas, curve }) {
  const yMaxR = Math.max(1, ...curve.map((p) => p.range));
  const yMaxH = Math.max(1, ...curve.map((p) => p.maxHeight));
  drawCurve(rangeCanvas, curve, "range", yMaxR, "Launch angle", "Range (m)", plotColor("range"));
  drawCurve(heightCanvas, curve, "maxHeight", yMaxH, "Launch angle", "Max height (m)", plotColor("height"));
}

export function renderTrialGraphs({ rangeCanvas, heightCanvas, trials, rangeIdentity = null, heightIdentity = null }) {
  drawTrialScatter(rangeCanvas, trials, "range", "Launch angle", "Range (m)", plotColor("range"), {
    yName: "R",
    xName: "θ",
    identity: rangeIdentity,
  });
  drawTrialScatter(heightCanvas, trials, "maxHeight", "Launch angle", "Max height (m)", plotColor("height"), {
    yName: "H",
    xName: "θ",
    identity: heightIdentity,
  });
}

function drawCurve(canvas, curve, key, yMax, xLabel, yLabel, color) {
  const surface = setup(canvas);
  if (!surface) return;
  const { ctx, cssW, cssH, pad } = surface;
  const box = drawFrame(ctx, pad, cssW, cssH, xLabel, yLabel, yMax);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  curve.forEach((p, i) => {
    const x = xOf(p.angleDeg, box);
    const y = yOf(p[key], yMax, box);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

export function renderXYScatter(canvas, points, options = {}) {
  const {
    xKey,
    yKey,
    xLabel,
    yLabel,
    color,
    xMin,
    xMax,
    yMin,
    yMax,
    fitDegree = 1,
    fitYName = "y",
    fitXName = "x",
    showFit = true,
    identity = null,
    showPointLabels = true,
    connect = false,
  } = options;
  const surface = setup(canvas);
  if (!surface) return;
  const { ctx, cssW, cssH, pad } = surface;
  const list = points || [];
  if (!list.length && !identity) {
    emptyMessage(ctx, cssW, cssH, "Record a trial to plot your data.");
    return;
  }

  const xs = list.map((p) => p[xKey]);
  const ys = list.map((p) => p[yKey]);
  const lo = xMin ?? (xs.length ? Math.min(0, ...xs) : (identity?.xMin ?? 0));
  const hi = xMax ?? (xs.length ? Math.max(1, ...xs) : (identity?.xMax ?? 1));
  let yLo = yMin ?? (ys.length ? Math.min(0, ...ys) : 0);
  let yHi = yMax ?? (ys.length ? Math.max(1, ...ys) : 1);
  const identitySamples = sampleIdentity(identity, lo, hi);
  const pairs = list.map((p) => ({ x: p[xKey], y: p[yKey] }));
  const xScale = Math.max(Math.abs(lo), Math.abs(hi), 1);
  const fit = showFit && list.length ? polynomialFit(pairs, { maxDegree: fitDegree, xScale }) : null;
  for (const sample of identitySamples) {
    yLo = Math.min(yLo, sample.y);
    yHi = Math.max(yHi, sample.y);
  }
  if (fit) {
    for (const sample of sampleFit(fit, { start: lo, end: hi, steps: 48 })) {
      yLo = Math.min(yLo, sample.y);
      yHi = Math.max(yHi, sample.y);
    }
  }
  if (yLo === yHi) {
    yLo -= 1;
    yHi += 1;
  }
  const ink = seriesColor({ color, yKey, fitYName });
  const identityInk = distinctPlotColors([plotPalette().identity], [ink, nowColor()])[0];
  const box = drawLinearFrame(ctx, pad, cssW, cssH, xLabel, yLabel, lo, hi, yLo, yHi);
  strokeSampledCurve(ctx, box, identitySamples, lo, hi, yLo, yHi, { color: identityInk, width: 2.4 });
  if (showFit && fit) {
    strokeSampledCurve(ctx, box, sampleFit(fit, { start: lo, end: hi, steps: 64 }), lo, hi, yLo, yHi, {
      color: ink,
      dash: [5, 4],
      width: 2.2,
      alpha: 0.95,
    });
  }
  drawOverlayLabels(
    ctx,
    box,
    overlayLabelLines({ fit, showFit, hasPoints: list.length > 0, fitYName, fitXName, identity, fitColor: ink, identityColor: identityInk }),
    { serif: !showFit },
  );
  const last = list[list.length - 1];
  if (connect && pairs.length) {
    strokeSampledCurve(ctx, box, pairs, lo, hi, yLo, yHi, { color: ink, width: 2.4 });
    if (last) {
      const x = mapPlotX(last[xKey], lo, hi, box);
      const y = mapPlotY(last[yKey], yLo, yHi, box);
      ctx.fillStyle = nowColor();
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  ctx.font = "600 10px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  const labeled = [];
  for (const point of list) {
    const x = mapPlotX(point[xKey], lo, hi, box);
    const y = mapPlotY(point[yKey], yLo, yHi, box);
    const latest = point === last;
    ctx.fillStyle = latest ? nowColor() : ink;
    ctx.beginPath();
    ctx.arc(x, y, latest ? 5.6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    const label = point.id == null || point.id === "" ? "" : `#${point.id}`;
    if (!showPointLabels || !label) continue;
    const tooClose = labeled.some((prior) => Math.hypot(x - prior.x, y - prior.y) < 22);
    if (tooClose && !latest) continue;
    ctx.fillStyle = pointColor();
    ctx.fillText(label, x + 6, y - 4);
    labeled.push({ x, y });
  }
}

export function renderTimeSeries(canvas, history, {
  yKey,
  color,
  xLabel,
  yLabel,
  duration,
  now,
  fillToZero = false,
  fillSigned = false,
  series,
  extraHistory,
  extraColor,
  extraLabel,
  extraYKey,
  tangent,
  secant,
  interval,
  hideTools = false,
}) {
  const surface = setup(canvas);
  if (!surface) return null;
  const { ctx, cssW, cssH, pad } = surface;
  const lines = (series?.length ? series : [{ yKey, color }]).map((line) => ({
    ...line,
    color: seriesColor({ color: line.color || color, yKey: line.yKey || yKey, label: line.label }),
  }));
  if (extraHistory?.length) {
    lines.push({
      yKey: extraYKey || yKey,
      color: seriesColor({
        color: extraColor || plotPalette().B,
        yKey: extraYKey || yKey,
        label: extraLabel || "B",
      }),
      label: extraLabel || "B",
      history: extraHistory,
    });
  }
  const unique = distinctPlotColors(lines.map((line) => line.color));
  unique.forEach((ink, i) => {
    lines[i].color = ink;
  });
  const fallbackKey = lines[0].yKey || yKey;
  const points = history?.length ? history : [{ time: 0, [fallbackKey]: 0 }];
  const tMax = Math.max(
    duration || 1,
    ...points.map((p) => p.time),
    ...(extraHistory || []).map((p) => p.time),
    now || 0,
    1e-6,
  );
  const ys = [
    ...points.flatMap((p) => lines.filter((line) => !line.history).map((line) => p[line.yKey])),
    ...(extraHistory || []).map((p) => p[extraYKey || yKey]),
  ];
  let yLo = Math.min(0, ...ys);
  let yHi = Math.max(0, ...ys);
  if (yLo === yHi) {
    yLo -= 1;
    yHi += 1;
  } else {
    const padY = 0.08 * (yHi - yLo);
    yLo -= padY;
    yHi += padY;
  }
  const box = drawLinearFrame(ctx, pad, cssW, cssH, xLabel, yLabel, 0, tMax, yLo, yHi);
  const xOfT = (t) => box.left + (t / tMax) * (box.right - box.left);
  const yOfV = (v) => box.bottom - ((v - yLo) / (yHi - yLo)) * (box.bottom - box.top);

  if (yLo < 0 && yHi > 0) {
    ctx.strokeStyle = "rgba(27, 36, 48, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.left, yOfV(0));
    ctx.lineTo(box.right, yOfV(0));
    ctx.stroke();
  }

  const tI = interval ? Math.min(interval.t1, interval.t2) : 0;
  const tF = interval ? Math.max(interval.t1, interval.t2) : 0;
  if ((fillToZero || fillSigned) && points.length) {
    if (fillSigned) {
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        if (interval && (b.time < tI || a.time > tF)) continue;
        const yA = a[fallbackKey];
        const yB = b[fallbackKey];
        ctx.beginPath();
        ctx.moveTo(xOfT(a.time), yOfV(0));
        ctx.lineTo(xOfT(a.time), yOfV(yA));
        ctx.lineTo(xOfT(b.time), yOfV(yB));
        ctx.lineTo(xOfT(b.time), yOfV(0));
        ctx.closePath();
        const mid = (yA + yB) / 2;
        ctx.fillStyle = mid >= 0 ? "rgba(13, 148, 136, 0.28)" : "rgba(225, 29, 72, 0.28)";
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(xOfT(points[0].time), yOfV(0));
      points.forEach((p) => ctx.lineTo(xOfT(p.time), yOfV(p[fallbackKey])));
      ctx.lineTo(xOfT(points[points.length - 1].time), yOfV(0));
      ctx.closePath();
      ctx.fillStyle = withAlpha(lines[0].color || plotPalette().v, 0.18);
      ctx.fill();
    }
  }

  if (interval && tF - tI > 1e-6) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.06)";
    ctx.fillRect(xOfT(tI), box.top, xOfT(tF) - xOfT(tI), box.bottom - box.top);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(xOfT(tI), box.top);
    ctx.lineTo(xOfT(tI), box.bottom);
    ctx.moveTo(xOfT(tF), box.top);
    ctx.lineTo(xOfT(tF), box.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const line of lines) {
    const src = line.history || points;
    ctx.strokeStyle = line.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    src.forEach((p, i) => {
      const x = xOfT(p.time);
      const y = yOfV(p[line.yKey]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  if (lines.length > 1) {
    ctx.font = "600 11px Figtree, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((line, i) => {
      ctx.fillStyle = line.color;
      ctx.fillText(line.label || line.yKey, box.left + 8 + i * 72, box.top + 6);
    });
  }

  const tNow = now ?? points[points.length - 1].time;
  const xNow = xOfT(tNow);
  ctx.strokeStyle = nowColor();
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(xNow, box.top);
  ctx.lineTo(xNow, box.bottom);
  ctx.stroke();
  ctx.setLineDash([]);

  const current = points.reduce((best, p) => (Math.abs(p.time - tNow) < Math.abs(best.time - tNow) ? p : best), points[0]);
  for (const line of lines) {
    const src = line.history || points;
    const here = src.reduce((best, p) => (Math.abs(p.time - tNow) < Math.abs(best.time - tNow) ? p : best), src[0]);
    ctx.fillStyle = line.color || nowColor();
    ctx.beginPath();
    ctx.arc(xOfT(here.time), yOfV(here[line.yKey]), 4.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!hideTools && tangent && Number.isFinite(tangent.slope) && Number.isFinite(tangent.y)) {
    const t0 = Number.isFinite(tangent.t) ? tangent.t : tNow;
    const y0 = tangent.y;
    const m = tangent.slope;
    const span = Math.max(0.8, tMax * 0.12);
    const tA = Math.max(0, t0 - span);
    const tB = Math.min(tMax, t0 + span);
    ctx.strokeStyle = tangent.color || "#dc2626";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xOfT(tA), yOfV(y0 + m * (tA - t0)));
    ctx.lineTo(xOfT(tB), yOfV(y0 + m * (tB - t0)));
    ctx.stroke();
    ctx.setLineDash([]);
    const run = Math.min(1.1, tMax * 0.12);
    const rise = m * run;
    ctx.strokeStyle = tangent.color || "#dc2626";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(xOfT(t0), yOfV(y0));
    ctx.lineTo(xOfT(t0 + run), yOfV(y0));
    ctx.lineTo(xOfT(t0 + run), yOfV(y0 + rise));
    ctx.stroke();
    ctx.font = "700 10px Figtree, sans-serif";
    ctx.fillStyle = tangent.color || "#dc2626";
    ctx.textAlign = "left";
    ctx.fillText(tangent.label || `slope = ${m.toFixed(2)}`, xOfT(t0) + 6, yOfV(y0) - 8);
  }

  if (!hideTools && secant && Number.isFinite(secant.t1) && Number.isFinite(secant.t2)) {
    const a = points.reduce((best, p) => (Math.abs(p.time - secant.t1) < Math.abs(best.time - secant.t1) ? p : best), points[0]);
    const b = points.reduce((best, p) => (Math.abs(p.time - secant.t2) < Math.abs(best.time - secant.t2) ? p : best), points[0]);
    ctx.strokeStyle = secant.color || "#7c3aed";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(xOfT(a.time), yOfV(a[fallbackKey]));
    ctx.lineTo(xOfT(b.time), yOfV(b[fallbackKey]));
    ctx.stroke();
    if (secant.label) {
      ctx.font = "700 10px Figtree, sans-serif";
      ctx.fillStyle = secant.color || "#7c3aed";
      ctx.textAlign = "center";
      ctx.fillText(secant.label, (xOfT(a.time) + xOfT(b.time)) / 2, (yOfV(a[fallbackKey]) + yOfV(b[fallbackKey])) / 2 - 8);
    }
  }

  return { tMax, box, xOfT, yOfV };
}

export function timeAtPointer(canvas, event, duration) {
  if (!canvas) return 0;
  const rect = canvas.getBoundingClientRect();
  const padL = 44;
  const padR = 16;
  const left = padL;
  const right = Math.max(left + 1, rect.width - padR);
  const u = (event.clientX - rect.left - left) / (right - left);
  const T = Math.max(duration || 1, 1e-6);
  return Math.min(T, Math.max(0, u * T));
}

function drawLinearFrame(ctx, pad, w, h, xLabel, yLabel, xMin, xMax, yMin, yMax) {
  const left = pad.l;
  const right = w - pad.r;
  const top = pad.t;
  const bottom = h - pad.b;

  ctx.strokeStyle = gridColor();
  ctx.fillStyle = axisColor();
  ctx.font = "11px IBM Plex Mono, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i += 1) {
    const t = i / yTicks;
    const y = bottom - t * (bottom - top);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    const value = yMin + t * (yMax - yMin);
    const span = Math.abs(yMax - yMin);
    const text = span === 0 ? "0" : span < 10 ? value.toFixed(1) : value.toFixed(0);
    ctx.fillText(text, left - 6, y);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const xTicks = 4;
  for (let i = 0; i <= xTicks; i += 1) {
    const t = i / xTicks;
    const x = left + t * (right - left);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    const value = xMin + t * (xMax - xMin);
    ctx.fillText(Number.isInteger(value) ? String(value) : value.toFixed(1), x, bottom + 6);
  }

  ctx.strokeStyle = axisColor();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();

  ctx.font = "600 11px Figtree, sans-serif";
  ctx.fillStyle = axisColor();
  ctx.textAlign = "center";
  ctx.fillText(xLabel, (left + right) / 2, h - 14);
  ctx.save();
  ctx.translate(12, (top + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();

  return { left, right, top, bottom };
}

function drawTrialScatter(canvas, trials, key, xLabel, yLabel, color, { yName = "y", xName = "θ", maxDegree = 2, identity = null } = {}) {
  const surface = setup(canvas);
  if (!surface) return;
  const { ctx, cssW, cssH, pad } = surface;
  const list = trials || [];
  if (!list.length && !identity) {
    emptyMessage(ctx, cssW, cssH, "Record a trial to plot your data.");
    return;
  }

  const fit = list.length
    ? polynomialFit(
        list.map((trial) => ({ x: trial.angleDeg, y: trial[key] })),
        { maxDegree, xScale: 90 },
      )
    : null;
  const identitySamples = sampleIdentity(identity, 0, 90);
  let yMax = Math.max(1, ...list.map((t) => t[key]), ...identitySamples.map((p) => p.y));
  if (fit) {
    yMax = Math.max(yMax, ...sampleFit(fit, { start: 0, end: 90, steps: 90 }).map((p) => p.y));
  }
  const ink = seriesColor({ color, yKey: key, fitYName: yName });
  const identityInk = distinctPlotColors([plotPalette().identity], [ink, nowColor()])[0];
  const box = drawFrame(ctx, pad, cssW, cssH, xLabel, yLabel, yMax);
  strokeSampledCurve(ctx, box, identitySamples, 0, 90, 0, yMax, { color: identityInk, width: 2.4 });
  if (fit) {
    strokeSampledCurve(ctx, box, sampleFit(fit, { start: 0, end: 90, steps: 90 }), 0, 90, 0, yMax, {
      color: ink,
      dash: [5, 4],
      width: 2.2,
      alpha: 0.95,
    });
  }
  drawOverlayLabels(
    ctx,
    box,
    overlayLabelLines({
      fit,
      showFit: true,
      hasPoints: list.length > 0,
      fitYName: yName,
      fitXName: xName,
      identity,
      fitColor: ink,
      identityColor: identityInk,
    }),
  );
  const last = list[list.length - 1];

  ctx.fillStyle = pointColor();
  ctx.font = "600 10px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  for (const trial of list) {
    const x = xOf(trial.angleDeg, box);
    const y = yOf(trial[key], yMax, box);
    const latest = trial === last;
    ctx.fillStyle = latest ? nowColor() : ink;
    ctx.beginPath();
    ctx.arc(x, y, latest ? 5.6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(`#${trial.id}`, x + 6, y - 4);
  }
}

function mapPlotX(x, xMin, xMax, box) {
  return box.left + ((x - xMin) / Math.max(xMax - xMin, 1e-6)) * (box.right - box.left);
}

function mapPlotY(y, yMin, yMax, box) {
  return box.bottom - ((y - yMin) / Math.max(yMax - yMin, 1e-6)) * (box.bottom - box.top);
}

function sampleIdentity(identity, xMin, xMax) {
  if (!identity) return [];
  if (Array.isArray(identity.samples) && identity.samples.length) return identity.samples;
  if (typeof identity.yOfX !== "function") return [];
  const start = Number.isFinite(identity.xMin) ? identity.xMin : xMin;
  const end = Number.isFinite(identity.xMax) ? identity.xMax : xMax;
  const steps = identity.steps ?? 96;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start === end) return [];
  const out = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = start + ((end - start) * i) / steps;
    const y = identity.yOfX(x);
    if (Number.isFinite(y)) out.push({ x, y });
  }
  return out;
}

function strokeSampledCurve(ctx, box, samples, xMin, xMax, yMin, yMax, { color, dash = [], width = 2, alpha = 1 } = {}) {
  if (!samples.length) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  samples.forEach((p, i) => {
    const x = mapPlotX(p.x, xMin, xMax, box);
    const y = mapPlotY(p.y, yMin, yMax, box);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

function overlayLabelLines({ fit, showFit, hasPoints, fitYName, fitXName, identity, fitColor, identityColor }) {
  const lines = [];
  if (showFit) {
    if (fit) {
      lines.push({
        text: `${formatFitEquation(fit, fitYName, fitXName)}   R² = ${formatR2(fit.r2)}`,
        color: fitColor || plotColor(fitYName),
      });
    } else if (hasPoints) {
      lines.push({ text: "Record two trials with different x-values to fit a curve.", color: axisColor() });
    }
  }
  if (identity?.label) {
    lines.push({ text: identity.label, color: identityColor || plotPalette().identity });
  }
  return lines;
}

function drawOverlayLabels(ctx, box, lines, { serif = false } = {}) {
  const usable = (lines || []).filter((line) => line?.text);
  if (!usable.length) return;
  ctx.save();
  ctx.font = serif
    ? "800 italic 18px 'Times New Roman', Times, serif"
    : "600 11px IBM Plex Mono, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const maxW = Math.max(40, box.right - box.left - 12);
  const paper = themeCanvas().fill;
  const rowH = serif ? 24 : 18;
  usable.forEach((line, i) => {
    const y = box.top + (serif ? 16 : 13) + i * rowH;
    const textW = Math.min(ctx.measureText(line.text).width + (serif ? 12 : 10), maxW);
    ctx.fillStyle = paper;
    ctx.fillRect(box.left + 4, box.top + 4 + i * rowH, textW, rowH);
    ctx.fillStyle = line.color || axisColor();
    ctx.fillText(line.text, box.left + 8, y, maxW - 8);
  });
  ctx.restore();
}
