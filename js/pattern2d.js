/**
 * Rendu 2D interactif (SVG responsive) pour :
 * - Le développé à plat du piquage (Gabarit tube piquage + Découpe collecteur)
 * - Le schéma coté de la baïonnette dans le plan de déport
 */
(function (global) {
  'use strict';

  function renderPiquage2D(container, res, subMode = 'branch') {
    if (!container || !res) return;

    if (subMode === 'header') {
      const spanX = Math.max(60, res.holeLengthX);
      const spanY = Math.max(60, res.holeArcWidthY);
      const padX = Math.max(50, spanX * 0.45);
      const padY = Math.max(36, spanY * 0.35);
      const vw = spanX + padX * 2;
      const vh = spanY + padY * 2;
      const ox = padX - res.xMin;
      const oy = padY - res.hArcMin;
      const fSize = Math.max(5.5, Math.min(11, vw / 42));

      const pts = res.curve.map(pt =>
        `${(ox + pt.headerAxialX).toFixed(2)},${(oy + pt.headerArcY).toFixed(2)}`
      ).join(' ');

      container.innerHTML = `
        <svg class="svg-pattern" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" preserveAspectRatio="xMidYMid meet">
          <defs>
            <pattern id="gridHeader" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" stroke-width="0.8"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#0b1120"/>
          <rect x="${padX - 10}" y="${padY - 10}" width="${(spanX + 20).toFixed(1)}" height="${(spanY + 20).toFixed(1)}" fill="url(#gridHeader)"/>
          <line x1="${padX - 12}" y1="${oy.toFixed(1)}" x2="${(vw - padX + 12).toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4,3"/>
          <line x1="${ox.toFixed(1)}" y1="${padY - 12}" x2="${ox.toFixed(1)}" y2="${(vh - padY + 12).toFixed(1)}" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4,3"/>
          <polygon points="${pts}" fill="rgba(245, 158, 11, 0.14)" stroke="#f59e0b" stroke-width="${Math.max(1.2, vw / 120).toFixed(2)}"/>
          <text x="${(vw / 2).toFixed(1)}" y="${(padY * 0.5).toFixed(1)}" fill="#cbd5e1" font-size="${fSize.toFixed(1)}" font-family="monospace" text-anchor="middle">
            Ouverture : X = ${res.holeLengthX.toFixed(1)} mm × Arc Y = ${res.holeArcWidthY.toFixed(1)} mm
          </text>
          <text x="${(vw / 2).toFixed(1)}" y="${(vh - padY * 0.25).toFixed(1)}" fill="#64748b" font-size="${(fSize * 0.9).toFixed(1)}" font-family="monospace" text-anchor="middle">
            Axe Collecteur (X) — Sommet (+Z)
          </text>
        </svg>`;
      return;
    }

    // Mode développé du tube piquage
    const W = res.circumference;
    const band = Math.max(22, res.saddleHeight * 0.25);
    const H = Math.max(30, res.saddleHeight + band);
    const padX = Math.max(34, W * 0.1);
    const padY = Math.max(28, H * 0.22);
    const vw = W + padX * 2;
    const vh = H + padY * 2;
    const topY = padY;
    const cutStartY = topY + band;

    const curvePts = res.curve.map(pt => {
      const px = padX + pt.wrapX;
      const py = cutStartY + pt.cutFromEnd;
      return `${px.toFixed(2)},${py.toFixed(2)}`;
    });

    const areaPath = [
      `M ${padX.toFixed(2)},${topY.toFixed(2)}`,
      `L ${(padX + W).toFixed(2)},${topY.toFixed(2)}`,
      ...curvePts.slice().reverse().map(p => `L ${p}`),
      'Z'
    ].join(' ');

    const curveLine = `M ${curvePts.join(' L ')}`;

    const genMarkup = res.generatrices.map(g => {
      const gx = padX + g.wrapX;
      const gy = cutStartY + g.cutFromEnd;
      const showLabel = res.generatrices.length <= 16 || g.index % 2 === 0;
      const fSize = Math.max(7.5, Math.min(11, W / 30));
      return `
        <line x1="${gx.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="#334155" stroke-width="0.9"/>
        <circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${Math.max(1.8, W / 130).toFixed(1)}" fill="#f59e0b"/>
        ${showLabel ? `<text x="${gx.toFixed(1)}" y="${(topY - 5).toFixed(1)}" fill="#94a3b8" font-size="${fSize.toFixed(1)}" font-family="monospace" text-anchor="middle">${Math.round(g.thetaDeg)}°</text>` : ''}
      `;
    }).join('');

    const titleSize = Math.max(9, Math.min(13, vw / 34));

    container.innerHTML = `
      <svg class="svg-pattern" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" preserveAspectRatio="xMidYMid meet">
        <rect width="100%" height="100%" fill="#0b1120"/>
        <path d="${areaPath}" fill="rgba(56, 189, 248, 0.12)" stroke="#38bdf8" stroke-width="${Math.max(1.2, vw / 240).toFixed(2)}"/>
        <line x1="${padX.toFixed(1)}" y1="${cutStartY.toFixed(1)}" x2="${(padX + W).toFixed(1)}" y2="${cutStartY.toFixed(1)}" stroke="#475569" stroke-width="${Math.max(0.8, vw / 320).toFixed(2)}" stroke-dasharray="4,3"/>
        ${genMarkup}
        <path d="${curveLine}" fill="none" stroke="#f59e0b" stroke-width="${Math.max(1.8, vw / 150).toFixed(2)}" stroke-linecap="round"/>
        <text x="${(vw / 2).toFixed(1)}" y="${(vh - 6).toFixed(1)}" fill="#cbd5e1" font-size="${titleSize.toFixed(1)}" font-family="monospace" text-anchor="middle">
          Circonférence C = ${W.toFixed(1)} mm | Profondeur max = ${res.saddleHeight.toFixed(1)} mm
        </text>
      </svg>`;
  }

  function renderBayonnette2D(container, res) {
    if (!container || !res) return;

    const A = Math.max(40, res.advanceX);
    const D = Math.max(20, res.totalOffset);
    const k = res.elbowTakeout;
    const stub = Math.max(45, res.params.pipeOd * 0.7);
    const totalW = stub * 2 + A + k * 2;
    const totalH = D + res.params.pipeOd * 1.4;
    const padX = Math.max(40, totalW * 0.12);
    const padY = Math.max(42, totalH * 0.25);

    const vw = totalW + padX * 2;
    const vh = totalH + padY * 2;

    const x0 = padX;
    const y0 = vh - padY - res.params.pipeOd * 0.5;
    const x1 = x0 + stub; // tangent entrée coude 1
    const ix1 = x1 + k;   // intersection coude 1
    const iy1 = y0;
    const ix2 = ix1 + A;  // intersection coude 2
    const iy2 = y0 - D;
    const x2 = ix2 + k;   // tangent sortie coude 2
    const xEnd = x2 + stub;

    // Points tangent manchette
    const ux = res.centerToCenter > 0 ? A / res.centerToCenter : 1;
    const uy = res.centerToCenter > 0 ? -D / res.centerToCenter : 0;
    const w1x = ix1 + k * ux;
    const w1y = iy1 + k * uy;
    const w2x = ix2 - k * ux;
    const w2y = iy2 - k * uy;

    const sw = Math.max(4, Math.min(20, res.params.pipeOd * 0.22));
    const fs = Math.max(10, Math.min(16, vw / 36));

    container.innerHTML = `
      <svg class="svg-pattern" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" preserveAspectRatio="xMidYMid meet">
        <rect width="100%" height="100%" fill="#0b1120"/>
        <!-- Lignes de construction axe à axe -->
        <line x1="${ix1.toFixed(1)}" y1="${iy1.toFixed(1)}" x2="${ix2.toFixed(1)}" y2="${iy1.toFixed(1)}" stroke="#334155" stroke-width="1.2" stroke-dasharray="5,4"/>
        <line x1="${ix2.toFixed(1)}" y1="${iy1.toFixed(1)}" x2="${ix2.toFixed(1)}" y2="${iy2.toFixed(1)}" stroke="#334155" stroke-width="1.2" stroke-dasharray="5,4"/>
        <line x1="${ix1.toFixed(1)}" y1="${iy1.toFixed(1)}" x2="${ix2.toFixed(1)}" y2="${iy2.toFixed(1)}" stroke="#475569" stroke-width="1" stroke-dasharray="3,3"/>

        <!-- Tuyau amont + coude 1 + manchette + coude 2 + aval -->
        <path d="M ${x0.toFixed(1)},${y0.toFixed(1)} L ${x1.toFixed(1)},${y0.toFixed(1)} Q ${ix1.toFixed(1)},${iy1.toFixed(1)} ${w1x.toFixed(1)},${w1y.toFixed(1)}" fill="none" stroke="#38bdf8" stroke-width="${sw.toFixed(1)}" stroke-linecap="butt"/>
        <line x1="${w1x.toFixed(1)}" y1="${w1y.toFixed(1)}" x2="${w2x.toFixed(1)}" y2="${w2y.toFixed(1)}" stroke="#f59e0b" stroke-width="${sw.toFixed(1)}"/>
        <path d="M ${w2x.toFixed(1)},${w2y.toFixed(1)} Q ${ix2.toFixed(1)},${iy2.toFixed(1)} ${x2.toFixed(1)},${iy2.toFixed(1)} L ${xEnd.toFixed(1)},${iy2.toFixed(1)}" fill="none" stroke="#38bdf8" stroke-width="${sw.toFixed(1)}" stroke-linecap="butt"/>

        <!-- Joints soudés -->
        <circle cx="${w1x.toFixed(1)}" cy="${w1y.toFixed(1)}" r="${(sw * 0.42).toFixed(1)}" fill="#fef08a"/>
        <circle cx="${w2x.toFixed(1)}" cy="${w2y.toFixed(1)}" r="${(sw * 0.42).toFixed(1)}" fill="#fef08a"/>

        <!-- Cotes principales -->
        <text x="${((ix1 + ix2) / 2).toFixed(1)}" y="${(iy1 + fs * 1.4).toFixed(1)}" fill="#38bdf8" font-size="${fs.toFixed(1)}" font-family="monospace" text-anchor="middle">A = ${res.advanceX.toFixed(1)} mm</text>
        <text x="${(ix2 + fs * 0.6).toFixed(1)}" y="${((iy1 + iy2) / 2).toFixed(1)}" fill="#38bdf8" font-size="${fs.toFixed(1)}" font-family="monospace" text-anchor="start">D = ${res.totalOffset.toFixed(1)} mm</text>
        <text x="${((w1x + w2x) / 2 - fs * 0.6).toFixed(1)}" y="${((w1y + w2y) / 2 - fs * 0.8).toFixed(1)}" fill="#f59e0b" font-size="${(fs * 1.05).toFixed(1)}" font-weight="bold" font-family="monospace" text-anchor="end">Manchette = ${res.manchetteCut.toFixed(1)} mm</text>
        <text x="${(vw / 2).toFixed(1)}" y="${(fs * 1.4).toFixed(1)}" fill="#cbd5e1" font-size="${fs.toFixed(1)}" font-family="monospace" text-anchor="middle">
          β = ${res.angleDeg.toFixed(1)}° | Encombrement coude k = ${res.elbowTakeout.toFixed(1)} mm | E = ${res.centerToCenter.toFixed(1)} mm
        </text>
      </svg>`;
  }

  global.Pattern2D = {
    renderPiquage2D,
    renderBayonnette2D
  };
})(window);
