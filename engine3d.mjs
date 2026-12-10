// True 3D Stickman & Parisian Room Engine (Pure JS, Canvas2D compatible in Node & Browser)

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOutCubic = (t) => {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
export const easeOutBack = (t, s = 1.70158) => {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
};

// Vector helpers
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1e-6;
const norm3 = (a) => {
  const l = len3(a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

function rotY(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}
function rotX(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}
function rotZ(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

export class Camera3D {
  constructor(width, height, opts = {}) {
    this.w = width;
    this.h = height;
    this.pos = opts.pos || [0, 170, 440];
    this.target = opts.target || [0, 150, 0];
    this.fov = opts.fov || 46;
    this.roll = opts.roll || 0;
    this.updateBasis();
  }
  updateBasis() {
    this.forward = norm3(sub3(this.target, this.pos));
    let right = norm3(cross3(this.forward, [0, 1, 0]));
    let up = cross3(right, this.forward);
    if (this.roll !== 0) {
      const c = Math.cos(this.roll), s = Math.sin(this.roll);
      const nr = add3(mul3(right, c), mul3(up, s));
      const nu = add3(mul3(up, c), mul3(right, -s));
      right = nr;
      up = nu;
    }
    this.right = right;
    this.up = up;
    this.focal = (this.h * 0.5) / Math.tan((this.fov * Math.PI) / 360);
  }
  project(p) {
    const d = sub3(p, this.pos);
    const cz = dot3(d, this.forward);
    const cx = dot3(d, this.right);
    const cy = dot3(d, this.up);
    if (cz < 12) return null;
    const scale = this.focal / cz;
    return {
      x: this.w * 0.5 + cx * scale,
      y: this.h * 0.5 - cy * scale,
      z: cz,
      scale,
      camX: cx,
      camY: cy
    };
  }
}

// Draw projected 3D polygon helper
function fillPoly3D(ctx, cam, pts3, fillStyle, strokeStyle = null, lineWidth = 1.5) {
  const proj = [];
  for (const p of pts3) {
    const q = cam.project(p);
    if (!q) return false;
    proj.push(q);
  }
  ctx.beginPath();
  ctx.moveTo(proj[0].x, proj[0].y);
  for (let i = 1; i < proj.length; i++) ctx.lineTo(proj[i].x, proj[i].y);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  return true;
}

// Draw a 3D cylindrical stick limb with soft 3D lighting
function drawLimb3D(ctx, cam, pA, pB, radiusWorld, mode = '3d', baseColor = '#231815') {
  const a = cam.project(pA);
  const b = cam.project(pB);
  if (!a || !b) return;
  const rA = Math.max(2.2, radiusWorld * a.scale);
  const rB = Math.max(2.2, radiusWorld * b.scale);
  const width = (rA + rB);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Main ink/rubber cylinder
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = mode === 'b6' ? width * 1.16 : width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // 3D cylindrical specular highlight along the lit edge
  if (mode === '3d') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * (width * 0.18);
    const ny = (dx / l) * (width * 0.18);
    ctx.strokeStyle = 'rgba(138, 118, 112, 0.42)';
    ctx.lineWidth = Math.max(1.2, width * 0.28);
    ctx.beginPath();
    ctx.moveTo(a.x + nx, a.y + ny);
    ctx.lineTo(b.x + nx, b.y + ny);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSphere3D(ctx, cam, center, radiusWorld, fillColor, mode = '3d', strokeColor = '#231815') {
  const p = cam.project(center);
  if (!p) return;
  const r = Math.max(2, radiusWorld * p.scale);
  ctx.save();
  if (mode === '3d') {
    const grad = ctx.createRadialGradient(p.x - r * 0.32, p.y - r * 0.34, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, '#5A4A46');
    grad.addColorStop(0.45, fillColor);
    grad.addColorStop(1, '#120B0A');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = fillColor;
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  if (mode === 'b6' && strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.5, r * 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

// =========================================================================
// 3D PARISIAN ENVIRONMENT & TRUE 3D EIFFEL TOWER
// =========================================================================
function drawParisianSkyAndEiffel(ctx, cam, t, mode) {
  const { w, h } = cam;
  // Sunset sky backdrop
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#6B679E');
  sky.addColorStop(0.35, '#C47C8B');
  sky.addColorStop(0.68, '#F4A67C');
  sky.addColorStop(1, '#FFE3B0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Glowing sunset sun in 3D exterior
  const sunP = cam.project([185, 290, -1050]);
  if (sunP) {
    const sr = 95 * sunP.scale;
    const sg = ctx.createRadialGradient(sunP.x, sunP.y, sr * 0.1, sunP.x, sunP.y, sr * 2.4);
    sg.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
    sg.addColorStop(0.35, 'rgba(255, 214, 148, 0.55)');
    sg.addColorStop(1, 'rgba(255, 178, 120, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunP.x, sunP.y, sr * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting warm clouds outside the window
  const clouds = [
    [-210 + Math.sin(t * 0.15) * 24, 340, -960, 125, 34],
    [130 + Math.cos(t * 0.12) * 18, 365, -990, 110, 28],
    [-40 + Math.sin(t * 0.1 + 1) * 16, 265, -940, 88, 22]
  ];
  for (const [cx, cy, cz, rx, ry] of clouds) {
    const cp = cam.project([cx, cy, cz]);
    if (!cp) continue;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 233, 206, 0.65)';
    ctx.beginPath();
    ctx.ellipse(cp.x, cp.y, rx * cp.scale, ry * cp.scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cp.x - rx * 0.42 * cp.scale, cp.y + ry * 0.18 * cp.scale, rx * 0.58 * cp.scale, ry * 0.72 * cp.scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cp.x + rx * 0.45 * cp.scale, cp.y + ry * 0.12 * cp.scale, rx * 0.52 * cp.scale, ry * 0.68 * cp.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Distant Paris rooftops silhouette
  const roofY = 75;
  const roofPts = [
    [-550, -40, -900], [-550, roofY + 35, -900], [-360, roofY + 35, -900],
    [-340, roofY + 55, -900], [-210, roofY + 55, -900], [-190, roofY + 28, -900],
    [190, roofY + 28, -900], [220, roofY + 62, -900], [380, roofY + 62, -900],
    [410, roofY + 32, -900], [560, roofY + 32, -900], [560, -40, -900]
  ];
  fillPoly3D(ctx, cam, roofPts, '#8A5C75');

  // TRUE 3D EIFFEL TOWER at (tx, ty, tz)
  drawEiffelTower3D(ctx, cam, 18, 42, -790, 395, mode);
}

function drawEiffelTower3D(ctx, cam, tx, baseY, tz, height, mode) {
  // Exponential curve half-width of the Eiffel Tower
  const halfW = (u) => {
    // u in [0, 1]
    return height * (0.21 * Math.pow(1 - u, 2.35) + 0.016);
  };
  const levels = [0, 0.14, 0.26, 0.42, 0.55, 0.72, 0.88, 0.94, 1.0];
  const cornerSigns = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ];
  const ring = (u) => {
    const hw = halfW(u);
    const y = baseY + u * height;
    return cornerSigns.map(([sx, sz]) => [tx + sx * hw, y, tz + sz * hw]);
  };

  const rings = levels.map(ring);

  ctx.save();
  // Shaded iron lattice silhouette + warm golden rim edge
  const bodyColor = mode === '3d' ? '#4C354E' : '#583E53';
  const rimColor = '#F4B684';

  // Draw 4 faces' structural struts from back to front
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    // Slight translucent iron body for upper spire
    if (i >= 4) {
      fillPoly3D(ctx, cam, [r0[3], r0[2], r1[2], r1[3]], 'rgba(72, 48, 74, 0.78)');
    }
    // Draw 4 main curved legs + cross X-braces on front face
    for (let c = 0; c < 4; c++) {
      const a = cam.project(r0[c]);
      const b = cam.project(r1[c]);
      if (!a || !b) continue;
      const isFront = c === 2 || c === 3;
      const thickness = Math.max(1.2, (isFront ? 5.2 : 3.4) * (1 - levels[i] * 0.55) * a.scale * 1.4);
      ctx.strokeStyle = isFront ? bodyColor : '#674B68';
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Golden sunset rim highlight on right-facing front leg
      if (c === 2) {
        ctx.strokeStyle = rimColor;
        ctx.lineWidth = Math.max(0.8, thickness * 0.34);
        ctx.beginPath();
        ctx.moveTo(a.x + 1.2, a.y);
        ctx.lineTo(b.x + 1.2, b.y);
        ctx.stroke();
      }
    }
    // Horizontal girders & lattice X on front face (indices 3 & 2)
    const f0L = cam.project(r0[3]);
    const f0R = cam.project(r0[2]);
    const f1L = cam.project(r1[3]);
    const f1R = cam.project(r1[2]);
    if (f0L && f0R && f1L && f1R) {
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = Math.max(1.0, 2.2 * f0L.scale * 1.4);
      ctx.beginPath();
      if (i > 0) {
        ctx.moveTo(f0L.x, f0L.y); ctx.lineTo(f0R.x, f0R.y);
      }
      if (i >= 1 && i <= 6) {
        ctx.moveTo(f0L.x, f0L.y); ctx.lineTo(f1R.x, f1R.y);
        ctx.moveTo(f0R.x, f0R.y); ctx.lineTo(f1L.x, f1L.y);
      }
      ctx.stroke();
    }
  }

  // Iconic lower arch between front legs
  const pBL = cam.project([tx - halfW(0) * 0.78, baseY, tz + halfW(0)]);
  const pBR = cam.project([tx + halfW(0) * 0.78, baseY, tz + halfW(0)]);
  const pTop = cam.project([tx, baseY + height * 0.22, tz + halfW(0.22)]);
  if (pBL && pBR && pTop) {
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = Math.max(2, 5.5 * pTop.scale * 1.4);
    ctx.beginPath();
    ctx.moveTo(pBL.x, pBL.y);
    ctx.quadraticCurveTo(pTop.x, pTop.y - (pBL.y - pTop.y) * 0.32, pBR.x, pBR.y);
    ctx.stroke();
  }

  // Observation decks (1st & 2nd floor)
  for (const deckU of [0.26, 0.55]) {
    const hw = halfW(deckU) * 1.15;
    const y0 = baseY + deckU * height - 4;
    const y1 = baseY + deckU * height + 7;
    fillPoly3D(
      ctx,
      cam,
      [
        [tx - hw, y0, tz + hw],
        [tx + hw, y0, tz + hw],
        [tx + hw, y1, tz + hw],
        [tx - hw, y1, tz + hw]
      ],
      '#3F2B43',
      rimColor,
      1.1
    );
  }
  // Antenna spire
  const sA = cam.project([tx, baseY + height, tz]);
  const sB = cam.project([tx, baseY + height * 1.11, tz]);
  if (sA && sB) {
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = Math.max(1.2, 2.2 * sA.scale);
    ctx.beginPath();
    ctx.moveTo(sA.x, sA.y);
    ctx.lineTo(sB.x, sB.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParisianRoom3D(ctx, cam, t, mode) {
  const wallZ = -230;
  const sideX = 340;
  const ceilY = 430;
  const winL = -112;
  const winR = 112;
  const winBot = 82;
  const winArchBase = 265;
  const winArchR = 112;

  // 1. Floor (y = 0) with warm Parisian oak parquet planks
  const floorQuad = [
    [-sideX, 0, wallZ],
    [sideX, 0, wallZ],
    [sideX, 0, 480],
    [-sideX, 0, 480]
  ];
  const fGrad = ctx.createLinearGradient(0, cam.h * 0.55, 0, cam.h);
  fGrad.addColorStop(0, '#9E6444');
  fGrad.addColorStop(0.55, '#864E34');
  fGrad.addColorStop(1, '#5D3321');
  fillPoly3D(ctx, cam, floorQuad, fGrad);

  // Perspective floor planks
  ctx.save();
  ctx.strokeStyle = 'rgba(58, 28, 16, 0.34)';
  ctx.lineWidth = 1.5;
  for (let px = -300; px <= 300; px += 46) {
    const a = cam.project([px, 0, wallZ]);
    const b = cam.project([px, 0, 320]);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  for (let pz = -180; pz <= 260; pz += 58) {
    const a = cam.project([-sideX, 0, pz]);
    const b = cam.project([sideX, 0, pz]);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Sunlit floor light trapezoid from arched window
  fillPoly3D(
    ctx,
    cam,
    [
      [winL + 10, 0.5, wallZ + 8],
      [winR - 10, 0.5, wallZ + 8],
      [winR + 65, 0.5, 120],
      [winL - 35, 0.5, 120]
    ],
    'rgba(255, 222, 162, 0.22)'
  );
  ctx.restore();

  // 2. Back wall surrounding the arched window (built from clean polygons around the arch!)
  const wallColor = mode === '3d' ? '#E4C2A2' : '#E7C8AA';
  const wallEdge = mode === 'b6' ? '#4C332B' : 'rgba(72, 46, 36, 0.35)';
  // Left wall slab
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ], [winL, 0, wallZ], [winL, ceilY, wallZ], [-sideX, ceilY, wallZ]], wallColor);
  // Right wall slab
  fillPoly3D(ctx, cam, [[winR, 0, wallZ], [sideX, 0, wallZ], [sideX, ceilY, wallZ], [winR, ceilY, wallZ]], '#D9B391');
  // Under-window wall slab
  fillPoly3D(ctx, cam, [[winL - 2, 0, wallZ], [winR + 2, 0, wallZ], [winR + 2, winBot, wallZ], [winL - 2, winBot, wallZ]], '#DBB695');
  // Spandrel above the arch
  const archPts = [];
  archPts.push([winL - 2, ceilY, wallZ]);
  archPts.push([winR + 2, ceilY, wallZ]);
  archPts.push([winR + 2, winArchBase, wallZ]);
  for (let i = 0; i <= 16; i++) {
    const ang = (i / 16) * Math.PI;
    archPts.push([Math.cos(ang) * winArchR, winArchBase + Math.sin(ang) * winArchR, wallZ]);
  }
  archPts.push([winL - 2, winArchBase, wallZ]);
  fillPoly3D(ctx, cam, archPts, '#DFBA99');

  // Wainscot wood paneling on lower back wall
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ + 1], [sideX, 0, wallZ + 1], [sideX, 74, wallZ + 1], [-sideX, 74, wallZ + 1]], '#B98766', wallEdge, 1.8);
  fillPoly3D(ctx, cam, [[-sideX, 72, wallZ + 2], [sideX, 72, wallZ + 2], [sideX, 82, wallZ + 2], [-sideX, 82, wallZ + 2]], '#C99B78', wallEdge, 1.4);

  // Side walls (left & right angled in 3D perspective)
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ], [-sideX, 0, 320], [-sideX, ceilY, 320], [-sideX, ceilY, wallZ]], '#C99E7F', wallEdge, 1.5);
  fillPoly3D(ctx, cam, [[sideX, 0, wallZ], [sideX, 0, 320], [sideX, ceilY, 320], [sideX, ceilY, wallZ]], '#BA8F70', wallEdge, 1.5);

  // Framed golden painting on left back wall
  fillPoly3D(ctx, cam, [[-265, 165, wallZ + 3], [-155, 165, wallZ + 3], [-155, 290, wallZ + 3], [-265, 290, wallZ + 3]], '#B57B3A', '#3B231A', 2.4);
  fillPoly3D(ctx, cam, [[-255, 175, wallZ + 4], [-165, 175, wallZ + 4], [-165, 280, wallZ + 4], [-255, 280, wallZ + 4]], '#4F6C7A');
  // Mini floral motif in painting
  const fp = cam.project([-210, 228, wallZ + 5]);
  if (fp) {
    ctx.save();
    ctx.fillStyle = '#F2B86B';
    ctx.beginPath();
    ctx.arc(fp.x, fp.y - 12 * fp.scale, 13 * fp.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D9665B';
    ctx.beginPath();
    ctx.arc(fp.x - 14 * fp.scale, fp.y + 4 * fp.scale, 10 * fp.scale, 0, Math.PI * 2);
    ctx.arc(fp.x + 15 * fp.scale, fp.y + 6 * fp.scale, 9 * fp.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Arched window iron frame & mullions
  ctx.save();
  ctx.strokeStyle = '#382420';
  ctx.lineWidth = mode === 'b6' ? 5 : 4;
  ctx.beginPath();
  const wBL = cam.project([winL, winBot, wallZ + 2]);
  const wBR = cam.project([winR, winBot, wallZ + 2]);
  if (wBL && wBR) {
    ctx.moveTo(wBL.x, wBL.y);
    for (let i = 0; i <= 18; i++) {
      const ang = Math.PI - (i / 18) * Math.PI;
      const p = cam.project([Math.cos(ang) * winArchR, winArchBase + Math.sin(ang) * winArchR, wallZ + 2]);
      if (p) ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(wBR.x, wBR.y);
    ctx.closePath();
    ctx.stroke();
  }
  // Vertical & horizontal mullions
  const mullions = [
    [[0, winBot, wallZ + 2], [0, winArchBase + winArchR, wallZ + 2]],
    [[winL, 178, wallZ + 2], [winR, 178, wallZ + 2]],
    [[winL, winArchBase, wallZ + 2], [winR, winArchBase, wallZ + 2]]
  ];
  ctx.lineWidth = 2.6;
  for (const [a3, b3] of mullions) {
    const a = cam.project(a3), b = cam.project(b3);
    if (a && b) {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.restore();

  // Draped crimson velvet curtains flanking the arched window
  const drawCurtain = (side) => {
    const s = side; // -1 left, +1 right
    const sway = Math.sin(t * 1.4 + s) * 2.5;
    const pts = [
      [s * 145, 395, wallZ + 12],
      [s * 86, 395, wallZ + 12],
      [s * (98 + sway * 0.4), 250, wallZ + 14],
      [s * (114 + sway * 0.6), 175, wallZ + 16],
      [s * (102 + sway), 24, wallZ + 14],
      [s * 155, 24, wallZ + 12]
    ];
    fillPoly3D(ctx, cam, pts, s < 0 ? '#A93A4F' : '#963144', '#381B22', mode === 'b6' ? 2.5 : 1.5);
    // Soft highlight fold
    const fold = [
      [s * 124, 390, wallZ + 14],
      [s * 105, 390, wallZ + 14],
      [s * (116 + sway * 0.5), 178, wallZ + 18],
      [s * (126 + sway * 0.8), 28, wallZ + 15]
    ];
    fillPoly3D(ctx, cam, fold, 'rgba(235, 118, 134, 0.28)');
  };
  drawCurtain(-1);
  drawCurtain(1);

  // Volumetric golden sunbeam streaming into the 3D room
  ctx.save();
  const beamPts = [
    [winL + 15, winArchBase + 30, wallZ + 6],
    [winR - 10, winArchBase + 40, wallZ + 6],
    [winR + 95, 10, 140],
    [winL - 30, 10, 140]
  ];
  const bp0 = cam.project(beamPts[0]);
  const bp2 = cam.project(beamPts[2]);
  if (bp0 && bp2) {
    const bg = ctx.createLinearGradient(bp0.x, bp0.y, bp2.x, bp2.y);
    bg.addColorStop(0, 'rgba(255, 232, 178, 0.22)');
    bg.addColorStop(0.65, 'rgba(255, 218, 150, 0.09)');
    bg.addColorStop(1, 'rgba(255, 210, 140, 0)');
    fillPoly3D(ctx, cam, beamPts, bg);
  }
  ctx.restore();

  // Mid-background plush crimson Parisian sofa behind left side
  drawSofa3D(ctx, cam, -210, 0, -145, mode);
}

function drawSofa3D(ctx, cam, cx, cy, cz, mode) {
  const stroke = mode === 'b6' ? '#2F191C' : 'rgba(42,20,22,0.5)';
  // Backrest
  fillPoly3D(ctx, cam, [[cx - 72, cy + 40, cz - 26], [cx + 72, cy + 40, cz - 26], [cx + 68, cy + 106, cz - 24], [cx - 68, cy + 106, cz - 24]], '#9E2B3E', stroke, 2);
  // Seat cushion top
  fillPoly3D(ctx, cam, [[cx - 74, cy + 44, cz - 24], [cx + 74, cy + 44, cz - 24], [cx + 78, cy + 44, cz + 26], [cx - 78, cy + 44, cz + 26]], '#BC3B50', stroke, 1.8);
  // Seat front
  fillPoly3D(ctx, cam, [[cx - 78, cy + 16, cz + 26], [cx + 78, cy + 16, cz + 26], [cx + 78, cy + 44, cz + 26], [cx - 78, cy + 44, cz + 26]], '#842031', stroke, 2);
}

// =========================================================================
// 3D FOREGROUND NEGOTIATION DESK & PROPS
// =========================================================================
function drawDesk3D(ctx, cam, mode) {
  const xL = -102, xR = 102, zB = 46, zF = 104, topY = 82, thick = 11;
  const stroke = mode === 'b6' ? '#2A1914' : 'rgba(38, 22, 16, 0.55)';
  // Soft shadow on floor beneath desk
  fillPoly3D(ctx, cam, [[xL - 12, 0.8, zB - 6], [xR + 12, 0.8, zB - 6], [xR + 18, 0.8, zF + 14], [xL - 18, 0.8, zF + 14]], 'rgba(38, 18, 14, 0.34)');

  // 4 Legs (back legs first, then front legs)
  const drawLeg = (lx, lz, shade) => {
    const w = 6;
    fillPoly3D(ctx, cam, [[lx - w, 0, lz + w], [lx + w, 0, lz + w], [lx + w, topY - thick, lz + w], [lx - w, topY - thick, lz + w]], shade, stroke, 1.6);
  };
  drawLeg(xL + 14, zB + 8, '#532E1C');
  drawLeg(xR - 14, zB + 8, '#532E1C');
  drawLeg(xL + 14, zF - 10, '#6B3D26');
  drawLeg(xR - 14, zF - 10, '#6B3D26');

  // Tabletop top face (with warm lighting gradient)
  const pTL = cam.project([xL, topY, zB]);
  const pBR = cam.project([xR, topY, zF]);
  let topFill = '#A1623B';
  if (pTL && pBR) {
    const tg = ctx.createLinearGradient(pTL.x, pTL.y, pBR.x, pBR.y);
    tg.addColorStop(0, '#B8764A');
    tg.addColorStop(0.55, '#9B5D38');
    tg.addColorStop(1, '#7D4729');
    topFill = tg;
  }
  fillPoly3D(ctx, cam, [[xL, topY, zB], [xR, topY, zB], [xR, topY, zF], [xL, topY, zF]], topFill, stroke, 2.0);
  // Tabletop front apron thickness
  fillPoly3D(ctx, cam, [[xL, topY - thick, zF], [xR, topY - thick, zF], [xR, topY, zF], [xL, topY, zF]], '#6E3E24', stroke, 2.0);
  // Tabletop left/right edge
  fillPoly3D(ctx, cam, [[xL, topY - thick, zB], [xL, topY - thick, zF], [xL, topY, zF], [xL, topY, zB]], '#5C331D', stroke, 1.6);
  fillPoly3D(ctx, cam, [[xR, topY - thick, zF], [xR, topY - thick, zB], [xR, topY, zB], [xR, topY, zF]], '#5C331D', stroke, 1.6);

  // Vintage brass desk lamp on right edge of desk
  const lampX = 82, lampZ = 66;
  const baseP = cam.project([lampX, topY + 2, lampZ]);
  const shadeP = cam.project([lampX, topY + 34, lampZ]);
  if (baseP && shadeP) {
    ctx.save();
    // Warm lamp ambient glow
    const lg = ctx.createRadialGradient(shadeP.x, shadeP.y + 8 * shadeP.scale, 2, shadeP.x, shadeP.y + 8 * shadeP.scale, 64 * shadeP.scale);
    lg.addColorStop(0, 'rgba(255, 224, 130, 0.42)');
    lg.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(shadeP.x, shadeP.y + 8 * shadeP.scale, 64 * shadeP.scale, 0, Math.PI * 2);
    ctx.fill();
    // Stem
    ctx.strokeStyle = '#C9973A';
    ctx.lineWidth = Math.max(2, 4.5 * baseP.scale);
    ctx.beginPath();
    ctx.moveTo(baseP.x, baseP.y);
    ctx.lineTo(shadeP.x, shadeP.y);
    ctx.stroke();
    // Base disc
    ctx.fillStyle = '#B5822D';
    ctx.beginPath();
    ctx.ellipse(baseP.x, baseP.y, 12 * baseP.scale, 5 * baseP.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    // Emerald banker's lampshade
    ctx.fillStyle = '#2E7A56';
    ctx.strokeStyle = '#1D3326';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(shadeP.x, shadeP.y, 17 * shadeP.scale, 10 * shadeP.scale, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawContract3D(ctx, cam, center, yaw = 0, pitch = 0, roll = 0, scaleMul = 1, mode = '3d') {
  const hw = 18 * scaleMul;
  const hh = 24 * scaleMul;
  const local = [
    [-hw, -hh, 0],
    [hw, -hh, 0],
    [hw, hh, 0],
    [-hw, hh, 0]
  ];
  const xform = (pt) => add3(center, rotY(rotX(rotZ(pt, roll), pitch), yaw));
  const corners = local.map(xform);
  fillPoly3D(ctx, cam, corners, '#FFF4D8', '#2C1E19', mode === 'b6' ? 2.8 : 2.1);

  // Red official header line & text squiggles
  const lines = [
    [[-hw * 0.65, hh * 0.58, 0.5], [hw * 0.65, hh * 0.58, 0.5], '#C83232', 2.6],
    [[-hw * 0.65, hh * 0.25, 0.5], [hw * 0.55, hh * 0.25, 0.5], '#4B3A32', 1.8],
    [[-hw * 0.65, 0, 0.5], [hw * 0.62, 0, 0.5], '#4B3A32', 1.8],
    [[-hw * 0.65, -hh * 0.25, 0.5], [hw * 0.22, -hh * 0.25, 0.5], '#4B3A32', 1.8]
  ];
  for (const [a3, b3, col, lw] of lines) {
    const a = cam.project(xform(a3));
    const b = cam.project(xform(b3));
    if (a && b) {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.2, lw * a.scale * 0.9);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.restore();
    }
  }
  // Red wax seal
  const sealP = cam.project(xform([hw * 0.42, -hh * 0.48, 0.8]));
  if (sealP) {
    const r = Math.max(2.5, 6.2 * scaleMul * sealP.scale);
    ctx.save();
    ctx.fillStyle = '#D9342C';
    ctx.strokeStyle = '#591411';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sealP.x, sealP.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawBriefcase3D(ctx, cam, center, yaw = 0, openAmt = 0, mode = '3d') {
  const hw = 28, hh = 19, hd = 11;
  const xf = (p) => add3(center, rotY(p, yaw));
  const stroke = '#23140E';
  // Bottom/body box
  const front = [[-hw, 0, hd], [hw, 0, hd], [hw, hh * 2, hd], [-hw, hh * 2, hd]].map(xf);
  const top = [[-hw, hh * 2, -hd], [hw, hh * 2, -hd], [hw, hh * 2, hd], [-hw, hh * 2, hd]].map(xf);
  const sideR = [[hw, 0, hd], [hw, 0, -hd], [hw, hh * 2, -hd], [hw, hh * 2, hd]].map(xf);
  const sideL = [[-hw, 0, -hd], [-hw, 0, hd], [-hw, hh * 2, hd], [-hw, hh * 2, -hd]].map(xf);

  // Soft shadow underneath
  fillPoly3D(ctx, cam, [[-hw - 6, 0.6, -hd - 4], [hw + 6, 0.6, -hd - 4], [hw + 8, 0.6, hd + 6], [-hw - 8, 0.6, hd + 6]].map(xf), 'rgba(25, 12, 8, 0.35)');
  fillPoly3D(ctx, cam, sideL, '#4A2818', stroke, 1.8);
  fillPoly3D(ctx, cam, sideR, '#4A2818', stroke, 1.8);
  fillPoly3D(ctx, cam, top, openAmt > 0.2 ? '#429B56' : '#6E3E24', stroke, 2);
  fillPoly3D(ctx, cam, front, '#5B311B', stroke, 2.2);

  // Brass latches & handle
  for (const lx of [-15, 15]) {
    const lp = cam.project(xf([lx, hh * 1.68, hd + 0.8]));
    if (lp) {
      ctx.fillStyle = '#F2C14E';
      ctx.strokeStyle = '#3A250A';
      ctx.lineWidth = 1.3;
      const rw = 4.5 * lp.scale;
      const rh = 6 * lp.scale;
      ctx.fillRect(lp.x - rw, lp.y - rh, rw * 2, rh * 2);
      ctx.strokeRect(lp.x - rw, lp.y - rh, rw * 2, rh * 2);
    }
  }
  const hA = cam.project(xf([-9, hh * 2, 0]));
  const hB = cam.project(xf([9, hh * 2, 0]));
  const hM = cam.project(xf([0, hh * 2 + 12, 0]));
  if (hA && hB && hM) {
    ctx.save();
    ctx.strokeStyle = '#3B1E11';
    ctx.lineWidth = Math.max(2.5, 4.5 * hM.scale);
    ctx.beginPath();
    ctx.moveTo(hA.x, hA.y);
    ctx.quadraticCurveTo(hM.x, hM.y - 6 * hM.scale, hB.x, hB.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFlyingBanknote3D(ctx, cam, pos, yaw, pitch, roll) {
  const hw = 13, hh = 6.5;
  const xf = (p) => add3(pos, rotY(rotX(rotZ(p, roll), pitch), yaw));
  fillPoly3D(ctx, cam, [[-hw, -hh, 0], [hw, -hh, 0], [hw, hh, 0], [-hw, hh, 0]].map(xf), '#69B86D', '#1E4A25', 1.6);
  const cp = cam.project(pos);
  if (cp) {
    ctx.save();
    ctx.fillStyle = '#D9F5C4';
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, Math.max(1.8, 3.6 * cp.scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// =========================================================================
// TRUE 3D ARTICULATED STICKMAN RIG WITH SPHERICAL MEME FACE MAPPING
// =========================================================================
export function drawStickman3D(ctx, cam, actor, t, mode = '3d') {
  const {
    pos = [0, 0, 0],
    bodyYaw = 0,
    bodyLean = 0, // forward/side tilt
    bobY = 0,
    headYaw = 0,
    headPitch = 0,
    headRoll = 0,
    expression = 'smug',
    talkAmt = 0,
    blink = 0,
    suitColor = '#C9303B',
    suitShadow = '#821A2A',
    suitHighlight = '#E8565E',
    tieColor = '#1E7D5C',
    hairStyle = 'victor', // 'victor' | 'bowler'
    armL = [[-22, 138, 0], [-42, 108, 12], [-34, 86, 26]],
    armR = [[22, 138, 0], [44, 112, 16], [52, 128, 34]],
    legL = [[-13, 66, 0], [-16, 34, 2], [-18, 4, 4]],
    legR = [[13, 66, 0], [16, 34, -2], [18, 4, -2]],
    squash = 1.0,
    heldProp = null // 'contract' | 'briefcase'
  } = actor;

  const toWorld = (localPt) => {
    let p = [localPt[0] / Math.sqrt(squash), localPt[1] * squash + bobY, localPt[2] / Math.sqrt(squash)];
    p = rotZ(p, bodyLean);
    p = rotY(p, bodyYaw);
    return add3(pos, p);
  };

  // 0. Soft 3D contact shadow on floor y = 0
  const shP = cam.project([pos[0], 0.8, pos[2]]);
  if (shP) {
    ctx.save();
    ctx.fillStyle = 'rgba(34, 16, 14, 0.34)';
    ctx.beginPath();
    ctx.ellipse(shP.x, shP.y, 40 * shP.scale, 13 * shP.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Transform joints to world space
  const wLegL = legL.map(toWorld);
  const wLegR = legR.map(toWorld);
  const wArmL = armL.map(toWorld);
  const wArmR = armR.map(toWorld);
  const torsoCenterW = toWorld([0, 108, 0]);
  const headCenterW = toWorld([0, 198, 2]);

  const torsoProj = cam.project(torsoCenterW);
  const armLProj = cam.project(wArmL[1]);
  const armRProj = cam.project(wArmR[1]);
  if (!torsoProj) return;

  // Limb thickness matching Sample-1 sturdy weight
  const limbR = 4.6;

  // Build depth-sorted drawables for this character (legs, back arm, 3D coat torso, front arm, 3D head)
  const parts = [];

  // Legs
  parts.push({
    z: (cam.project(wLegL[1])?.z || torsoProj.z) + 4,
    draw: () => {
      drawLimb3D(ctx, cam, wLegL[0], wLegL[1], limbR, mode);
      drawLimb3D(ctx, cam, wLegL[1], wLegL[2], limbR * 0.96, mode);
      drawShoe3D(ctx, cam, wLegL[2], bodyYaw - 0.12, mode);
    }
  });
  parts.push({
    z: (cam.project(wLegR[1])?.z || torsoProj.z) + 4,
    draw: () => {
      drawLimb3D(ctx, cam, wLegR[0], wLegR[1], limbR, mode);
      drawLimb3D(ctx, cam, wLegR[1], wLegR[2], limbR * 0.96, mode);
      drawShoe3D(ctx, cam, wLegR[2], bodyYaw + 0.12, mode);
    }
  });

  // Arms (depth sorted naturally against torso!)
  const drawArmBundle = (wArm, propHere) => {
    drawLimb3D(ctx, cam, wArm[0], wArm[1], limbR, mode);
    drawLimb3D(ctx, cam, wArm[1], wArm[2], limbR * 0.95, mode);
    drawSphere3D(ctx, cam, wArm[2], 9.4, '#241815', mode);
    if (propHere === 'contract') {
      drawContract3D(ctx, cam, add3(wArm[2], [0, 18, 4]), bodyYaw * 0.65, 0.05, 0.12, 1.08, mode);
    } else if (propHere === 'briefcase') {
      drawBriefcase3D(ctx, cam, add3(wArm[2], [0, -34, 4]), bodyYaw, 0, mode);
    }
  };

  parts.push({
    z: armLProj ? armLProj.z : torsoProj.z,
    draw: () => drawArmBundle(wArmL, heldProp === 'left-contract' ? 'contract' : heldProp === 'left-briefcase' ? 'briefcase' : null)
  });
  parts.push({
    z: armRProj ? armRProj.z : torsoProj.z,
    draw: () => drawArmBundle(wArmR, heldProp === 'right-contract' ? 'contract' : heldProp === 'right-briefcase' ? 'briefcase' : null)
  });

  // 3D Tailored Suit Coat Torso (true 3D frustum silhouette with directional 3D lighting, lapels, shirt V, tie & buttons!)
  parts.push({
    z: torsoProj.z,
    draw: () => drawSuitTorso3D(ctx, cam, toWorld, bodyYaw, suitColor, suitShadow, suitHighlight, tieColor, hairStyle, mode)
  });

  // 3D Ovoid Matte-White Head + Spherical Face + 3D Hair / Bowler Hat
  const headProj = cam.project(headCenterW);
  if (headProj) {
    parts.push({
      z: headProj.z - 6, // head cleanly overlaps collar chin-pivot
      draw: () =>
        drawHead3D(ctx, cam, headCenterW, {
          totalYaw: bodyYaw + headYaw,
          headPitch,
          headRoll: headRoll + bodyLean * 0.5,
          expression,
          talkAmt,
          blink,
          hairStyle,
          t,
          mode,
          squash
        })
    });
  }

  parts.sort((a, b) => b.z - a.z);
  for (const p of parts) p.draw();
}

function drawShoe3D(ctx, cam, footW, yaw, mode) {
  const heel = cam.project(add3(footW, rotY([0, 3, -5], yaw)));
  const toe = cam.project(add3(footW, rotY([0, 3, 14], yaw)));
  if (!heel || !toe) return;
  const r = Math.max(4, 7.2 * heel.scale);
  ctx.save();
  ctx.strokeStyle = '#211513';
  ctx.lineWidth = r * 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(heel.x, heel.y);
  ctx.lineTo(toe.x, toe.y);
  ctx.stroke();
  if (mode === '3d') {
    ctx.strokeStyle = 'rgba(255, 232, 200, 0.34)';
    ctx.lineWidth = r * 0.36;
    ctx.beginPath();
    ctx.moveTo(heel.x, heel.y - r * 0.35);
    ctx.lineTo(toe.x, toe.y - r * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSuitTorso3D(ctx, cam, toWorld, bodyYaw, suitColor, suitShadow, suitHighlight, tieColor, style, mode) {
  // Build 3D closed-contour coat silhouette using cylindrical slices so it looks solid from any 3D angle
  const topY = 152, botY = 62;
  const topRx = 23, topRz = 18;
  const botRx = 37, botRz = 26;
  const segs = 14;
  const topRing = [];
  const botRing = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const tp = cam.project(toWorld([Math.cos(a) * topRx, topY, Math.sin(a) * topRz]));
    const bp = cam.project(toWorld([Math.cos(a) * botRx, botY, Math.sin(a) * botRz]));
    if (!tp || !bp) return;
    topRing.push(tp);
    botRing.push(bp);
  }

  // Compute outer left/right silhouette bounds in screen space
  let tMin = topRing[0], tMax = topRing[0], bMin = botRing[0], bMax = botRing[0];
  for (let i = 1; i < segs; i++) {
    if (topRing[i].x < tMin.x) tMin = topRing[i];
    if (topRing[i].x > tMax.x) tMax = topRing[i];
    if (botRing[i].x < bMin.x) bMin = botRing[i];
    if (botRing[i].x > bMax.x) bMax = botRing[i];
  }
  const midBot = cam.project(toWorld([0, botY - 3, botRz]));
  const midTop = cam.project(toWorld([0, topY + 2, 0]));
  if (!midBot || !midTop) return;

  ctx.save();
  // Coat body path (trapezoid with slightly curved hem & shoulders)
  ctx.beginPath();
  ctx.moveTo(tMin.x, tMin.y);
  ctx.quadraticCurveTo(midTop.x, midTop.y - 4 * midTop.scale, tMax.x, tMax.y);
  ctx.lineTo(bMax.x, bMax.y);
  ctx.quadraticCurveTo(midBot.x, midBot.y + 6 * midBot.scale, bMin.x, bMin.y);
  ctx.closePath();

  // 3D cylindrical coat lighting gradient
  const grad = ctx.createLinearGradient(bMin.x, midTop.y, bMax.x, midBot.y);
  if (mode === '3d') {
    grad.addColorStop(0, suitHighlight);
    grad.addColorStop(0.45, suitColor);
    grad.addColorStop(0.88, suitShadow);
    grad.addColorStop(1, '#3B0F1A');
  } else {
    grad.addColorStop(0, suitColor);
    grad.addColorStop(0.75, suitColor);
    grad.addColorStop(1, suitShadow);
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#271715';
  ctx.lineWidth = mode === 'b6' ? Math.max(2.6, 3.8 * midTop.scale) : Math.max(1.8, 2.5 * midTop.scale);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Front face normal visibility check for shirt V, lapels, tie & gold buttons
  const frontDir = rotY([0, 0, 1], bodyYaw);
  const toCam = norm3(sub3(cam.pos, toWorld([0, 118, 0])));
  if (dot3(frontDir, toCam) > -0.15) {
    // Cream dress shirt V-neck
    const sL = toWorld([-12, 150, 16]);
    const sR = toWorld([12, 150, 16]);
    const sB = toWorld([0, 108, 22]);
    fillPoly3D(ctx, cam, [sL, sR, sB], '#FAF0DC', '#2B1B18', 1.6);

    // Tailored coat lapels
    fillPoly3D(ctx, cam, [toWorld([-13, 151, 16]), toWorld([-22, 134, 15]), toWorld([-10, 128, 19]), toWorld([0, 108, 22.5])], suitHighlight, '#2B1B18', 1.6);
    fillPoly3D(ctx, cam, [toWorld([13, 151, 16]), toWorld([22, 134, 15]), toWorld([10, 128, 19]), toWorld([0, 108, 22.5])], suitColor, '#2B1B18', 1.6);

    // Tie or Bowtie
    if (style === 'victor') {
      fillPoly3D(ctx, cam, [toWorld([-3.5, 148, 18.5]), toWorld([3.5, 148, 18.5]), toWorld([5.5, 122, 22]), toWorld([0, 113, 23]), toWorld([-5.5, 122, 22])], tieColor, '#1D2924', 1.5);
    } else {
      // Bowtie for Scrap Dealer
      fillPoly3D(ctx, cam, [toWorld([-11, 149, 18.5]), toWorld([-1, 143, 19.5]), toWorld([-11, 137, 19.5])], tieColor, '#261414', 1.4);
      fillPoly3D(ctx, cam, [toWorld([11, 149, 18.5]), toWorld([1, 143, 19.5]), toWorld([11, 137, 19.5])], tieColor, '#261414', 1.4);
    }

    // Center coat seam & 2 gold brass buttons
    const seamA = cam.project(toWorld([0, 108, 22.5]));
    const seamB = cam.project(toWorld([-2, 62, 26]));
    if (seamA && seamB) {
      ctx.strokeStyle = 'rgba(42, 20, 18, 0.72)';
      ctx.lineWidth = Math.max(1.4, 2.1 * seamA.scale);
      ctx.beginPath(); ctx.moveTo(seamA.x, seamA.y); ctx.lineTo(seamB.x, seamB.y); ctx.stroke();
    }
    for (const by of [95, 79]) {
      const bp = cam.project(toWorld([7, by, 24.5]));
      if (bp) {
        const br = Math.max(2.6, 4.4 * bp.scale);
        ctx.fillStyle = '#F7BE38';
        ctx.strokeStyle = '#4B2B11';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawHead3D(ctx, cam, center, opts) {
  const { totalYaw, headPitch, headRoll, expression, talkAmt, blink, hairStyle, t, mode, squash } = opts;
  const rx = 46 / Math.sqrt(squash);
  const ry = 40.5 * squash;
  const rz = 43 / Math.sqrt(squash);

  const cProj = cam.project(center);
  if (!cProj) return;
  const sRx = rx * cProj.scale;
  const sRy = ry * cProj.scale;

  // Transform a spherical point (theta = horiz angle around Y, phi = elev angle) on the 3D head ellipsoid
  const headPoint = (theta, phi, rMul = 1.0) => {
    const cp = Math.cos(phi);
    let p = [
      Math.sin(theta) * cp * rx * rMul,
      Math.sin(phi) * ry * rMul,
      Math.cos(theta) * cp * rz * rMul
    ];
    p = rotZ(p, headRoll);
    p = rotX(p, headPitch);
    p = rotY(p, totalYaw);
    return add3(center, p);
  };
  const headNormal = (theta, phi) => {
    const cp = Math.cos(phi);
    let n = [Math.sin(theta) * cp, Math.sin(phi), Math.cos(theta) * cp];
    n = rotZ(n, headRoll);
    n = rotX(n, headPitch);
    n = rotY(n, totalYaw);
    return norm3(n);
  };

  ctx.save();
  // 1. Matte-White 3D Shaded Ovoid Head
  ctx.save();
  ctx.translate(cProj.x, cProj.y);
  ctx.rotate(-headRoll);
  ctx.beginPath();
  ctx.ellipse(0, 0, sRx, sRy, 0, 0, Math.PI * 2);

  if (mode === '3d') {
    // Rich Ricks-Clips-style soft volumetric 3D matte-clay sphere shading!
    const hg = ctx.createRadialGradient(-sRx * 0.28, -sRy * 0.34, sRx * 0.08, sRx * 0.08, sRy * 0.12, sRx * 1.18);
    hg.addColorStop(0, '#FFFFFF');
    hg.addColorStop(0.52, '#FAF5EF');
    hg.addColorStop(0.80, '#E3DAE8'); // pale cool violet underside bounce
    hg.addColorStop(0.95, '#C8BDD3');
    hg.addColorStop(1, '#F5D8B8'); // warm sunset rim light
    ctx.fillStyle = hg;
  } else {
    // B6 matte gouache near-white with pale violet underside crescent
    const hg = ctx.createLinearGradient(0, -sRy, 0, sRy);
    hg.addColorStop(0, '#FCF8F2');
    hg.addColorStop(0.74, '#F7F1EB');
    hg.addColorStop(1, '#DED5E5');
    ctx.fillStyle = hg;
  }
  ctx.fill();

  // Warm rim glow arc on lit right-top edge in 3D mode
  if (mode === '3d') {
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.55)';
    ctx.lineWidth = Math.max(1.5, sRx * 0.055);
    ctx.beginPath();
    ctx.ellipse(0, 0, sRx * 0.96, sRy * 0.96, 0, -Math.PI * 0.65, Math.PI * 0.15);
    ctx.stroke();
  }

  // Head outline
  ctx.strokeStyle = '#2B1D19';
  ctx.lineWidth = mode === 'b6' ? Math.max(2.8, sRx * 0.082) : Math.max(1.8, sRx * 0.048);
  ctx.beginPath();
  ctx.ellipse(0, 0, sRx, sRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 2. Spherical-Projected Dynamic Meme Face Features
  const toCam = norm3(sub3(cam.pos, center));
  const faceVisible = dot3(headNormal(0, 0), toCam);

  if (faceVisible > 0.05) {
    const faceScale = cProj.scale;
    const leftEyePos = cam.project(headPoint(-0.30, 0.08, 1.02));
    const rightEyePos = cam.project(headPoint(0.28, 0.08, 1.02));
    const mouthPos = cam.project(headPoint(0.02, -0.34, 1.03));

    const eyeR = 7.4 * faceScale;
    const isBlink = blink > 0.65;

    // Helper for drawing expressive eyes mapped to 3D sphere
    const drawEye = (ep, side) => {
      if (!ep) return;
      const isLeft = side < 0;
      const foreshorten = clamp(dot3(headNormal(isLeft ? -0.30 : 0.28, 0.08), toCam), 0.25, 1);

      ctx.save();
      ctx.translate(ep.x, ep.y);
      ctx.rotate(-headRoll);
      ctx.scale(foreshorten, 1);

      if (isBlink || (expression === 'triumph' && !isLeft)) {
        // Happy wink or blink arc
        ctx.strokeStyle = '#231614';
        ctx.lineWidth = Math.max(2.4, 3.6 * faceScale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 2 * faceScale, eyeR * 0.92, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (expression === 'greedy') {
        // Spinning / shining golden $ eyes!
        const pulse = 1 + Math.sin(t * 18) * 0.1;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#F7C948';
        ctx.strokeStyle = '#3B230B';
        ctx.lineWidth = Math.max(2, 2.4 * faceScale);
        ctx.beginPath();
        ctx.arc(0, 0, eyeR * 1.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3B230B';
        ctx.font = `900 ${Math.round(eyeR * 2.0)}px "Archivo Black", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else if (expression === 'shock') {
        // Huge wide white eyes with tiny pinpoint meme pupils!
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#231614';
        ctx.lineWidth = Math.max(2.2, 3.0 * faceScale);
        ctx.beginPath();
        ctx.ellipse(0, 0, eyeR * 1.45, eyeR * 1.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#191110';
        ctx.beginPath();
        ctx.arc(Math.sin(t * 28) * 1.2 * faceScale, 0, eyeR * 0.36, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Signature Ricks Clips / B6 heavy-lidded expressive dark eyes!
        const r = expression === 'sweat' ? eyeR * 1.05 : eyeR * 0.96;
        // White sclera subtle hint for angry/sweat
        if (expression === 'angry' || expression === 'sweat') {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#231614';
          ctx.lineWidth = Math.max(2, 2.6 * faceScale);
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Heavy upper meme eyelid (defining trait of B6 / Ricks Clips!)
        // Use clean clipping below the lid line so there is ZERO flat rectangle box on the 3D sphere!
        const hasLid = expression === 'smug' || expression === 'scheming' || expression === 'triumph';
        const lidY = expression === 'scheming' ? -r * 0.05 : -r * 0.26;
        const lidSlope = expression === 'scheming' ? (isLeft ? 2.2 : -2.2) * faceScale : 0;

        ctx.save();
        if (hasLid) {
          ctx.beginPath();
          ctx.moveTo(-r * 2.2, lidY - lidSlope);
          ctx.lineTo(r * 2.2, lidY + lidSlope);
          ctx.lineTo(r * 2.2, r * 2.6);
          ctx.lineTo(-r * 2.2, r * 2.6);
          ctx.closePath();
          ctx.clip();
        }
        // Dark pupil
        const pupilOffX = expression === 'scheming' ? 2.2 * faceScale : 0.8 * faceScale;
        const pupilOffY = expression === 'smug' ? 1.8 * faceScale : 0.5 * faceScale;
        ctx.fillStyle = '#231614';
        ctx.beginPath();
        ctx.arc(pupilOffX, pupilOffY, r * (expression === 'angry' ? 0.62 : 0.92), 0, Math.PI * 2);
        ctx.fill();
        // Catchlight highlight dot
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pupilOffX - r * 0.28, pupilOffY - r * 0.28, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (hasLid) {
          ctx.strokeStyle = '#231614';
          ctx.lineWidth = Math.max(2.4, 3.6 * faceScale);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-r * 1.28, lidY - lidSlope * 0.6);
          ctx.lineTo(r * 1.28, lidY + lidSlope * 0.6);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    drawEye(leftEyePos, -1);
    drawEye(rightEyePos, 1);

    // Uneven Expressive Meme Eyebrows
    const drawBrow = (theta, phi, tilt, lift, curved = false) => {
      const a = cam.project(headPoint(theta - 0.18, phi + lift - tilt, 1.03));
      const m = cam.project(headPoint(theta, phi + lift + (curved ? 0.07 : 0), 1.04));
      const b = cam.project(headPoint(theta + 0.18, phi + lift + tilt, 1.03));
      if (!a || !m || !b) return;
      ctx.save();
      ctx.strokeStyle = '#231614';
      ctx.lineWidth = Math.max(2.5, 4.2 * faceScale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(m.x, m.y, b.x, b.y);
      ctx.stroke();
      ctx.restore();
    };

    if (expression === 'smug' || expression === 'triumph') {
      drawBrow(-0.31, 0.34, 0.02, 0.06, true); // raised cocky left brow
      drawBrow(0.28, 0.32, -0.04, -0.02, false); // flat right brow
    } else if (expression === 'scheming') {
      drawBrow(-0.30, 0.31, -0.11, -0.02, false);
      drawBrow(0.28, 0.31, 0.11, -0.02, false);
    } else if (expression === 'shock') {
      drawBrow(-0.32, 0.44, 0.06, 0.08, true);
      drawBrow(0.30, 0.44, -0.06, 0.08, true);
    } else if (expression === 'angry') {
      drawBrow(-0.29, 0.32, -0.15, -0.03, false);
      drawBrow(0.28, 0.32, 0.15, -0.03, false);
    } else if (expression === 'sweat') {
      drawBrow(-0.31, 0.36, 0.11, 0.03, true);
      drawBrow(0.29, 0.36, -0.11, 0.03, true);
    } else if (expression === 'greedy') {
      drawBrow(-0.32, 0.41, 0.04, 0.06, true);
      drawBrow(0.30, 0.41, -0.04, 0.06, true);
    }

    // Scrap Dealer's signature classy gold monocle + mustache!
    if (hairStyle === 'bowler' && rightEyePos) {
      ctx.save();
      ctx.strokeStyle = '#E5B43B';
      ctx.lineWidth = Math.max(1.8, 2.5 * faceScale);
      ctx.beginPath();
      ctx.arc(rightEyePos.x, rightEyePos.y, eyeR * 1.72, 0, Math.PI * 2);
      ctx.stroke();
      // Small monocle chain
      ctx.lineWidth = Math.max(1.1, 1.4 * faceScale);
      ctx.beginPath();
      ctx.moveTo(rightEyePos.x + eyeR * 1.7, rightEyePos.y + eyeR * 0.4);
      ctx.quadraticCurveTo(rightEyePos.x + eyeR * 2.4, rightEyePos.y + eyeR * 2.6, rightEyePos.x + eyeR * 1.4, rightEyePos.y + eyeR * 4.4);
      ctx.stroke();
      ctx.restore();

      // Dapper brown mustache above mouth
      const musL = cam.project(headPoint(-0.24, -0.17, 1.04));
      const musM = cam.project(headPoint(0.0, -0.13, 1.05));
      const musR = cam.project(headPoint(0.24, -0.17, 1.04));
      if (musL && musM && musR) {
        ctx.save();
        ctx.strokeStyle = '#4B3226';
        ctx.lineWidth = Math.max(3.2, 6.2 * faceScale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(musL.x, musL.y);
        ctx.quadraticCurveTo(musM.x, musM.y - 3 * faceScale, musR.x, musR.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Expressive Meme Mouth (with speech flap!)
    if (mouthPos) {
      const mFore = clamp(dot3(headNormal(0.02, -0.34), toCam), 0.3, 1);
      ctx.save();
      ctx.translate(mouthPos.x, mouthPos.y);
      ctx.rotate(-headRoll);
      ctx.scale(mFore, 1);
      const mw = 18 * faceScale;
      const open = (0.3 + talkAmt * 0.7) * 9 * faceScale;

      ctx.strokeStyle = '#231614';
      ctx.lineWidth = Math.max(2.3, 3.3 * faceScale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (expression === 'smug' || expression === 'scheming' || expression === 'triumph' || expression === 'greedy') {
        // Cocky asymmetric toothy meme grin!
        const grinH = Math.max(6 * faceScale, open * 1.15);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-mw * 0.95, 2 * faceScale);
        ctx.quadraticCurveTo(0, -1 * faceScale, mw * 1.05, -5 * faceScale);
        ctx.quadraticCurveTo(mw * 0.55, grinH + 4 * faceScale, -mw * 0.95, 2 * faceScale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Vertical teeth dividers
        ctx.lineWidth = Math.max(1.4, 2.0 * faceScale);
        ctx.beginPath();
        ctx.moveTo(-mw * 0.25, 0.5 * faceScale); ctx.lineTo(-mw * 0.22, grinH * 0.85);
        ctx.moveTo(mw * 0.32, -2 * faceScale); ctx.lineTo(mw * 0.28, grinH * 0.72);
        ctx.stroke();
      } else if (expression === 'shock') {
        // Dropped jaw open O-mouth!
        ctx.fillStyle = '#5E1B24';
        ctx.beginPath();
        ctx.ellipse(0, 4 * faceScale, mw * 0.58, Math.max(11 * faceScale, open * 1.65), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#DF6A6F';
        ctx.beginPath();
        ctx.ellipse(0, 10 * faceScale, mw * 0.32, 4.5 * faceScale, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (expression === 'angry') {
        // Shouting rage mouth!
        ctx.fillStyle = '#5E1B24';
        ctx.beginPath();
        ctx.moveTo(-mw * 0.9, 6 * faceScale);
        ctx.quadraticCurveTo(0, -6 * faceScale, mw * 0.9, 6 * faceScale);
        ctx.quadraticCurveTo(0, 14 * faceScale + open * 0.6, -mw * 0.9, 6 * faceScale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Sweat / anxious wavy mouth
        ctx.beginPath();
        ctx.moveTo(-mw * 0.85, 3 * faceScale);
        ctx.quadraticCurveTo(-mw * 0.35, -3 * faceScale, 0, 2 * faceScale);
        ctx.quadraticCurveTo(mw * 0.35, 7 * faceScale, mw * 0.85, 1 * faceScale);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Comic meme sweat drop or red anger vein!
    if (expression === 'sweat') {
      const dropSlide = ((t * 1.4) % 1) * 0.22;
      const dp = cam.project(headPoint(-0.68, 0.32 - dropSlide, 1.06));
      if (dp) {
        const dr = 7 * faceScale;
        ctx.save();
        ctx.fillStyle = '#6BD4FF';
        ctx.strokeStyle = '#1A4B6E';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(dp.x, dp.y - dr * 1.5);
        ctx.quadraticCurveTo(dp.x + dr, dp.y + dr * 0.3, dp.x, dp.y + dr);
        ctx.quadraticCurveTo(dp.x - dr, dp.y + dr * 0.3, dp.x, dp.y - dr * 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (expression === 'angry') {
      const vp = cam.project(headPoint(-0.56, 0.42, 1.06));
      if (vp) {
        const vr = (7 + Math.sin(t * 22) * 1.5) * faceScale;
        ctx.save();
        ctx.strokeStyle = '#D92B2B';
        ctx.lineWidth = Math.max(2.4, 3.2 * faceScale);
        ctx.lineCap = 'round';
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.beginPath();
          ctx.moveTo(vp.x + sx * vr * 0.9, vp.y + sy * vr * 0.25);
          ctx.quadraticCurveTo(vp.x + sx * vr * 0.25, vp.y + sy * vr * 0.25, vp.x + sx * vr * 0.25, vp.y + sy * vr * 0.9);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // 3. 3D Sculpted Hair (Victor) OR 3D Glossy Bowler Hat (Dealer)
  if (hairStyle === 'victor') {
    // Signature B6 chestnut-brown smooth side-part sculpted hair wrapping the 3D head!
    const drawHairPatch = (angles, fill) => {
      const pts = angles.map(([th, ph, rm]) => headPoint(th, ph, rm || 1.05));
      fillPoly3D(ctx, cam, pts, fill, '#2B1B15', mode === 'b6' ? 2.6 : 1.9);
    };
    // Smooth high-segment top sweeping hair crown
    const crownAngles = [];
    for (let i = 0; i <= 14; i++) {
      const f = i / 14;
      const th = lerp(-1.22, 1.22, f);
      const ph = 0.44 + Math.sin(f * Math.PI) * 0.24 + (f > 0.55 ? 0.04 : 0);
      crownAngles.push([th, ph, 1.06]);
    }
    for (let i = 14; i >= 0; i--) {
      const f = i / 14;
      const th = lerp(-1.12, 1.12, f);
      const ph = 0.88 + Math.sin(f * Math.PI) * 0.30;
      crownAngles.push([th, ph, 1.12]);
    }
    drawHairPatch(crownAngles, '#9B5624');
    // Left sideburn temple tuft
    drawHairPatch(
      [[-1.34, 0.48, 1.07], [-0.90, 0.52, 1.06], [-0.88, -0.02, 1.06], [-1.32, -0.14, 1.08]],
      '#B56B30'
    );
    // Right sideburn temple tuft
    drawHairPatch(
      [[0.86, 0.52, 1.06], [1.32, 0.46, 1.07], [1.32, -0.14, 1.08], [0.87, -0.01, 1.06]],
      '#84451A'
    );
  } else if (hairStyle === 'bowler') {
    // 3D Glossy Black Parisian Bowler Hat sitting cleanly above the eyebrows!
    const hatBase = headPoint(0, 0.88, 1.04);
    const hatTop = headPoint(0, 1.44, 1.20);
    const hb = cam.project(hatBase);
    const ht = cam.project(hatTop);
    if (hb && ht) {
      ctx.save();
      ctx.translate(hb.x, hb.y - 4 * hb.scale);
      ctx.rotate(-headRoll);
      const brimRx = 54 * hb.scale;
      const brimRy = 13 * hb.scale;
      const domeRx = 37 * hb.scale;
      const domeH = 42 * hb.scale;

      // Hat brim
      ctx.fillStyle = '#241E22';
      ctx.strokeStyle = '#120E10';
      ctx.lineWidth = Math.max(2, 2.8 * hb.scale);
      ctx.beginPath();
      ctx.ellipse(0, 4 * hb.scale, brimRx, brimRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hat rounded dome with 3D specular highlight
      const dg = ctx.createRadialGradient(-domeRx * 0.3, -domeH * 0.65, domeRx * 0.1, 0, -domeH * 0.35, domeRx * 1.1);
      dg.addColorStop(0, '#594F58');
      dg.addColorStop(0.42, '#2B242A');
      dg.addColorStop(1, '#141013');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(-domeRx, 0);
      ctx.bezierCurveTo(-domeRx * 1.02, -domeH * 1.15, domeRx * 1.02, -domeH * 1.15, domeRx, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson satin hatband
      ctx.fillStyle = '#A62D3E';
      ctx.fillRect(-domeRx * 0.96, -8 * hb.scale, domeRx * 1.92, 8 * hb.scale);
      ctx.restore();
    }
  }
  ctx.restore();
}

// =========================================================================
// STORY CHOREOGRAPHY (6-Beat Viral Shorts Script)
// =========================================================================
export function evaluateStoryState(t, timeline) {
  const beats = timeline.beats;
  let activeBeat = beats[beats.length - 1];
  let beatIdx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) {
    if (t < beats[i].end + 0.16) {
      activeBeat = beats[i];
      beatIdx = i;
      break;
    }
  }
  const u = clamp((t - activeBeat.start) / Math.max(0.1, activeBeat.duration), 0, 1);

  // Active caption cue
  let activeCue = null;
  for (const b of beats) {
    for (const c of b.cues) {
      if (t >= c.start && t <= c.end + 0.12) {
        activeCue = c;
      }
    }
  }

  // Natural blinking & syllable mouth movement
  const talkPulse = t >= activeBeat.start && t <= activeBeat.end ? 0.5 + 0.5 * Math.sin(t * 22) * Math.cos(t * 9.3) : 0;
  const blinkV = (t % 3.4) > 3.24 ? 1 : 0;
  const blinkD = ((t + 1.5) % 3.9) > 3.74 ? 1 : 0;

  // Defaults
  const camSpec = { pos: [0, 175, 470], target: [0, 155, 0], fov: 46, roll: 0 };
  let speedLines = 0;
  let stampProgress = 0;
  let whipBlur = 0;
  let deskContract = null;
  let deskBriefcase = null;
  let flyingNotes = [];

  const victor = {
    pos: [-86, 0, -8],
    bodyYaw: 0.32,
    bodyLean: 0,
    bobY: Math.sin(t * 3.8) * 2.2,
    headYaw: 0.08,
    headPitch: 0,
    headRoll: Math.sin(t * 2.6) * 0.04,
    expression: 'smug',
    talkAmt: talkPulse,
    blink: blinkV,
    suitColor: '#CF333E',
    suitShadow: '#851A2A',
    suitHighlight: '#EA5C62',
    tieColor: '#1E7D5C',
    hairStyle: 'victor',
    armL: [[-22, 140, 0], [-42, 108, 12], [-34, 86, 22]],
    armR: [[22, 140, 0], [46, 120, 22], [58, 144, 34]],
    legL: [[-13, 66, 0], [-16, 34, 2], [-18, 4, 4]],
    legR: [[13, 66, 0], [16, 34, -2], [18, 4, -2]],
    squash: 1,
    heldProp: null
  };

  const dealer = {
    pos: [86, 0, -4],
    bodyYaw: -0.38,
    bodyLean: 0,
    bobY: Math.sin(t * 3.1 + 1) * 1.8,
    headYaw: -0.1,
    headPitch: 0,
    headRoll: 0,
    expression: 'sweat',
    talkAmt: 0,
    blink: blinkD,
    suitColor: '#694939',
    suitShadow: '#3D271D',
    suitHighlight: '#8B6550',
    tieColor: '#B8333B',
    hairStyle: 'bowler',
    armL: [[-22, 140, 0], [-42, 110, 14], [-36, 92, 26]],
    armR: [[22, 140, 0], [40, 106, 10], [34, 84, 18]],
    legL: [[-13, 66, 0], [-16, 34, 2], [-18, 4, 4]],
    legR: [[13, 66, 0], [16, 34, -2], [18, 4, -2]],
    squash: 1,
    heldProp: null
  };

  if (beatIdx === 0) {
    // BEAT 1: Hook — Start wide framing Eiffel Tower, then whip push-in onto smug Victor pointing back at the tower!
    const push = easeOutCubic(smoothstep(0.18, 0.68, u));
    const pop = easeOutBack(smoothstep(0.45, 0.72, u), 1.4);
    camSpec.pos = [lerp(18, -74, push), lerp(188, 194, push), lerp(530, 275, push)];
    camSpec.target = [lerp(0, -84, push), lerp(175, 184, push), lerp(-60, -8, push)];
    camSpec.fov = lerp(48, 42, push);
    whipBlur = u > 0.18 && u < 0.42 ? Math.sin(((u - 0.18) / 0.24) * Math.PI) * 0.45 : 0;

    victor.bodyYaw = lerp(0.18, 0.12, push);
    victor.headYaw = lerp(0.12, 0.02, push);
    victor.expression = 'smug';
    victor.heldProp = 'right-contract';
    // Victor points left thumb back toward the 3D Eiffel Tower & waves contract cleanly in frame!
    victor.armL = [[-22, 140, 0], [-48, 146, -10], [-36, 178, -22]];
    victor.armR = [[22, 140, 0], [44, 126 + pop * 10, 24], [46, 144 + Math.sin(t * 7) * 6, 36]];
    dealer.pos = [125, 0, -24];
    dealer.expression = 'shock';
  } else if (beatIdx === 1) {
    // BEAT 2: Whip Pan Right to Scrap Dealer + Contract slapped onto 3D desk!
    const pan = easeInOutCubic(smoothstep(0.0, 0.28, u));
    const zoom = easeOutCubic(smoothstep(0.32, 0.85, u));
    whipBlur = u < 0.24 ? Math.sin((u / 0.24) * Math.PI) * 0.75 : 0;
    camSpec.pos = [lerp(-70, 52, pan) + lerp(0, 12, zoom), lerp(192, 182, pan), lerp(300, 395, pan) - zoom * 65];
    camSpec.target = [lerp(-78, 36, pan), lerp(182, 165, pan), lerp(-8, 14, pan)];

    victor.pos = [-74, 0, 4];
    victor.bodyYaw = 0.62;
    victor.headYaw = 0.22;
    victor.expression = 'scheming';
    // Victor slides official deed onto the desk
    const slam = easeOutBack(smoothstep(0.12, 0.34, u), 1.6);
    victor.armR = [[22, 140, 0], [52, 120 - slam * 16, 28], [66, 98 - slam * 12, 54]];
    deskContract = { pos: [lerp(-18, 6, slam), 84, 68], yaw: 0.14, pitch: -1.42, roll: 0.1 };

    dealer.pos = [78, 0, 2];
    dealer.bodyYaw = -0.58;
    dealer.bodyLean = 0.08 * zoom;
    dealer.headYaw = -0.18;
    dealer.headPitch = -0.18 * zoom;
    dealer.expression = u < 0.45 ? 'shock' : 'sweat';
    dealer.armL = [[-22, 140, 0], [-48, 124, 24], [-58, 108, 42]];
    dealer.armR = [[22, 140, 0], [34, 152, 22], [18, 174, 30]]; // adjusting monocle/hat
  } else if (beatIdx === 2) {
    // BEAT 3: Extreme Close-Up Push-In (2.2x!) on scheming Victor whispering the scam!
    const push = easeOutBack(smoothstep(0.0, 0.34, u), 1.15);
    const creep = smoothstep(0.35, 1.0, u);
    whipBlur = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) * 0.65 : 0;
    camSpec.pos = [lerp(45, -76, push) + creep * 6, lerp(182, 198, push), lerp(340, 212, push) - creep * 26];
    camSpec.target = [lerp(30, -80, push), lerp(165, 190, push), lerp(12, -2, push)];
    camSpec.roll = Math.sin(t * 2.2) * 0.025;

    victor.pos = [-82, 0, -4];
    victor.bodyYaw = 0.18;
    victor.bodyLean = -0.04 + Math.sin(t * 5) * 0.03;
    victor.headYaw = -0.06 + Math.sin(t * 4) * 0.08;
    victor.headPitch = -0.06;
    victor.expression = 'scheming';
    victor.squash = 1 + Math.sin(t * 9) * 0.022;
    // Victor leaning in with sly lecturing gesture + rubbing fingers
    victor.armR = [[22, 140, 0], [44, 134, 34], [28, 166 + Math.sin(t * 12) * 8, 52]];
    victor.armL = [[-22, 140, 0], [-36, 124, 26], [-18, 148 + Math.cos(t * 10) * 5, 46]];
    deskContract = { pos: [6, 84, 68], yaw: 0.14, pitch: -1.42, roll: 0.1 };
  } else if (beatIdx === 3) {
    // BEAT 4: Reaction Cut to Scrap Dealer turning GREEDY ($) + Briefcase Slam + Flying 3D Cash!
    const cut = easeOutCubic(smoothstep(0.0, 0.20, u));
    const slamU = smoothstep(0.42, 0.56, u);
    const slamBounce = easeOutBack(slamU, 1.8);
    const shake = u > 0.48 && u < 0.68 ? Math.sin(t * 75) * (1 - (u - 0.48) / 0.2) * 14 : 0;
    whipBlur = u < 0.16 ? Math.sin((u / 0.16) * Math.PI) * 0.72 : 0;

    camSpec.pos = [lerp(-70, 68, cut) + shake, lerp(196, 186, cut) + shake * 0.6, lerp(220, 275, cut) - smoothstep(0.48, 0.88, u) * 35];
    camSpec.target = [lerp(-75, 62, cut) + shake * 0.4, lerp(186, 170, cut), lerp(0, 12, cut)];

    dealer.pos = [74, 0, 2];
    dealer.bodyYaw = -0.22;
    dealer.headYaw = 0.04;
    dealer.bodyLean = lerp(0, -0.09, slamBounce);
    dealer.expression = u < 0.18 ? 'shock' : 'greedy';
    dealer.talkAmt = talkPulse * 0.8;
    dealer.squash = 1 + (u > 0.47 && u < 0.62 ? Math.sin((u - 0.47) * 40) * 0.09 : 0);

    // Dealer slams giant cash briefcase onto the 3D desk!
    const caseY = lerp(215, 83, clamp(slamBounce, 0, 1.05));
    const caseOpen = smoothstep(0.54, 0.72, u);
    if (u > 0.34) {
      deskBriefcase = { pos: [16, caseY, 72], yaw: -0.18, openAmt: caseOpen };
    }
    dealer.armL = [[-22, 140, 0], [-48, lerp(164, 118, slamBounce), 32], [-52, lerp(192, 108, slamBounce), 58]];
    dealer.armR = [[22, 140, 0], [50, lerp(160, 126, slamBounce), 26], [42, lerp(186, 122, slamBounce), 44]];

    speedLines = u > 0.46 ? clamp((1 - (u - 0.46) * 1.4), 0.15, 0.85) : 0;

    // 16 Flying 3D banknotes erupting from the briefcase!
    if (u > 0.50) {
      const f = (u - 0.50) / 0.50;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + i * 0.4;
        const spd = 65 + (i % 5) * 32;
        const bx = 16 + Math.cos(ang) * spd * f;
        const by = 104 + Math.sin(f * Math.PI) * (95 + (i % 4) * 36) + f * 35 - f * f * 55;
        const bz = 72 + Math.sin(ang) * spd * 0.55 * f;
        flyingNotes.push({ pos: [bx, by, bz], yaw: t * 5 + i, pitch: t * 4 + i * 1.3, roll: t * 6 + i });
      }
    }
    victor.pos = [-96, 0, -10];
    victor.expression = 'triumph';
    victor.talkAmt = 0;
  } else if (beatIdx === 4) {
    // BEAT 5: Wide Pull-Back! Victor grabs the briefcase and sprints out left in triumph; Dealer sweats & rages!
    const pull = easeOutCubic(smoothstep(0.0, 0.38, u));
    const pushDealer = easeInOutCubic(smoothstep(0.46, 0.92, u));
    camSpec.pos = [lerp(60, 12, pull) + pushDealer * 55, lerp(182, 184, pull), lerp(255, 515, pull) - pushDealer * 175];
    camSpec.target = [lerp(50, 10, pull) + pushDealer * 62, lerp(168, 152, pull), lerp(12, 0, pull)];

    // Victor dashing off to the left with the cash briefcase!
    const runU = smoothstep(0.05, 0.56, u);
    const runPhase = t * 18;
    victor.pos = [lerp(-40, -340, runU), Math.abs(Math.sin(runPhase)) * 18, 22];
    victor.bodyYaw = -1.25;
    victor.bodyLean = 0.22;
    victor.headYaw = 0.72; // cheeky look back at camera while running!
    victor.expression = 'triumph';
    victor.talkAmt = 0;
    victor.heldProp = 'right-briefcase';
    victor.legL = [[-10, 66, 0], [-10 + Math.sin(runPhase) * 24, 34, Math.cos(runPhase) * 14], [-10 + Math.sin(runPhase) * 44, 6 + Math.max(0, -Math.cos(runPhase)) * 22, 0]];
    victor.legR = [[10, 66, 0], [10 - Math.sin(runPhase) * 24, 34, -Math.cos(runPhase) * 14], [10 - Math.sin(runPhase) * 44, 6 + Math.max(0, Math.cos(runPhase)) * 22, 0]];
    victor.armL = [[-22, 140, 0], [-48, 152, 18], [-58, 178, 24]];
    victor.armR = [[22, 140, 0], [38, 118, 12], [44, 102, 18]];

    // Scrap Dealer realizing he got scammed — sweating buckets then angry facepalm!
    dealer.pos = [76, 0, 2];
    dealer.bodyYaw = -0.15;
    dealer.headYaw = lerp(-0.45, 0.05, pushDealer);
    dealer.headRoll = Math.sin(t * 14) * 0.05;
    dealer.expression = u < 0.55 ? 'sweat' : 'angry';
    dealer.talkAmt = u > 0.55 ? talkPulse * 0.7 : 0;
    // Both hands clutching head in embarrassment/rage!
    dealer.armL = [[-22, 140, 0], [-56, 168, 16], [-36, 206, 22]];
    dealer.armR = [[22, 140, 0], [56, 168, 16], [36, 206, 22]];
    deskContract = { pos: [8, 84, 68], yaw: 0.25, pitch: -1.42, roll: -0.15 };
  } else {
    // BEAT 6: TWIST PUNCHLINE! Victor pops back in from the side holding a SECOND contract + "卖了两次！" stamp!
    const popIn = easeOutBack(smoothstep(0.06, 0.34, u), 1.65);
    const zoom = easeOutCubic(smoothstep(0.45, 0.82, u));
    whipBlur = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) * 0.7 : 0;
    const stampU = smoothstep(0.60, 0.80, u);
    stampProgress = stampU;
    const shake = u > 0.62 && u < 0.78 ? Math.sin(t * 70) * (1 - (u - 0.62) / 0.16) * 11 : 0;

    camSpec.pos = [lerp(35, -10, popIn) + shake, lerp(182, 192, popIn) + shake * 0.5, lerp(340, 248, popIn) - zoom * 24];
    camSpec.target = [lerp(20, -6, popIn), lerp(164, 182, popIn), lerp(0, 6, popIn)];

    victor.pos = [lerp(-230, -14, popIn), 0, 12];
    victor.bodyYaw = 0.06;
    victor.headYaw = 0.0;
    victor.headRoll = -0.06 + Math.sin(t * 5) * 0.04;
    victor.expression = u < 0.55 ? 'smug' : 'triumph';
    victor.talkAmt = talkPulse;
    victor.heldProp = 'right-contract';
    // Victor raises SECOND contract cleanly inside portrait frame!
    victor.armR = [[22, 140, 0], [48, 146, 22], [46, 166 + Math.sin(t * 8) * 6, 30]];
    victor.armL = [[-22, 140, 0], [-52, 134, 24], [-42, 162, 38]];

    // Dealer fainting/shocked in the background!
    dealer.pos = [108, 0, -42];
    dealer.bodyYaw = -0.45;
    dealer.bodyLean = 0.16;
    dealer.expression = 'shock';
    dealer.armL = [[-22, 140, 0], [-52, 174, 18], [-42, 208, 22]];
    dealer.armR = [[22, 140, 0], [52, 174, 18], [42, 208, 22]];

    speedLines = u > 0.58 ? 0.72 : 0.25 * popIn;
  }

  return {
    beatIdx,
    activeBeat,
    activeCue,
    camSpec,
    victor,
    dealer,
    deskContract,
    deskBriefcase,
    flyingNotes,
    speedLines,
    stampProgress,
    whipBlur
  };
}

// =========================================================================
// MAIN FRAME RENDERER (Used by both Node FFmpeg Renderer & Live Studio UI)
// =========================================================================
export function renderSceneFrame(ctx, width, height, state, t, opts = {}) {
  const mode = opts.mode || '3d';
  const fontFamily = opts.fontFamily || '"Microsoft YaHei", "SimHei", sans-serif';
  const showCaptions = opts.showCaptions !== false;
  const camOverride = opts.camOverride || null;

  const camSpec = camOverride || state.camSpec;
  const cam = new Camera3D(width, height, camSpec);

  // 1. Parisian Sunset Sky + True 3D Eiffel Tower
  drawParisianSkyAndEiffel(ctx, cam, t, mode);

  // 2. 3D Parisian Luxury Suite Room
  drawParisianRoom3D(ctx, cam, t, mode);

  // 3. Depth-sorted 3D Midground & Foreground (Actors + Desk + Props + Flying Banknotes)
  const renderList = [];
  const pV = cam.project(state.victor.pos);
  const pD = cam.project(state.dealer.pos);
  const pDesk = cam.project([0, 42, 74]);

  if (pV) renderList.push({ z: pV.z, draw: () => drawStickman3D(ctx, cam, state.victor, t, mode) });
  if (pD) renderList.push({ z: pD.z, draw: () => drawStickman3D(ctx, cam, state.dealer, t, mode) });
  if (pDesk) {
    renderList.push({
      z: pDesk.z,
      draw: () => {
        drawDesk3D(ctx, cam, mode);
        if (state.deskContract) {
          const c = state.deskContract;
          drawContract3D(ctx, cam, c.pos, c.yaw, c.pitch, c.roll, 1.0, mode);
        }
        if (state.deskBriefcase) {
          const b = state.deskBriefcase;
          drawBriefcase3D(ctx, cam, b.pos, b.yaw, b.openAmt, mode);
        }
      }
    });
  }
  for (const note of state.flyingNotes || []) {
    const pn = cam.project(note.pos);
    if (pn) {
      renderList.push({
        z: pn.z,
        draw: () => drawFlyingBanknote3D(ctx, cam, note.pos, note.yaw, note.pitch, note.roll)
      });
    }
  }

  renderList.sort((a, b) => b.z - a.z);
  for (const item of renderList) item.draw();

  // 4. Radial Comic Speed Lines on dramatic Meme beats
  if (state.speedLines > 0.02) {
    drawSpeedLines(ctx, width, height, state.speedLines, t);
  }

  // 5. Whip-pan subtle directional streak
  if (state.whipBlur > 0.05) {
    ctx.save();
    ctx.globalAlpha = state.whipBlur * 0.24;
    const lg = ctx.createLinearGradient(0, 0, width, 0);
    lg.addColorStop(0, 'rgba(255,244,225,0)');
    lg.addColorStop(0.5, 'rgba(255,244,225,0.65)');
    lg.addColorStop(1, 'rgba(255,244,225,0)');
    ctx.fillStyle = lg;
    for (let i = 0; i < 14; i++) {
      const y = ((i * 97 + t * 900) % height);
      ctx.fillRect(0, y, width, 4 + (i % 3) * 3);
    }
    ctx.restore();
  }

  // 6. Soft cinematic warm vignette
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.48, width * 0.32, width * 0.5, height * 0.5, height * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(24, 12, 16, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 7. Beat 6 Punchline Stamp ("卖了两次！")
  if (state.stampProgress > 0.01) {
    const sp = easeOutBack(state.stampProgress, 1.8);
    const scale = lerp(2.6, 1.0, sp);
    ctx.save();
    ctx.translate(width * 0.5, height * 0.13);
    ctx.rotate(-0.11);
    ctx.scale(scale, scale);
    ctx.globalAlpha = clamp(state.stampProgress * 2.5, 0, 1);

    const bw = width * 0.62;
    const bh = width * 0.17;
    ctx.fillStyle = 'rgba(218, 38, 44, 0.92)';
    ctx.strokeStyle = '#FFF5D6';
    ctx.lineWidth = Math.max(4, width * 0.01);
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFDF5';
    ctx.font = `900 ${Math.round(width * 0.095)}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('卖了两次！', 0, 2);
    ctx.restore();
  }

  // 8. B6 / Ricks Clips Bold Centered Captions (~73% frame height)
  if (showCaptions && state.activeCue) {
    drawB6Caption(ctx, width, height, state.activeCue, fontFamily);
  }
}

function drawSpeedLines(ctx, w, h, intensity, t) {
  ctx.save();
  const cx = w * 0.5;
  const cy = h * 0.44;
  const count = 34;
  ctx.strokeStyle = `rgba(255, 248, 232, ${0.42 * intensity})`;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.floor(t * 15) * 0.07;
    const inner = Math.min(w, h) * (0.34 + ((i * 37) % 10) * 0.014);
    const outer = Math.max(w, h) * 0.85;
    ctx.lineWidth = 2 + (i % 3) * 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

function drawB6Caption(ctx, w, h, cue, fontFamily) {
  const fontSize = Math.round(w * 0.068);
  const baselineY = Math.round(h * 0.745);
  const text = cue.text;
  const hl = cue.highlight || '';

  ctx.save();
  ctx.font = `900 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Measure segments so key punch word lights up in bright gold #FFE44D!
  let segments = [{ str: text, color: '#FFFFFF' }];
  if (hl && text.includes(hl)) {
    const idx = text.indexOf(hl);
    segments = [
      { str: text.slice(0, idx), color: '#FFFFFF' },
      { str: hl, color: '#FFE14D' },
      { str: text.slice(idx + hl.length), color: '#FFFFFF' }
    ].filter((s) => s.str.length > 0);
  }

  const totalW = segments.reduce((acc, s) => acc + ctx.measureText(s.str).width, 0);
  const maxW = w - 64;
  const scaleX = totalW > maxW ? maxW / totalW : 1;

  ctx.translate(w * 0.5, baselineY);
  ctx.scale(scaleX, 1);

  let x = -totalW * 0.5;
  ctx.textAlign = 'left';
  for (const seg of segments) {
    // Thick B6 #171319 outline + crisp fill
    ctx.strokeStyle = '#171319';
    ctx.lineWidth = Math.max(8, fontSize * 0.22);
    ctx.strokeText(seg.str, x, 0);
    ctx.fillStyle = seg.color;
    ctx.fillText(seg.str, x, 0);
    x += ctx.measureText(seg.str).width;
  }
  ctx.restore();
}
