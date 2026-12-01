/**
 * Moteur de calcul géométrique pour tuyauterie industrielle :
 * 1. Piquage sur cylindre (droit, oblique, excentré)
 * 2. Baïonnette 2D / 3D (avec encombrement des coudes et jeu de soudure)
 */
(function (global) {
  'use strict';

  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  /**
   * Calcule le développement complet d'un piquage sur collecteur cylindrique.
   */
  function computePiquage(params) {
    const headerOd = Math.max(10, Number(params.headerOd) || 168.3);
    const headerEp = Math.max(0.5, Number(params.headerEp) || 4.5);
    const branchOd = Math.max(6, Number(params.branchOd) || 88.9);
    const branchEp = Math.max(0.5, Number(params.branchEp) || 3.2);
    const angleDeg = Math.min(90, Math.max(15, Number(params.angleDeg) || 90));
    const eccentricity = Number(params.eccentricity) || 0;
    const branchFiber = params.branchFiber || 'inner'; // 'inner' | 'neutral' | 'outer'
    const headerSurface = params.headerSurface || 'outer'; // 'outer' | 'inner'
    const numGen = Math.max(4, Number(params.numGen) || 12);
    const refHeight = Math.max(50, Number(params.refHeight) || Math.round(headerOd + 150));

    const alpha = angleDeg * DEG2RAD;
    const sinA = Math.sin(alpha);
    const cosA = Math.cos(alpha);

    const Rc = headerSurface === 'inner'
      ? Math.max(2, (headerOd - 2 * headerEp) / 2)
      : headerOd / 2;

    let rb;
    if (branchFiber === 'inner') {
      rb = Math.max(1, (branchOd - 2 * branchEp) / 2);
    } else if (branchFiber === 'neutral') {
      rb = Math.max(1, (branchOd - branchEp) / 2);
    } else {
      rb = branchOd / 2;
    }

    const rOuterBranch = branchOd / 2;
    const rOuterHeader = headerOd / 2;

    const overhang = (Math.abs(eccentricity) + rb) > (Rc + 1e-6);
    const maxEcc = Math.max(0, Rc - rb);

    function evalAtTheta(theta) {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const y = eccentricity + rb * sinT;
      const radArg = Rc * Rc - y * y;
      const z = Math.sqrt(Math.max(0, radArg));
      const s = (z + rb * cosT * cosA) / sinA;
      const x = rb * cosT * sinA + s * cosA;
      const phiHeader = Math.atan2(y, z); // angle sur le collecteur depuis le sommet +Z
      return {
        theta,
        thetaDeg: theta * RAD2DEG,
        x,
        y,
        z,
        s,
        wrapX: rOuterBranch * theta,
        headerAxialX: x,
        headerArcY: rOuterHeader * phiHeader,
        phiHeaderDeg: phiHeader * RAD2DEG,
        valid: radArg >= -1e-6
      };
    }

    // Courbe haute résolution (180 points)
    const highResN = 180;
    const curve = [];
    let sMin = Infinity;
    let sMax = -Infinity;
    let xMin = Infinity;
    let xMax = -Infinity;
    let hArcMin = Infinity;
    let hArcMax = -Infinity;

    for (let i = 0; i <= highResN; i++) {
      const theta = (2 * Math.PI * i) / highResN;
      const pt = evalAtTheta(theta);
      curve.push(pt);
      if (pt.s < sMin) sMin = pt.s;
      if (pt.s > sMax) sMax = pt.s;
      if (pt.headerAxialX < xMin) xMin = pt.headerAxialX;
      if (pt.headerAxialX > xMax) xMax = pt.headerAxialX;
      if (pt.headerArcY < hArcMin) hArcMin = pt.headerArcY;
      if (pt.headerArcY > hArcMax) hArcMax = pt.headerArcY;
    }

    // Enrichir avec les hauteurs relatives
    for (const pt of curve) {
      pt.cutFromEnd = sMax - pt.s;
      pt.heightFromLow = pt.s - sMin;
      pt.lenFromRef = Math.max(0, refHeight - pt.s);
    }

    // Points discrets pour le relevé par génératrices (0 .. numGen-1)
    const generatrices = [];
    for (let i = 0; i < numGen; i++) {
      const theta = (2 * Math.PI * i) / numGen;
      const pt = evalAtTheta(theta);
      pt.index = i;
      pt.cutFromEnd = sMax - pt.s;
      pt.heightFromLow = pt.s - sMin;
      pt.lenFromRef = Math.max(0, refHeight - pt.s);
      pt.label = i === 0 ? 'Talon (+X)' :
                 (i * 360 / numGen === 90 ? 'Flanc (+Y)' :
                 (i * 360 / numGen === 180 ? 'Dos (-X)' :
                 (i * 360 / numGen === 270 ? 'Flanc (-Y)' : `G${i + 1}`)));
      generatrices.push(pt);
    }

    const circumference = Math.PI * branchOd;
    const saddleHeight = sMax - sMin;

    return {
      params: {
        headerOd, headerEp, branchOd, branchEp,
        angleDeg, eccentricity, branchFiber, headerSurface,
        numGen, refHeight
      },
      Rc,
      rb,
      overhang,
      maxEcc,
      circumference,
      sMin,
      sMax,
      saddleHeight,
      holeLengthX: xMax - xMin,
      holeArcWidthY: hArcMax - hArcMin,
      xMin, xMax, hArcMin, hArcMax,
      curve,
      generatrices
    };
  }

  /**
   * Calcule une baïonnette 2D ou 3D avec encombrement de coudes et jeu de soudure.
   */
  function computeBayonnette(params) {
    const pipeOd = Math.max(10, Number(params.pipeOd) || 88.9);
    const pipeEp = Math.max(0.5, Number(params.pipeEp) || 3.2);
    const elbowRadius = Math.max(5, Number(params.elbowRadius) || 114);
    const mode = params.mode || 'angle'; // 'angle' | 'advance'
    const offsetY = Number(params.offsetY) || 0;
    const offsetZ = Number(params.offsetZ) || 0;
    const weldGap = Math.max(0, Number(params.weldGap) ?? 2);

    const totalOffset = Math.sqrt(offsetY * offsetY + offsetZ * offsetZ);
    const rollAngleRad = Math.atan2(offsetZ, offsetY);
    const rollAngleDeg = rollAngleRad * RAD2DEG;

    let angleRad;
    let angleDeg;
    let advanceX;
    let centerToCenter; // Entraxe incliné E

    if (mode === 'advance') {
      advanceX = Math.max(1, Number(params.advanceX) || 300);
      if (totalOffset < 0.01) {
        angleRad = 0;
        angleDeg = 0;
        centerToCenter = advanceX;
      } else {
        angleRad = Math.atan2(totalOffset, advanceX);
        angleDeg = angleRad * RAD2DEG;
        centerToCenter = Math.sqrt(totalOffset * totalOffset + advanceX * advanceX);
      }
    } else {
      angleDeg = Math.min(90, Math.max(5, Number(params.angleDeg) || 45));
      angleRad = angleDeg * DEG2RAD;
      const sinB = Math.sin(angleRad);
      const tanB = Math.tan(angleRad);
      centerToCenter = totalOffset / sinB;
      advanceX = angleDeg === 90 ? 0 : totalOffset / tanB;
    }

    // Encombrement d'un coude d'angle beta : k = R * tan(beta / 2)
    const elbowTakeout = elbowRadius * Math.tan(angleRad / 2);
    // Longueur de coupe de la manchette droite (2 joints soudés -> 2 * weldGap)
    const manchetteRaw = centerToCenter - 2 * elbowTakeout;
    const manchetteCut = manchetteRaw - 2 * weldGap;

    // Déport minimal réalisable sans recouper les coudes
    const minOffset = 2 * elbowRadius * (1 - Math.cos(angleRad)) + 2 * weldGap * Math.sin(angleRad);
    const feasible = totalOffset < 0.01 ? true : manchetteCut >= -0.05;

    // Longueurs développées
    const singleElbowArc = elbowRadius * angleRad;
    const totalPipeDev = 2 * singleElbowArc + Math.max(0, manchetteCut);
    const totalEnvelopeX = advanceX + 2 * elbowTakeout;

    return {
      params: {
        pipeOd, pipeEp, elbowRadius, mode, offsetY, offsetZ, weldGap
      },
      totalOffset,
      rollAngleRad,
      rollAngleDeg,
      angleDeg,
      angleRad,
      advanceX,
      centerToCenter,
      elbowTakeout,
      manchetteRaw,
      manchetteCut,
      minOffset,
      feasible,
      singleElbowArc,
      totalPipeDev,
      totalEnvelopeX
    };
  }

  /**
   * Génère un fichier SVG exact à l'échelle 1:1 (en millimètres) pour impression du gabarit.
   */
  function buildPiquageSvg1to1(res, viewMode = 'branch') {
    const pad = 18; // mm marge
    if (viewMode === 'header') {
      const w = Math.max(40, res.holeLengthX) + pad * 2;
      const h = Math.max(40, res.holeArcWidthY) + pad * 2 + 22;
      const ox = pad - res.xMin;
      const oy = pad + 14 - res.hArcMin;

      const pts = res.curve.map(pt =>
        `${(ox + pt.headerAxialX).toFixed(2)},${(oy + pt.headerArcY).toFixed(2)}`
      ).join(' ');

      return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(1)}mm" height="${h.toFixed(1)}mm" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}">
  <rect x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="#ffffff"/>
  <text x="${pad}" y="9" font-family="monospace" font-size="4.5" fill="#0f172a">DECOUPE COLLECTEUR DN (De=${res.params.headerOd}mm) / Piquage De=${res.params.branchOd}mm | Angle=${res.params.angleDeg}deg | Excentr.=${res.params.eccentricity}mm | Echelle 1:1</text>
  <line x1="${pad}" y1="${(oy).toFixed(2)}" x2="${(w - pad).toFixed(2)}" y2="${(oy).toFixed(2)}" stroke="#94a3b8" stroke-width="0.3" stroke-dasharray="3,2"/>
  <line x1="${ox.toFixed(2)}" y1="${pad + 10}" x2="${ox.toFixed(2)}" y2="${(h - 10).toFixed(2)}" stroke="#94a3b8" stroke-width="0.3" stroke-dasharray="3,2"/>
  <polygon points="${pts}" fill="none" stroke="#d97706" stroke-width="0.6"/>
  <line x1="${pad}" y1="${(h - 6).toFixed(2)}" x2="${(pad + 50).toFixed(2)}" y2="${(h - 6).toFixed(2)}" stroke="#0f172a" stroke-width="0.6"/>
  <text x="${pad + 52}" y="${(h - 4.8).toFixed(2)}" font-family="monospace" font-size="3.5" fill="#0f172a">Témoin 50 mm</text>
</svg>`;
    }

    // Mode 'branch' : développement à plat du tube piquage (circonférence en X, hauteur en Y)
    const W = res.circumference;
    const H = Math.max(25, res.saddleHeight + 25); // 25 mm de bande de maintien pour enrouler le gabarit
    const svgW = W + pad * 2;
    const svgH = H + pad * 2 + 20;
    const baseLineY = pad + 14 + H; // bord supérieur du gabarit en haut, découpe vers le bas

    // Chemin fermé du gabarit
    const topY = pad + 14;
    const curvePts = res.curve.map(pt => {
      const px = pad + pt.wrapX;
      const py = topY + 25 + pt.cutFromEnd; // depuis le haut (trait carré) vers le bas
      return `${px.toFixed(2)},${py.toFixed(2)}`;
    });

    const pathD = [
      `M ${pad.toFixed(2)},${topY.toFixed(2)}`,
      `L ${(pad + W).toFixed(2)},${topY.toFixed(2)}`,
      ...curvePts.slice().reverse().map(p => `L ${p}`),
      'Z'
    ].join(' ');

    const genLines = res.generatrices.map(g => {
      const gx = pad + g.wrapX;
      const gy = topY + 25 + g.cutFromEnd;
      return `<line x1="${gx.toFixed(2)}" y1="${topY.toFixed(2)}" x2="${gx.toFixed(2)}" y2="${gy.toFixed(2)}" stroke="#cbd5e1" stroke-width="0.25"/>
      <text x="${gx.toFixed(2)}" y="${(topY - 1.5).toFixed(2)}" font-family="monospace" font-size="3" text-anchor="middle" fill="#334155">${Math.round(g.thetaDeg)}°</text>`;
    }).join('\n  ');

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgW.toFixed(1)}mm" height="${svgH.toFixed(1)}mm" viewBox="0 0 ${svgW.toFixed(2)} ${svgH.toFixed(2)}">
  <rect x="0" y="0" width="${svgW.toFixed(2)}" height="${svgH.toFixed(2)}" fill="#ffffff"/>
  <text x="${pad}" y="8.5" font-family="monospace" font-size="4.2" fill="#0f172a">GABARIT PIQUAGE 1:1 | Coll De=${res.params.headerOd} | Piq De=${res.params.branchOd} (C=${W.toFixed(1)}mm) | Angle=${res.params.angleDeg}° | Exc=${res.params.eccentricity}mm</text>
  ${genLines}
  <line x1="${pad}" y1="${(topY + 25).toFixed(2)}" x2="${(pad + W).toFixed(2)}" y2="${(topY + 25).toFixed(2)}" stroke="#38bdf8" stroke-width="0.3" stroke-dasharray="2,2"/>
  <path d="${pathD}" fill="rgba(245,158,11,0.08)" stroke="#0f172a" stroke-width="0.55"/>
  <line x1="${pad}" y1="${(svgH - 5).toFixed(2)}" x2="${(pad + 100).toFixed(2)}" y2="${(svgH - 5).toFixed(2)}" stroke="#0f172a" stroke-width="0.7"/>
  <text x="${pad + 102}" y="${(svgH - 3.8).toFixed(2)}" font-family="monospace" font-size="3.5" fill="#0f172a">Règle témoin = 100 mm</text>
</svg>`;
  }

  global.PipingMath = {
    computePiquage,
    computeBayonnette,
    buildPiquageSvg1to1
  };
})(window);
