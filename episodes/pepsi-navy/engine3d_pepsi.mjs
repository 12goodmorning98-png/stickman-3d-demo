// True 3D Stickman Engine — Episode 2: 1989 Pepsi Navy ("汽水换潜艇")
import { Camera3D, clamp, lerp, smoothstep, easeOutCubic, easeInOutCubic, easeOutBack } from '../../engine3d.mjs';

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1e-6;
const norm3 = (a) => { const l = len3(a); return [a[0] / l, a[1] / l, a[2] / l]; };
const rotY = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
const rotX = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
const rotZ = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };

function fillPoly3D(ctx, cam, pts3, fillStyle, strokeStyle = null, lineWidth = 1.5) {
  const proj = [];
  for (const p of pts3) { const q = cam.project(p); if (!q) return false; proj.push(q); }
  ctx.beginPath();
  ctx.moveTo(proj[0].x, proj[0].y);
  for (let i = 1; i < proj.length; i++) ctx.lineTo(proj[i].x, proj[i].y);
  ctx.closePath();
  if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
  if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.stroke(); }
  return true;
}

function drawLimb3D(ctx, cam, pA, pB, radiusWorld, baseColor = '#211817') {
  const a = cam.project(pA), b = cam.project(pB);
  if (!a || !b) return;
  const width = Math.max(2.2, radiusWorld * a.scale) + Math.max(2.2, radiusWorld * b.scale);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = baseColor; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (width * 0.18), ny = (dx / l) * (width * 0.18);
  ctx.strokeStyle = 'rgba(148, 134, 132, 0.42)';
  ctx.lineWidth = Math.max(1.2, width * 0.28);
  ctx.beginPath(); ctx.moveTo(a.x + nx, a.y + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.stroke();
  ctx.restore();
}

function drawSphere3D(ctx, cam, center, radiusWorld, fillColor = '#211817') {
  const p = cam.project(center);
  if (!p) return;
  const r = Math.max(2, radiusWorld * p.scale);
  ctx.save();
  const grad = ctx.createRadialGradient(p.x - r * 0.32, p.y - r * 0.34, r * 0.1, p.x, p.y, r);
  grad.addColorStop(0, '#5E504E'); grad.addColorStop(0.45, fillColor); grad.addColorStop(1, '#100A0A');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStar(ctx, cx, cy, outerR, innerR, fill, stroke = null) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, outerR * 0.14); ctx.stroke(); }
  ctx.restore();
}

// =========================================================================
// 3D COLD WAR NAVAL HARBOR & GIANT 3D SUBMARINE OUTSIDE WINDOW
// =========================================================================
function drawSubmarine3D(ctx, cam, center, scale = 1, yaw = 0, t = 0) {
  const xf = (p) => add3(center, rotY([p[0] * scale, p[1] * scale, p[2] * scale], yaw));
  const bob = Math.sin(t * 2.1) * 4 * scale;
  const c = [center[0], center[1] + bob, center[2]];
  const xfb = (p) => add3(c, rotY([p[0] * scale, p[1] * scale, p[2] * scale], yaw));

  const pL = cam.project(xfb([-150, 0, 0]));
  const pR = cam.project(xfb([150, 0, 0]));
  const pMid = cam.project(xfb([0, 0, 0]));
  if (!pL || !pR || !pMid) return;

  ctx.save();
  // Submarine 3D main hull (smooth tapered steel cigar silhouette with 3D cylindrical gradient)
  const hullH = 34 * scale * pMid.scale;
  const hullGrad = ctx.createLinearGradient(pMid.x, pMid.y - hullH, pMid.x, pMid.y + hullH);
  hullGrad.addColorStop(0, '#6A7B8C');
  hullGrad.addColorStop(0.35, '#3E4B59');
  hullGrad.addColorStop(0.78, '#232B34');
  hullGrad.addColorStop(1, '#121820');

  const hullPts = [
    [-165, 2, 0], [-140, 22, 0], [-90, 30, 0], [95, 28, 0], [148, 16, 0],
    [168, 2, 0], [145, -14, 0], [-135, -14, 0]
  ].map(xfb);
  fillPoly3D(ctx, cam, hullPts, hullGrad, '#141B22', Math.max(1.5, 2.2 * pMid.scale));

  // Red waterline anti-fouling stripe
  fillPoly3D(ctx, cam, [[-148, -6, 1], [150, -6, 1], [142, -14, 1], [-136, -14, 1]].map(xfb), '#9C2D2D');

  // Conning Tower (Sail) rising atop the hull
  const sailPts = [[-36, 26, 0], [28, 26, 0], [20, 82, 0], [-26, 82, 0]].map(xfb);
  fillPoly3D(ctx, cam, sailPts, '#364352', '#141B22', Math.max(1.4, 2.0 * pMid.scale));
  // Sail warm sunset highlight bevel
  fillPoly3D(ctx, cam, [[8, 28, 1], [27, 28, 1], [19, 80, 1], [5, 80, 1]].map(xfb), 'rgba(255, 210, 160, 0.28)');

  // Periscope mast & radar dish
  const perBase = cam.project(xfb([-4, 82, 0]));
  const perTop = cam.project(xfb([-4, 114, 0]));
  const perTip = cam.project(xfb([14, 114, 0]));
  if (perBase && perTop && perTip) {
    ctx.strokeStyle = '#1B242D';
    ctx.lineWidth = Math.max(2, 4.5 * perBase.scale * scale);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(perBase.x, perBase.y); ctx.lineTo(perTop.x, perTop.y); ctx.lineTo(perTip.x, perTip.y); ctx.stroke();
  }

  // Tail fin
  fillPoly3D(ctx, cam, [[-155, 10, 0], [-126, 16, 0], [-142, 52, 0], [-162, 46, 0]].map(xfb), '#2E3945', '#141B22', 1.4);

  // Red Star naval insignia on conning tower
  const starP = cam.project(xfb([-2, 56, 2]));
  if (starP) {
    drawStar(ctx, starP.x, starP.y, Math.max(4, 12 * scale * starP.scale), Math.max(2, 5 * scale * starP.scale), '#E53535', '#F7C948');
  }

  // White water foam ripples along hull base (when full harbor sub)
  if (scale > 0.7) {
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.55)';
    ctx.lineWidth = Math.max(1.5, 3 * pMid.scale);
    for (let i = -1; i <= 1; i++) {
      const wA = cam.project(xfb([-150 + i * 20, -14 - i * 4, 8]));
      const wB = cam.project(xfb([155 + i * 16, -14 - i * 4, 8]));
      if (wA && wB) {
        ctx.beginPath(); ctx.moveTo(wA.x, wA.y); ctx.lineTo(wB.x, wB.y); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawHarborAndBriefingRoom3D(ctx, cam, t) {
  const { w, h } = cam;
  // 1. Cold War Sunset Naval Sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  sky.addColorStop(0, '#1B3152');
  sky.addColorStop(0.42, '#4A6E94');
  sky.addColorStop(0.76, '#E29873');
  sky.addColorStop(1, '#FFDBA6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Harbor ocean sea plane outside window
  const seaY = 128;
  fillPoly3D(ctx, cam, [[-900, -40, -900], [900, -40, -900], [900, seaY, -900], [-900, seaY, -900]], '#1F4B73');
  fillPoly3D(ctx, cam, [[-900, seaY - 22, -880], [900, seaY - 22, -880], [900, seaY, -880], [-900, seaY, -880]], 'rgba(255, 200, 138, 0.28)');

  // Distant naval port cranes silhouette
  const craneA = cam.project([-220, seaY, -880]);
  const craneB = cam.project([-200, seaY + 115, -880]);
  const craneC = cam.project([-120, seaY + 135, -880]);
  if (craneA && craneB && craneC) {
    ctx.save(); ctx.strokeStyle = '#2B3E56'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(craneA.x, craneA.y); ctx.lineTo(craneB.x, craneB.y); ctx.lineTo(craneC.x, craneC.y); ctx.stroke();
    ctx.restore();
  }

  // GIANT 3D SOVIET SUBMARINE floating in the harbor outside the panoramic window!
  const subDrift = Math.sin(t * 0.25) * 32;
  drawSubmarine3D(ctx, cam, [10 + subDrift, seaY + 4, -760], 1.18, 0.08, t);

  // 2. 3D Naval Command Briefing Room Shell
  const wallZ = -230, sideX = 350, ceilY = 440;
  const winL = -148, winR = 148, winBot = 104, winTop = 338;

  // Polished dark-slate naval command floor (y = 0)
  const fGrad = ctx.createLinearGradient(0, h * 0.55, 0, h);
  fGrad.addColorStop(0, '#465461'); fGrad.addColorStop(0.55, '#35414C'); fGrad.addColorStop(1, '#202932');
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ], [sideX, 0, wallZ], [sideX, 0, 480], [-sideX, 0, 480]], fGrad);

  // Subtle floor grid tiles
  ctx.save(); ctx.strokeStyle = 'rgba(18, 25, 34, 0.35)'; ctx.lineWidth = 1.4;
  for (let px = -300; px <= 300; px += 60) {
    const a = cam.project([px, 0, wallZ]), b = cam.project([px, 0, 320]);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  // Golden harbor reflection on command floor
  fillPoly3D(ctx, cam, [[winL + 12, 0.5, wallZ + 8], [winR - 12, 0.5, wallZ + 8], [winR + 55, 0.5, 110], [winL - 40, 0.5, 110]], 'rgba(255, 214, 152, 0.14)');
  ctx.restore();

  // Back wall slabs around panoramic harbor window
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ], [winL, 0, wallZ], [winL, ceilY, wallZ], [-sideX, ceilY, wallZ]], '#5E6D6B');
  fillPoly3D(ctx, cam, [[winR, 0, wallZ], [sideX, 0, wallZ], [sideX, ceilY, wallZ], [winR, ceilY, wallZ]], '#536160');
  fillPoly3D(ctx, cam, [[winL - 2, 0, wallZ], [winR + 2, 0, wallZ], [winR + 2, winBot, wallZ], [winL - 2, winBot, wallZ]], '#566462');
  fillPoly3D(ctx, cam, [[winL - 2, winTop, wallZ], [winR + 2, winTop, wallZ], [winR + 2, ceilY, wallZ], [winL - 2, ceilY, wallZ]], '#4B5958');

  // Lower steel/mahogany command wainscoting
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ + 1], [sideX, 0, wallZ + 1], [sideX, 88, wallZ + 1], [-sideX, 88, wallZ + 1]], '#40484A', '#222A2D', 1.8);
  fillPoly3D(ctx, cam, [[-sideX, 86, wallZ + 2], [sideX, 86, wallZ + 2], [sideX, 98, wallZ + 2], [-sideX, 98, wallZ + 2]], '#7A543E', '#2B1B14', 1.5);

  // Side walls
  fillPoly3D(ctx, cam, [[-sideX, 0, wallZ], [-sideX, 0, 320], [-sideX, ceilY, 320], [-sideX, ceilY, wallZ]], '#4C5958', '#222A2D', 1.5);
  fillPoly3D(ctx, cam, [[sideX, 0, wallZ], [sideX, 0, 320], [sideX, ceilY, 320], [sideX, ceilY, wallZ]], '#434F4E', '#222A2D', 1.5);

  // Reinforced steel panoramic window frame & mullions
  fillPoly3D(ctx, cam, [[winL, winBot, wallZ + 2], [winR, winBot, wallZ + 2], [winR, winTop, wallZ + 2], [winL, winTop, wallZ + 2]], null, '#222A30', 5);
  for (const mx of [-50, 50]) {
    const a = cam.project([mx, winBot, wallZ + 2]), b = cam.project([mx, winTop, wallZ + 2]);
    if (a && b) { ctx.strokeStyle = '#222A30'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }

  // Animated Glowing Green Naval Radar Monitor on Left Back Wall!
  const radP = cam.project([-242, 224, wallZ + 4]);
  if (radP) {
    const rr = 48 * radP.scale;
    ctx.save();
    ctx.fillStyle = '#1E2A28'; ctx.strokeStyle = '#111817'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(radP.x, radP.y, rr * 1.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0D2F22';
    ctx.beginPath(); ctx.arc(radP.x, radP.y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(72, 245, 145, 0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(radP.x, radP.y, rr * 0.66, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(radP.x, radP.y, rr * 0.33, 0, Math.PI * 2); ctx.stroke();
    // Radar sweep beam
    const ang = t * 2.4;
    ctx.strokeStyle = '#53FF9E'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(radP.x, radP.y); ctx.lineTo(radP.x + Math.cos(ang) * rr, radP.y + Math.sin(ang) * rr); ctx.stroke();
    // Glowing submarine blips
    ctx.fillStyle = '#7CFFB2';
    ctx.beginPath(); ctx.arc(radP.x + rr * 0.4, radP.y - rr * 0.25, Math.max(2, 3.5 * radP.scale), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(radP.x - rr * 0.35, radP.y + rr * 0.3, Math.max(2, 3 * radP.scale), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Red Naval Pennant / Map on Right Wall
  fillPoly3D(ctx, cam, [[190, 175, wallZ + 3], [292, 175, wallZ + 3], [292, 285, wallZ + 3], [190, 285, wallZ + 3]], '#8F2929', '#3B1616', 2.4);
  const flagStar = cam.project([241, 232, wallZ + 5]);
  if (flagStar) drawStar(ctx, flagStar.x, flagStar.y, 18 * flagStar.scale, 7.5 * flagStar.scale, '#F7C948');
}

// =========================================================================
// 3D CONFERENCE TABLE & SIGNATURE PROPS (Cola Can, Wallet, Mini Sub, Red Phone, Cash)
// =========================================================================
function drawCommandDesk3D(ctx, cam) {
  const xL = -108, xR = 108, zB = 46, zF = 106, topY = 82, thick = 12;
  fillPoly3D(ctx, cam, [[xL - 12, 0.8, zB - 6], [xR + 12, 0.8, zB - 6], [xR + 18, 0.8, zF + 14], [xL - 18, 0.8, zF + 14]], 'rgba(12, 18, 26, 0.42)');
  for (const [lx, lz, sh] of [[xL + 14, zB + 8, '#2C333B'], [xR - 14, zB + 8, '#2C333B'], [xL + 14, zF - 10, '#3D4650'], [xR - 14, zF - 10, '#3D4650']]) {
    fillPoly3D(ctx, cam, [[lx - 6, 0, lz + 6], [lx + 6, 0, lz + 6], [lx + 6, topY - thick, lz + 6], [lx - 6, topY - thick, lz + 6]], sh, '#181E24', 1.6);
  }
  fillPoly3D(ctx, cam, [[xL, topY, zB], [xR, topY, zB], [xR, topY, zF], [xL, topY, zF]], '#5C4438', '#221712', 2.0);
  fillPoly3D(ctx, cam, [[xL, topY - thick, zF], [xR, topY - thick, zF], [xR, topY, zF], [xL, topY, zF]], '#3D2B22', '#1B110D', 2.0);
  // Naval blueprint map spread on desk center
  fillPoly3D(ctx, cam, [[-48, topY + 0.8, zB + 10], [48, topY + 0.8, zB + 10], [52, topY + 0.8, zF - 10], [-52, topY + 0.8, zF - 10]], '#D6EAF8', '#2C4A66', 1.4);
}

function drawColaCan3D(ctx, cam, center, scaleMul = 1, tilt = 0, fizz = false, t = 0) {
  const p = cam.project(center);
  if (!p) return;
  const cw = 13 * scaleMul * p.scale;
  const ch = 26 * scaleMul * p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tilt);

  // Blue 3D cylindrical cola can body
  const cg = ctx.createLinearGradient(-cw, 0, cw, 0);
  cg.addColorStop(0, '#0C3B8C');
  cg.addColorStop(0.32, '#1F70E5');
  cg.addColorStop(0.55, '#59A6FF');
  cg.addColorStop(0.85, '#134EB3');
  cg.addColorStop(1, '#082661');
  ctx.fillStyle = cg;
  ctx.strokeStyle = '#141B29';
  ctx.lineWidth = Math.max(1.8, 2.4 * p.scale);
  ctx.beginPath();
  ctx.roundRect(-cw, -ch, cw * 2, ch * 2, cw * 0.25);
  ctx.fill();
  ctx.stroke();

  // Iconic Red-White-Blue Soda Wave Circle Emblem
  const er = cw * 0.68;
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, er, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#E62B38'; ctx.fillRect(-er, -er, er * 2, er * 1.05);
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(-er, -er * 0.15); ctx.quadraticCurveTo(0, -er * 0.45, er, er * 0.1); ctx.lineTo(er, er * 0.42); ctx.quadraticCurveTo(0, 0, -er, er * 0.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0B49B5'; ctx.fillRect(-er, er * 0.28, er * 2, er);
  ctx.restore();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1.1, 1.5 * p.scale);
  ctx.beginPath(); ctx.arc(0, 0, er, 0, Math.PI * 2); ctx.stroke();

  // Metallic aluminum top rim
  ctx.fillStyle = '#D5DFE8';
  ctx.strokeStyle = '#2B3642';
  ctx.beginPath();
  ctx.ellipse(0, -ch + 2 * p.scale, cw * 0.96, cw * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sparkling fizz bubbles popping out!
  if (fizz) {
    ctx.fillStyle = '#FFFDF5';
    for (let i = 0; i < 6; i++) {
      const f = ((t * 2.4 + i * 0.17) % 1);
      const bx = Math.sin(i * 2.1 + t * 5) * cw * 0.85;
      const by = -ch - f * ch * 1.25;
      ctx.globalAlpha = 1 - f;
      ctx.beginPath();
      ctx.arc(bx, by, (2.2 + (i % 2) * 1.4) * p.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawEmptyWallet3D(ctx, cam, center, t) {
  const p = cam.project(center);
  if (!p) return;
  const s = p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(t * 14) * 0.15);
  // Upside-down open brown leather wallet
  ctx.fillStyle = '#6E4226'; ctx.strokeStyle = '#26150A'; ctx.lineWidth = Math.max(2, 2.5 * s);
  ctx.beginPath(); ctx.moveTo(-20 * s, -6 * s); ctx.lineTo(0, -18 * s); ctx.lineTo(20 * s, -6 * s); ctx.lineTo(14 * s, 12 * s); ctx.lineTo(-14 * s, 12 * s); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Dark empty interior slot
  ctx.fillStyle = '#2A180E';
  ctx.beginPath(); ctx.ellipse(0, 10 * s, 13 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Sad flying dust puff / tiny moth falling out!
  const drop = ((t * 1.6) % 1);
  ctx.globalAlpha = 1 - drop;
  ctx.fillStyle = '#DCD6CE';
  ctx.beginPath();
  ctx.arc(-6 * s, (18 + drop * 38) * s, 5 * s, 0, Math.PI * 2);
  ctx.arc(7 * s, (24 + drop * 44) * s, 4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRedPhone3D(ctx, cam, center, ringing, t) {
  const p = cam.project(center);
  if (!p) return;
  const s = p.scale;
  const vib = ringing ? Math.sin(t * 58) * 3 * s : 0;
  ctx.save();
  ctx.translate(p.x + vib, p.y);
  // Retro Cold War Red Hotline Base
  ctx.fillStyle = '#D62828'; ctx.strokeStyle = '#3B0D0D'; ctx.lineWidth = Math.max(1.8, 2.4 * s);
  ctx.beginPath(); ctx.roundRect(-18 * s, -12 * s, 36 * s, 22 * s, 6 * s); ctx.fill(); ctx.stroke();
  // Rotary dial
  ctx.fillStyle = '#FFF5E1'; ctx.beginPath(); ctx.arc(0, 0, 7 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Handset bouncing when ringing
  const lift = ringing ? Math.abs(Math.sin(t * 28)) * 7 * s : 0;
  ctx.fillStyle = '#E63939';
  ctx.beginPath(); ctx.roundRect(-24 * s, -22 * s - lift, 48 * s, 10 * s, 5 * s); ctx.fill(); ctx.stroke();
  if (ringing) {
    ctx.strokeStyle = '#FFE45E'; ctx.lineWidth = 2.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.arc(dir * 28 * s, -20 * s, 10 * s, dir < 0 ? Math.PI * 0.7 : -Math.PI * 0.3, dir < 0 ? Math.PI * 1.3 : Math.PI * 0.3); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCashStack3D(ctx, cam, center, yaw = 0) {
  const xf = (p) => add3(center, rotY(p, yaw));
  fillPoly3D(ctx, cam, [[-15, 0, 8], [15, 0, 8], [15, 14, 8], [-15, 14, 8]].map(xf), '#4FA65B', '#183D1E', 2.0);
  fillPoly3D(ctx, cam, [[-15, 14, -8], [15, 14, -8], [15, 14, 8], [-15, 14, 8]].map(xf), '#72C97D', '#183D1E', 2.0);
  fillPoly3D(ctx, cam, [[-4.5, 0, 8.5], [4.5, 0, 8.5], [4.5, 14, 8.5], [-4.5, 14, 8.5]].map(xf), '#F5D04E', '#523B0D', 1.4);
  const cp = cam.project(xf([0, 7, 9]));
  if (cp) {
    ctx.save();
    ctx.fillStyle = '#244A1E';
    ctx.font = `900 ${Math.max(10, Math.round(13 * cp.scale))}px "ArchivoBlack", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', cp.x, cp.y + 1);
    ctx.restore();
  }
}

// =========================================================================
// 3D STICKMAN RIG (Pepsi CEO & Soviet General + Sunglasses!)
// =========================================================================
function drawActor3D(ctx, cam, actor, t) {
  const {
    pos, bodyYaw = 0, bodyLean = 0, bobY = 0, headYaw = 0, headPitch = 0, headRoll = 0,
    expression = 'smug', talkAmt = 0, blink = 0, sunglasses = 0,
    role = 'ceo', // 'ceo' | 'general'
    armL, armR, legL, legR, squash = 1, heldProp = null
  } = actor;

  const isCEO = role === 'ceo';
  const suitColor = isCEO ? '#1D52A8' : '#4E633D';
  const suitShadow = isCEO ? '#0F2C63' : '#2D3B22';
  const suitHighlight = isCEO ? '#3D7CE0' : '#6D8558';

  const toWorld = (lp) => add3(pos, rotY(rotZ([lp[0] / Math.sqrt(squash), lp[1] * squash + bobY, lp[2] / Math.sqrt(squash)], bodyLean), bodyYaw));

  // Soft floor contact shadow
  const shP = cam.project([pos[0], 0.8, pos[2]]);
  if (shP) {
    ctx.fillStyle = 'rgba(14, 20, 28, 0.38)';
    ctx.beginPath(); ctx.ellipse(shP.x, shP.y, 40 * shP.scale, 13 * shP.scale, 0, 0, Math.PI * 2); ctx.fill();
  }

  const wLegL = legL.map(toWorld), wLegR = legR.map(toWorld), wArmL = armL.map(toWorld), wArmR = armR.map(toWorld);
  const torsoProj = cam.project(toWorld([0, 108, 0]));
  const headCenterW = toWorld([0, 198, 2]);
  if (!torsoProj) return;

  const limbR = 4.6;
  const parts = [];
  const drawShoe = (fw, yaw) => {
    const hP = cam.project(add3(fw, rotY([0, 3, -5], yaw))), tP = cam.project(add3(fw, rotY([0, 3, 14], yaw)));
    if (!hP || !tP) return;
    ctx.save(); ctx.strokeStyle = '#1E1615'; ctx.lineWidth = Math.max(4, 7.2 * hP.scale) * 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hP.x, hP.y); ctx.lineTo(tP.x, tP.y); ctx.stroke(); ctx.restore();
  };

  parts.push({ z: (cam.project(wLegL[1])?.z || torsoProj.z) + 4, draw: () => { drawLimb3D(ctx, cam, wLegL[0], wLegL[1], limbR); drawLimb3D(ctx, cam, wLegL[1], wLegL[2], limbR); drawShoe(wLegL[2], bodyYaw - 0.1); } });
  parts.push({ z: (cam.project(wLegR[1])?.z || torsoProj.z) + 4, draw: () => { drawLimb3D(ctx, cam, wLegR[0], wLegR[1], limbR); drawLimb3D(ctx, cam, wLegR[1], wLegR[2], limbR); drawShoe(wLegR[2], bodyYaw + 0.1); } });

  const drawArm = (wA, prop) => {
    drawLimb3D(ctx, cam, wA[0], wA[1], limbR);
    drawLimb3D(ctx, cam, wA[1], wA[2], limbR);
    drawSphere3D(ctx, cam, wA[2], 9.4);
    if (prop === 'cola') drawColaCan3D(ctx, cam, add3(wA[2], [0, 18, 4]), 1.15, 0.12, true, t);
    if (prop === 'wallet') drawEmptyWallet3D(ctx, cam, add3(wA[2], [0, -14, 8]), t);
    if (prop === 'cash') drawCashStack3D(ctx, cam, add3(wA[2], [0, 12, 6]), bodyYaw);
  };
  parts.push({ z: cam.project(wArmL[1])?.z || torsoProj.z, draw: () => drawArm(wArmL, heldProp === 'left-cola' ? 'cola' : heldProp === 'left-wallet' ? 'wallet' : heldProp === 'left-cash' ? 'cash' : null) });
  parts.push({ z: cam.project(wArmR[1])?.z || torsoProj.z, draw: () => drawArm(wArmR, heldProp === 'right-cola' ? 'cola' : heldProp === 'right-wallet' ? 'wallet' : heldProp === 'right-cash' ? 'cash' : null) });

  // 3D Suit / Military Tunic Torso
  parts.push({
    z: torsoProj.z,
    draw: () => {
      const segs = 14, topR = [], botR = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const tp = cam.project(toWorld([Math.cos(a) * 23, 152, Math.sin(a) * 18]));
        const bp = cam.project(toWorld([Math.cos(a) * 37, 62, Math.sin(a) * 26]));
        if (!tp || !bp) return; topR.push(tp); botR.push(bp);
      }
      let tMin = topR[0], tMax = topR[0], bMin = botR[0], bMax = botR[0];
      for (const p of topR) { if (p.x < tMin.x) tMin = p; if (p.x > tMax.x) tMax = p; }
      for (const p of botR) { if (p.x < bMin.x) bMin = p; if (p.x > bMax.x) bMax = p; }
      const midBot = cam.project(toWorld([0, 59, 26])), midTop = cam.project(toWorld([0, 154, 0]));
      if (!midBot || !midTop) return;

      ctx.save();
      ctx.beginPath(); ctx.moveTo(tMin.x, tMin.y); ctx.quadraticCurveTo(midTop.x, midTop.y - 4 * midTop.scale, tMax.x, tMax.y);
      ctx.lineTo(bMax.x, bMax.y); ctx.quadraticCurveTo(midBot.x, midBot.y + 6 * midBot.scale, bMin.x, bMin.y); ctx.closePath();
      const grad = ctx.createLinearGradient(bMin.x, midTop.y, bMax.x, midBot.y);
      grad.addColorStop(0, suitHighlight); grad.addColorStop(0.46, suitColor); grad.addColorStop(0.9, suitShadow); grad.addColorStop(1, '#121820');
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = '#1E1A18'; ctx.lineWidth = Math.max(1.8, 2.5 * midTop.scale); ctx.stroke();

      const frontDir = rotY([0, 0, 1], bodyYaw), toCam = norm3(sub3(cam.pos, toWorld([0, 118, 0])));
      if (dot3(frontDir, toCam) > -0.15) {
        if (isCEO) {
          // Pepsi CEO: crisp white shirt V + red/blue power tie + lapels
          fillPoly3D(ctx, cam, [toWorld([-12, 150, 16]), toWorld([12, 150, 16]), toWorld([0, 108, 22])], '#FFFFFF', '#1D2533', 1.5);
          fillPoly3D(ctx, cam, [toWorld([-13, 151, 16]), toWorld([-22, 134, 15]), toWorld([-10, 128, 19]), toWorld([0, 108, 22.5])], suitHighlight, '#1D2533', 1.5);
          fillPoly3D(ctx, cam, [toWorld([13, 151, 16]), toWorld([22, 134, 15]), toWorld([10, 128, 19]), toWorld([0, 108, 22.5])], suitColor, '#1D2533', 1.5);
          fillPoly3D(ctx, cam, [toWorld([-3.5, 148, 18.5]), toWorld([3.5, 148, 18.5]), toWorld([5.5, 122, 22]), toWorld([0, 112, 23]), toWorld([-5.5, 122, 22])], '#E62B38', '#3D1014', 1.5);
        } else {
          // Soviet General: gold shoulder epaulets, military belt & colorful chest medals!
          fillPoly3D(ctx, cam, [toWorld([-25, 150, 8]), toWorld([-10, 153, 12]), toWorld([-10, 146, 17]), toWorld([-25, 143, 13])], '#F2C14E', '#5E420E', 1.5);
          fillPoly3D(ctx, cam, [[10, 153, 12], [25, 150, 8], [25, 143, 13], [10, 146, 17]].map(toWorld), '#F2C14E', '#5E420E', 1.5);
          // Leather military belt with gold star buckle
          fillPoly3D(ctx, cam, [toWorld([-32, 92, 23]), toWorld([32, 92, 23]), toWorld([32, 82, 24]), toWorld([-32, 82, 24])], '#3D2314', '#1E1109', 1.6);
          fillPoly3D(ctx, cam, [toWorld([-7, 93, 24.5]), toWorld([7, 93, 24.5]), toWorld([7, 81, 25]), toWorld([-7, 81, 25])], '#F2C14E', '#543A0C', 1.4);
          // Row of 3 medals on left chest
          const mCols = ['#E63946', '#F4C430', '#48CAE4'];
          mCols.forEach((mc, idx) => {
            const mp = cam.project(toWorld([7 + idx * 7.5, 126, 20.5]));
            if (mp) {
              ctx.fillStyle = mc; ctx.strokeStyle = '#2B2118'; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.arc(mp.x, mp.y, Math.max(2.5, 4 * mp.scale), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
          });
        }
      }
      ctx.restore();
    }
  });

  // 3D Head + Spherical Meme Face + CEO Hair / Soviet Officer Peaked Cap + Sunglasses!
  const headProj = cam.project(headCenterW);
  if (headProj) {
    parts.push({
      z: headProj.z - 6,
      draw: () => {
        const rx = 46 / Math.sqrt(squash), ry = 40.5 * squash, rz = 43 / Math.sqrt(squash);
        const sRx = rx * headProj.scale, sRy = ry * headProj.scale;
        const totalYaw = bodyYaw + headYaw, hRoll = headRoll + bodyLean * 0.5;
        const headPoint = (th, ph, rm = 1) => {
          const cp = Math.cos(ph);
          return add3(headCenterW, rotY(rotX(rotZ([Math.sin(th) * cp * rx * rm, Math.sin(ph) * ry * rm, Math.cos(th) * cp * rz * rm], hRoll), headPitch), totalYaw));
        };
        const headNormal = (th, ph) => {
          const cp = Math.cos(ph);
          return norm3(rotY(rotX(rotZ([Math.sin(th) * cp, Math.sin(ph), Math.cos(th) * cp], hRoll), headPitch), totalYaw));
        };

        // 1. Matte-White 3D Shaded Ovoid Head
        ctx.save();
        ctx.save();
        ctx.translate(headProj.x, headProj.y); ctx.rotate(-hRoll);
        ctx.beginPath(); ctx.ellipse(0, 0, sRx, sRy, 0, 0, Math.PI * 2);
        const hg = ctx.createRadialGradient(-sRx * 0.28, -sRy * 0.34, sRx * 0.08, sRx * 0.08, sRy * 0.12, sRx * 1.18);
        hg.addColorStop(0, '#FFFFFF'); hg.addColorStop(0.52, '#F9F6F2'); hg.addColorStop(0.80, '#DCE2EC'); hg.addColorStop(0.95, '#BFC9DB'); hg.addColorStop(1, '#F2D8BC');
        ctx.fillStyle = hg; ctx.fill();
        ctx.strokeStyle = '#231917'; ctx.lineWidth = Math.max(1.8, sRx * 0.048); ctx.stroke();
        ctx.restore();

        // 2. Spherical Face Features (ZERO eyelid seams via clipping!)
        const toCam = norm3(sub3(cam.pos, headCenterW));
        if (dot3(headNormal(0, 0), toCam) > 0.05) {
          const fs = headProj.scale, eyeR = 7.4 * fs, isBlink = blink > 0.65;
          const leftEP = cam.project(headPoint(-0.30, 0.06, 1.02));
          const rightEP = cam.project(headPoint(0.28, 0.06, 1.02));
          const mouthP = cam.project(headPoint(0.02, -0.35, 1.03));

          const drawEye = (ep, side) => {
            if (!ep) return;
            const isLeft = side < 0;
            const fore = clamp(dot3(headNormal(isLeft ? -0.30 : 0.28, 0.06), toCam), 0.25, 1);
            ctx.save(); ctx.translate(ep.x, ep.y); ctx.rotate(-hRoll); ctx.scale(fore, 1);
            if (isBlink || (expression === 'triumph' && !isLeft)) {
              ctx.strokeStyle = '#231614'; ctx.lineWidth = Math.max(2.4, 3.6 * fs); ctx.lineCap = 'round';
              ctx.beginPath(); ctx.arc(0, 2 * fs, eyeR * 0.92, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
            } else if (expression === 'greedy') {
              const pulse = 1 + Math.sin(t * 18) * 0.1; ctx.scale(pulse, pulse);
              ctx.fillStyle = '#F7C948'; ctx.strokeStyle = '#3B230B'; ctx.lineWidth = Math.max(2, 2.4 * fs);
              ctx.beginPath(); ctx.arc(0, 0, eyeR * 1.38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#3B230B'; ctx.font = `900 ${Math.round(eyeR * 2)}px "ArchivoBlack", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1);
            } else if (expression === 'shock') {
              ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#231614'; ctx.lineWidth = Math.max(2.2, 3.0 * fs);
              ctx.beginPath(); ctx.ellipse(0, 0, eyeR * 1.45, eyeR * 1.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#191110'; ctx.beginPath(); ctx.arc(Math.sin(t * 28) * fs, 0, eyeR * 0.36, 0, Math.PI * 2); ctx.fill();
            } else {
              const r = expression === 'sweat' ? eyeR * 1.05 : eyeR * 0.96;
              if (expression === 'sweat' || expression === 'angry') {
                ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#231614'; ctx.lineWidth = Math.max(2, 2.6 * fs);
                ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              }
              const hasLid = expression === 'smug' || expression === 'scheming' || expression === 'triumph';
              const lidY = expression === 'scheming' ? -r * 0.05 : -r * 0.26;
              const lidSlope = expression === 'scheming' ? (isLeft ? 2.2 : -2.2) * fs : 0;
              ctx.save();
              if (hasLid) {
                ctx.beginPath(); ctx.moveTo(-r * 2.2, lidY - lidSlope); ctx.lineTo(r * 2.2, lidY + lidSlope); ctx.lineTo(r * 2.2, r * 2.6); ctx.lineTo(-r * 2.2, r * 2.6); ctx.closePath(); ctx.clip();
              }
              const px = expression === 'scheming' ? 2.2 * fs : 0.8 * fs, py = expression === 'smug' ? 1.8 * fs : 0.5 * fs;
              ctx.fillStyle = '#231614'; ctx.beginPath(); ctx.arc(px, py, r * 0.92, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(px - r * 0.28, py - r * 0.28, r * 0.26, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
              if (hasLid) {
                ctx.strokeStyle = '#231614'; ctx.lineWidth = Math.max(2.4, 3.6 * fs); ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(-r * 1.28, lidY - lidSlope * 0.6); ctx.lineTo(r * 1.28, lidY + lidSlope * 0.6); ctx.stroke();
              }
            }
            ctx.restore();
          };
          drawEye(leftEP, -1); drawEye(rightEP, 1);

          // Expressive Brows (thick & bushy for Soviet General!)
          const drawBrow = (th, ph, tilt, lift, curved = false) => {
            const a = cam.project(headPoint(th - 0.18, ph + lift - tilt, 1.03));
            const m = cam.project(headPoint(th, ph + lift + (curved ? 0.07 : 0), 1.04));
            const b = cam.project(headPoint(th + 0.18, ph + lift + tilt, 1.03));
            if (!a || !m || !b) return;
            ctx.strokeStyle = isCEO ? '#36271C' : '#3E3632';
            ctx.lineWidth = Math.max(2.8, (isCEO ? 4.2 : 6.4) * fs); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(m.x, m.y, b.x, b.y); ctx.stroke();
          };
          if (expression === 'smug' || expression === 'triumph') { drawBrow(-0.31, 0.32, 0.02, 0.05, true); drawBrow(0.28, 0.30, -0.04, -0.02); }
          else if (expression === 'scheming') { drawBrow(-0.30, 0.29, -0.11, -0.02); drawBrow(0.28, 0.29, 0.11, -0.02); }
          else if (expression === 'shock') { drawBrow(-0.32, 0.42, 0.06, 0.06, true); drawBrow(0.30, 0.42, -0.06, 0.06, true); }
          else if (expression === 'sweat') { drawBrow(-0.31, 0.34, 0.11, 0.02, true); drawBrow(0.29, 0.34, -0.11, 0.02, true); }
          else { drawBrow(-0.32, 0.39, 0.04, 0.05, true); drawBrow(0.30, 0.39, -0.04, 0.05, true); }

          // Soviet General's epic bushy gray-brown walrus mustache!
          if (!isCEO) {
            const musL = cam.project(headPoint(-0.28, -0.18, 1.04));
            const musM = cam.project(headPoint(0, -0.12, 1.06));
            const musR = cam.project(headPoint(0.28, -0.18, 1.04));
            if (musL && musM && musR) {
              ctx.strokeStyle = '#574E49'; ctx.lineWidth = Math.max(4, 8.2 * fs); ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(musL.x, musL.y); ctx.quadraticCurveTo(musM.x, musM.y - 4 * fs, musR.x, musR.y); ctx.stroke();
            }
          }

          // Cool 3D Deal-With-It Sunglasses sliding down onto Pepsi CEO in Beat 5!
          if (sunglasses > 0.01 && leftEP && rightEP) {
            const slideY = (1 - easeOutBack(sunglasses, 1.5)) * -65 * fs;
            const midX = (leftEP.x + rightEP.x) * 0.5;
            const midY = (leftEP.y + rightEP.y) * 0.5 + slideY;
            const span = Math.hypot(rightEP.x - leftEP.x, rightEP.y - leftEP.y);
            ctx.save();
            ctx.translate(midX, midY); ctx.rotate(-hRoll);
            ctx.fillStyle = '#12151C'; ctx.strokeStyle = '#2B313D'; ctx.lineWidth = Math.max(2, 2.5 * fs);
            // Left & right sleek lenses + bridge
            ctx.beginPath(); ctx.roundRect(-span * 0.92, -11 * fs, span * 0.80, 22 * fs, 5 * fs); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.roundRect(span * 0.12, -11 * fs, span * 0.80, 22 * fs, 5 * fs); ctx.fill(); ctx.stroke();
            ctx.fillRect(-span * 0.15, -5 * fs, span * 0.30, 5 * fs);
            // Diagonal white cool glare slash!
            ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = Math.max(2, 3.2 * fs);
            ctx.beginPath(); ctx.moveTo(-span * 0.72, -8 * fs); ctx.lineTo(-span * 0.52, 8 * fs); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(span * 0.32, -8 * fs); ctx.lineTo(span * 0.52, 8 * fs); ctx.stroke();
            ctx.restore();
          }

          // Expressive Mouth
          if (mouthP) {
            const mFore = clamp(dot3(headNormal(0.02, -0.35), toCam), 0.3, 1);
            ctx.save(); ctx.translate(mouthP.x, mouthP.y); ctx.rotate(-hRoll); ctx.scale(mFore, 1);
            const mw = 18 * fs, open = (0.3 + talkAmt * 0.7) * 9 * fs;
            ctx.strokeStyle = '#231614'; ctx.lineWidth = Math.max(2.3, 3.3 * fs); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            if (expression === 'smug' || expression === 'scheming' || expression === 'triumph' || expression === 'greedy') {
              const gh = Math.max(6 * fs, open * 1.15);
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath(); ctx.moveTo(-mw * 0.95, 2 * fs); ctx.quadraticCurveTo(0, -1 * fs, mw * 1.05, -5 * fs); ctx.quadraticCurveTo(mw * 0.55, gh + 4 * fs, -mw * 0.95, 2 * fs); ctx.closePath(); ctx.fill(); ctx.stroke();
              ctx.lineWidth = Math.max(1.4, 2 * fs);
              ctx.beginPath(); ctx.moveTo(-mw * 0.25, 0.5 * fs); ctx.lineTo(-mw * 0.22, gh * 0.85); ctx.moveTo(mw * 0.32, -2 * fs); ctx.lineTo(mw * 0.28, gh * 0.72); ctx.stroke();
            } else if (expression === 'shock') {
              ctx.fillStyle = '#5E1B24'; ctx.beginPath(); ctx.ellipse(0, 4 * fs, mw * 0.58, Math.max(11 * fs, open * 1.65), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            } else {
              ctx.beginPath(); ctx.moveTo(-mw * 0.85, 3 * fs); ctx.quadraticCurveTo(-mw * 0.35, -3 * fs, 0, 2 * fs); ctx.quadraticCurveTo(mw * 0.35, 7 * fs, mw * 0.85, 1 * fs); ctx.stroke();
            }
            ctx.restore();
          }

          if (expression === 'sweat') {
            const dp = cam.project(headPoint(-0.68, 0.30 - ((t * 1.4) % 1) * 0.22, 1.06));
            if (dp) {
              const dr = 6.8 * fs; ctx.fillStyle = '#6BD4FF'; ctx.strokeStyle = '#1A4B6E'; ctx.lineWidth = 1.8;
              ctx.beginPath(); ctx.moveTo(dp.x, dp.y - dr * 1.5); ctx.quadraticCurveTo(dp.x + dr, dp.y + dr * 0.3, dp.x, dp.y + dr); ctx.quadraticCurveTo(dp.x - dr, dp.y + dr * 0.3, dp.x, dp.y - dr * 1.5); ctx.fill(); ctx.stroke();
            }
          }
        }

        // 3. 3D Sculpted CEO Blonde Hair OR 3D Soviet Officer Peaked Cap!
        if (isCEO) {
          const crown = [];
          for (let i = 0; i <= 14; i++) { const f = i / 14; crown.push([lerp(-1.22, 1.22, f), 0.48 + Math.sin(f * Math.PI) * 0.22 + (f < 0.4 ? 0.05 : 0), 1.06]); }
          for (let i = 14; i >= 0; i--) { const f = i / 14; crown.push([lerp(-1.14, 1.14, f), 0.92 + Math.sin(f * Math.PI) * 0.34, 1.14]); }
          fillPoly3D(ctx, cam, crown.map(([th, ph, rm]) => headPoint(th, ph, rm)), '#D9A74A', '#3D2B10', 2.0);
          fillPoly3D(ctx, cam, [[-1.32, 0.48, 1.07], [-0.90, 0.52, 1.06], [-0.88, 0.04, 1.06], [-1.30, -0.08, 1.08]].map(([th, ph, rm]) => headPoint(th, ph, rm)), '#EBC068', '#3D2B10', 1.8);
          fillPoly3D(ctx, cam, [[0.88, 0.52, 1.06], [1.30, 0.46, 1.07], [1.30, -0.08, 1.08], [0.89, 0.04, 1.06]].map(([th, ph, rm]) => headPoint(th, ph, rm)), '#BD8E36', '#3D2B10', 1.8);
        } else {
          // 3D Soviet Officer Peaked Cap positioned cleanly above brows!
          const hb = cam.project(headPoint(0, 0.90, 1.04));
          if (hb) {
            const s = hb.scale;
            ctx.save(); ctx.translate(hb.x, hb.y - 5 * s); ctx.rotate(-hRoll);
            // Wide flared olive military crown
            const cg = ctx.createLinearGradient(-56 * s, -48 * s, 56 * s, 0);
            cg.addColorStop(0, '#6B8255'); cg.addColorStop(0.5, '#4F633E'); cg.addColorStop(1, '#2D3A22');
            ctx.fillStyle = cg; ctx.strokeStyle = '#1B2215'; ctx.lineWidth = Math.max(2, 2.6 * s);
            ctx.beginPath();
            ctx.moveTo(-40 * s, 0); ctx.lineTo(-56 * s, -32 * s);
            ctx.quadraticCurveTo(0, -52 * s, 56 * s, -32 * s);
            ctx.lineTo(40 * s, 0); ctx.closePath();
            ctx.fill(); ctx.stroke();
            // Red military cap band
            ctx.fillStyle = '#B8292F';
            ctx.fillRect(-40 * s, -12 * s, 80 * s, 12 * s);
            ctx.strokeRect(-40 * s, -12 * s, 80 * s, 12 * s);
            // Glossy black officer visor
            ctx.fillStyle = '#191C22';
            ctx.beginPath(); ctx.ellipse(0, 3 * s, 44 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            // Gold-rimmed Red Star emblem centered on crown!
            drawStar(ctx, 0, -24 * s, 11 * s, 4.8 * s, '#E62E2E', '#F7C948');
            ctx.restore();
          }
        }
        ctx.restore();
      }
    });
  }

  parts.sort((a, b) => b.z - a.z);
  for (const p of parts) p.draw();
}

// =========================================================================
// 6-BEAT PEPSI NAVY STORY CHOREOGRAPHY
// =========================================================================
export function evaluatePepsiState(t, timeline) {
  const beats = timeline.beats;
  let activeBeat = beats[beats.length - 1], beatIdx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) { if (t < beats[i].end + 0.16) { activeBeat = beats[i]; beatIdx = i; break; } }
  const u = clamp((t - activeBeat.start) / Math.max(0.1, activeBeat.duration), 0, 1);

  let activeCue = null;
  for (const b of beats) for (const c of b.cues) if (t >= c.start && t <= c.end + 0.12) activeCue = c;

  const talkPulse = t >= activeBeat.start && t <= activeBeat.end ? 0.5 + 0.5 * Math.sin(t * 22) * Math.cos(t * 9.3) : 0;
  const blinkC = (t % 3.5) > 3.34 ? 1 : 0;
  const blinkG = ((t + 1.4) % 3.8) > 3.64 ? 1 : 0;

  const camSpec = { pos: [0, 175, 470], target: [0, 155, 0], fov: 46, roll: 0 };
  let speedLines = 0, stampProgress = 0, whipBlur = 0;
  let deskSub = null, deskPhone = null, deskCola = null;
  let flyingItems = [];

  const ceo = {
    role: 'ceo', pos: [-84, 0, -6], bodyYaw: 0.28, bodyLean: 0, bobY: Math.sin(t * 3.8) * 2.2,
    headYaw: 0.08, headPitch: 0, headRoll: Math.sin(t * 2.5) * 0.04,
    expression: 'smug', talkAmt: talkPulse, blink: blinkC, sunglasses: 0,
    armL: [[-22, 140, 0], [-42, 110, 12], [-34, 86, 22]],
    armR: [[22, 140, 0], [44, 126, 24], [46, 146, 36]],
    legL: [[-13, 66, 0], [-16, 34, 2], [-18, 4, 4]], legR: [[13, 66, 0], [16, 34, -2], [18, 4, -2]],
    squash: 1, heldProp: null
  };
  const general = {
    role: 'general', pos: [84, 0, -4], bodyYaw: -0.34, bodyLean: 0, bobY: Math.sin(t * 3.2 + 1) * 1.8,
    headYaw: -0.1, headPitch: 0, headRoll: 0,
    expression: 'smug', talkAmt: 0, blink: blinkG, sunglasses: 0,
    armL: [[-22, 140, 0], [-42, 110, 14], [-36, 92, 26]],
    armR: [[22, 140, 0], [40, 108, 12], [34, 86, 20]],
    legL: [[-13, 66, 0], [-16, 34, 2], [-18, 4, 4]], legR: [[13, 66, 0], [16, 34, -2], [18, 4, -2]],
    squash: 1, heldProp: null
  };

  if (beatIdx === 0) {
    // BEAT 1: Wide Harbor Submarine Reveal -> Whip Push-In onto Pepsi CEO raising fizzy 3D Cola Can!
    const push = easeOutCubic(smoothstep(0.18, 0.70, u));
    camSpec.pos = [lerp(12, -72, push), lerp(188, 194, push), lerp(530, 274, push)];
    camSpec.target = [lerp(0, -80, push), lerp(176, 184, push), lerp(-60, -6, push)];
    whipBlur = u > 0.18 && u < 0.40 ? Math.sin(((u - 0.18) / 0.22) * Math.PI) * 0.45 : 0;

    ceo.bodyYaw = lerp(0.16, 0.10, push);
    ceo.expression = 'smug';
    ceo.heldProp = 'right-cola';
    ceo.armL = [[-22, 140, 0], [-46, 148, -10], [-36, 178, -22]]; // pointing thumb back at the 3D submarine!
    ceo.armR = [[22, 140, 0], [44, 134, 24], [46, 152 + Math.sin(t * 7) * 6, 36]];
    general.pos = [122, 0, -20]; general.expression = 'smug';
  } else if (beatIdx === 1) {
    // BEAT 2: Soviet General loves cola, then flips empty wallet upside down in sweat!
    const pan = easeInOutCubic(smoothstep(0.0, 0.26, u));
    const zoom = easeOutCubic(smoothstep(0.38, 0.88, u));
    whipBlur = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) * 0.72 : 0;
    camSpec.pos = [lerp(-65, 62, pan), lerp(192, 186, pan), lerp(290, 355, pan) - zoom * 65];
    camSpec.target = [lerp(-74, 56, pan), lerp(182, 174, pan), lerp(-6, 4, pan)];

    general.pos = [76, 0, 2];
    general.bodyYaw = -0.24;
    general.expression = u < 0.46 ? 'triumph' : 'sweat';
    general.talkAmt = talkPulse * 0.6;
    if (u < 0.46) {
      general.heldProp = 'left-cola';
      general.armL = [[-22, 140, 0], [-44, 156, 26], [-24, 168, 40]];
    } else {
      general.heldProp = 'left-wallet';
      general.armL = [[-22, 140, 0], [-48, 136, 28], [-38, 158, 42]];
      deskCola = { pos: [30, 108, 72] };
    }
    ceo.pos = [-86, 0, -4]; ceo.expression = 'sweat';
  } else if (beatIdx === 2) {
    // BEAT 3: Soviet General slams 3D Submarine Model onto table! ("没钱，用军舰抵债！")
    const push = easeOutBack(smoothstep(0.0, 0.32, u), 1.15);
    const slamU = smoothstep(0.56, 0.68, u);
    const slamBounce = easeOutBack(slamU, 1.8);
    const shake = u > 0.60 && u < 0.78 ? Math.sin(t * 76) * (1 - (u - 0.60) / 0.18) * 14 : 0;
    whipBlur = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) * 0.65 : 0;

    camSpec.pos = [lerp(62, 54, push) + shake, lerp(186, 184, push) + shake * 0.5, lerp(300, 245, push)];
    camSpec.target = [lerp(56, 44, push), lerp(174, 166, push), lerp(4, 14, push)];

    general.pos = [72, 0, 0];
    general.bodyYaw = -0.32;
    general.expression = u < 0.45 ? 'scheming' : 'smug';
    general.talkAmt = talkPulse;
    general.armL = [[-22, 140, 0], [-52, lerp(168, 118, slamBounce), 34], [-58, lerp(196, 106, slamBounce), 62]];
    if (u > 0.46) {
      deskSub = { pos: [4, lerp(210, 96, clamp(slamBounce, 0, 1.05)), 72], scale: 0.46, yaw: 0.15 };
    }
    speedLines = u > 0.58 ? 0.65 : 0;
    ceo.pos = [-90, 0, -6]; ceo.expression = 'shock';
  } else if (beatIdx === 3) {
    // BEAT 4: Pepsi CEO turns GREEDY ($) — 3D Cola Cans & Mini Submarines swirl in mid-air!
    const cut = easeOutCubic(smoothstep(0.0, 0.22, u));
    whipBlur = u < 0.18 ? Math.sin((u / 0.18) * Math.PI) * 0.72 : 0;
    camSpec.pos = [lerp(50, -66, cut), lerp(184, 190, cut), lerp(250, 268, cut) - smoothstep(0.4, 0.9, u) * 32];
    camSpec.target = [lerp(42, -68, cut), lerp(166, 178, cut), lerp(12, 4, cut)];

    ceo.pos = [-76, 0, 2];
    ceo.bodyYaw = 0.20;
    ceo.expression = u < 0.22 ? 'shock' : 'greedy';
    ceo.talkAmt = talkPulse;
    ceo.armL = [[-22, 140, 0], [-52, 152, 24], [-46, 176 + Math.sin(t * 10) * 8, 36]];
    ceo.armR = [[22, 140, 0], [52, 152, 24], [46, 176 + Math.cos(t * 10) * 8, 36]];
    deskSub = { pos: [4, 96, 72], scale: 0.46, yaw: 0.15 + t * 0.4 };
    speedLines = u > 0.24 ? 0.58 : 0;

    // Swirling 3D Cola Cans + Mini Submarines orbiting around CEO without blocking his $ eyes!
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + t * 1.3;
      const sideX = Math.cos(ang) >= 0 ? 1 : -1;
      const xPos = -74 + sideX * (58 + Math.abs(Math.cos(ang)) * 42);
      const yPos = 105 + Math.sin(ang) * 72 + (i % 2 === 0 ? -10 : 12);
      flyingItems.push({
        kind: i % 2 === 0 ? 'cola' : 'sub',
        pos: [xPos, yPos, -18 + Math.sin(ang) * 38],
        tilt: Math.sin(t * 5 + i) * 0.4
      });
    }
    general.pos = [92, 0, -10]; general.expression = 'triumph';
  } else if (beatIdx === 4) {
    // BEAT 5: Wide Pull-Back! Red Hotline Ringing on Desk + Pepsi CEO puts on 3D Cool Sunglasses!
    const pull = easeOutCubic(smoothstep(0.0, 0.34, u));
    const pushCEO = easeInOutCubic(smoothstep(0.45, 0.88, u));
    camSpec.pos = [lerp(-60, 0, pull) - pushCEO * 58, lerp(188, 186, pull), lerp(240, 470, pull) - pushCEO * 195];
    camSpec.target = [lerp(-64, 0, pull) - pushCEO * 66, lerp(176, 166, pull), lerp(4, 2, pull)];

    deskPhone = { pos: [12, 95, 74], ringing: u < 0.55 };
    deskSub = { pos: [-54, 96, 70], scale: 0.38, yaw: -0.2 };

    ceo.pos = [-76, 0, 2];
    ceo.bodyYaw = 0.16;
    ceo.expression = 'smug';
    ceo.sunglasses = smoothstep(0.42, 0.64, u);
    ceo.heldProp = 'right-cola';
    ceo.armL = [[-22, 140, 0], [-48, 128, 16], [-34, 108, 22]];
    ceo.armR = [[22, 140, 0], [44, 138, 24], [46, 158, 34]];

    general.pos = [82, 0, -4];
    general.bodyYaw = -0.32;
    general.expression = 'triumph';
    general.armL = [[-22, 140, 0], [-48, 150, 22], [-42, 178, 32]]; // proud thumbs-up wave
  } else {
    // BEAT 6: TWIST PUNCHLINE! Hard Whip Zoom onto winking CEO holding Cash Stack + "汽水换潜艇！" stamp!
    const pop = easeOutBack(smoothstep(0.05, 0.32, u), 1.5);
    const stampU = smoothstep(0.56, 0.76, u);
    stampProgress = stampU;
    const shake = u > 0.58 && u < 0.74 ? Math.sin(t * 72) * (1 - (u - 0.58) / 0.16) * 11 : 0;
    whipBlur = u < 0.18 ? Math.sin((u / 0.18) * Math.PI) * 0.68 : 0;

    camSpec.pos = [lerp(-40, -8, pop) + shake, lerp(186, 192, pop) + shake * 0.4, lerp(310, 246, pop)];
    camSpec.target = [lerp(-45, -6, pop), lerp(172, 182, pop), lerp(0, 6, pop)];

    ceo.pos = [-12, 0, 12];
    ceo.bodyYaw = 0.06;
    ceo.headRoll = -0.05 + Math.sin(t * 5) * 0.04;
    ceo.expression = u < 0.50 ? 'smug' : 'triumph';
    ceo.heldProp = 'right-cash';
    ceo.armR = [[22, 140, 0], [42, 138, 22], [35, 152 + Math.sin(t * 8) * 5, 28]];
    ceo.armL = [[-22, 140, 0], [-48, 134, 24], [-40, 156, 36]];
    general.pos = [110, 0, -36]; general.expression = 'shock';
    speedLines = u > 0.54 ? 0.72 : 0.25 * pop;
  }

  return { beatIdx, activeCue, camSpec, ceo, general, deskSub, deskPhone, deskCola, flyingItems, speedLines, stampProgress, whipBlur };
}

export function renderPepsiFrame(
  ctx,
  width,
  height,
  state,
  t,
  fontFamily = '"YaHeiBold", "SimHeiBold", sans-serif',
  stampText = '汽水换潜艇！',
  zhFontFamily = '"YaHeiBold", "SimHeiBold", sans-serif'
) {
  const cam = new Camera3D(width, height, state.camSpec);
  drawHarborAndBriefingRoom3D(ctx, cam, t);

  const list = [];
  const pC = cam.project(state.ceo.pos);
  const pG = cam.project(state.general.pos);
  const pD = cam.project([0, 42, 74]);
  if (pC) list.push({ z: pC.z, draw: () => drawActor3D(ctx, cam, state.ceo, t) });
  if (pG) list.push({ z: pG.z, draw: () => drawActor3D(ctx, cam, state.general, t) });
  if (pD) {
    list.push({
      z: pD.z,
      draw: () => {
        drawCommandDesk3D(ctx, cam);
        if (state.deskCola) drawColaCan3D(ctx, cam, state.deskCola.pos, 1.0, 0, false, t);
        if (state.deskSub) drawSubmarine3D(ctx, cam, state.deskSub.pos, state.deskSub.scale, state.deskSub.yaw, 0);
        if (state.deskPhone) drawRedPhone3D(ctx, cam, state.deskPhone.pos, state.deskPhone.ringing, t);
      }
    });
  }
  for (const it of state.flyingItems || []) {
    const pf = cam.project(it.pos);
    if (pf) {
      list.push({
        z: pf.z,
        draw: () => {
          if (it.kind === 'cola') drawColaCan3D(ctx, cam, it.pos, 0.95, it.tilt, false, t);
          else drawSubmarine3D(ctx, cam, it.pos, 0.26, it.tilt, 0);
        }
      });
    }
  }
  list.sort((a, b) => b.z - a.z);
  for (const it of list) it.draw();

  // Radial Speed Lines
  if (state.speedLines > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 248, 232, ${0.42 * state.speedLines})`;
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + Math.floor(t * 15) * 0.07;
      const inner = Math.min(width, height) * (0.35 + ((i * 37) % 10) * 0.014);
      ctx.lineWidth = 2 + (i % 3) * 1.8;
      ctx.beginPath();
      ctx.moveTo(width * 0.5 + Math.cos(ang) * inner, height * 0.44 + Math.sin(ang) * inner);
      ctx.lineTo(width * 0.5 + Math.cos(ang) * height * 0.85, height * 0.44 + Math.sin(ang) * height * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Whip-pan streak
  if (state.whipBlur > 0.05) {
    ctx.save(); ctx.globalAlpha = state.whipBlur * 0.22;
    const lg = ctx.createLinearGradient(0, 0, width, 0);
    lg.addColorStop(0, 'rgba(230,245,255,0)'); lg.addColorStop(0.5, 'rgba(230,245,255,0.7)'); lg.addColorStop(1, 'rgba(230,245,255,0)');
    ctx.fillStyle = lg;
    for (let i = 0; i < 14; i++) ctx.fillRect(0, (i * 97 + t * 900) % height, width, 4 + (i % 3) * 3);
    ctx.restore();
  }

  // Subtle naval vignette
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.48, width * 0.34, width * 0.5, height * 0.5, height * 0.74);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(10, 16, 26, 0.36)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, width, height);

  // Beat 6 Punchline Stamp ("汽水换潜艇！") cleanly above head!
  if (state.stampProgress > 0.01) {
    const sp = easeOutBack(state.stampProgress, 1.8);
    const scale = lerp(2.5, 1.0, sp);
    ctx.save();
    ctx.translate(width * 0.5, height * 0.13);
    ctx.rotate(-0.10);
    ctx.scale(scale, scale);
    ctx.globalAlpha = clamp(state.stampProgress * 2.5, 0, 1);
    const bw = width * 0.68, bh = width * 0.17;
    ctx.fillStyle = 'rgba(218, 38, 44, 0.94)';
    ctx.strokeStyle = '#FFF5D6';
    ctx.lineWidth = Math.max(4, width * 0.01);
    ctx.beginPath(); ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = `900 ${Math.round(width * (stampText.length > 8 ? 0.072 : 0.088))}px ${fontFamily}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(stampText, 0, 2);
    ctx.restore();
  }

  // Bold Centered B6 Captions (with optional bilingual Chinese line 4px smaller right below!)
  if (state.activeCue) {
    const cue = state.activeCue;
    const fontSize = Math.round(width * 0.068);
    const hasZh = Boolean(cue.zh);
    const baselineY = Math.round(height * (hasZh ? 0.725 : 0.745));
    ctx.save();
    ctx.font = `900 ${fontSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    let segs = [{ str: cue.text, color: '#FFFFFF' }];
    if (cue.highlight && cue.text.includes(cue.highlight)) {
      const idx = cue.text.indexOf(cue.highlight);
      segs = [
        { str: cue.text.slice(0, idx), color: '#FFFFFF' },
        { str: cue.highlight, color: '#FFE14D' },
        { str: cue.text.slice(idx + cue.highlight.length), color: '#FFFFFF' }
      ].filter((s) => s.str.length > 0);
    }
    const totalW = segs.reduce((a, s) => a + ctx.measureText(s.str).width, 0);
    const sx = totalW > width - 60 ? (width - 60) / totalW : 1;
    ctx.translate(width * 0.5, baselineY); ctx.scale(sx, 1);
    let x = -totalW * 0.5; ctx.textAlign = 'left';
    for (const seg of segs) {
      ctx.strokeStyle = '#171319'; ctx.lineWidth = Math.max(8, fontSize * 0.22);
      ctx.strokeText(seg.str, x, 0);
      ctx.fillStyle = seg.color; ctx.fillText(seg.str, x, 0);
      x += ctx.measureText(seg.str).width;
    }
    ctx.restore();

    if (hasZh) {
      const zhFontSize = Math.max(16, fontSize - 4);
      const zhBaselineY = baselineY + Math.round(fontSize * 1.28);
      ctx.save();
      ctx.font = `900 ${zhFontSize}px ${zhFontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      const zhW = ctx.measureText(cue.zh).width;
      const zhSx = zhW > width - 64 ? (width - 64) / zhW : 1;
      ctx.translate(width * 0.5, zhBaselineY);
      ctx.scale(zhSx, 1);
      ctx.strokeStyle = '#171319';
      ctx.lineWidth = Math.max(7, zhFontSize * 0.21);
      ctx.strokeText(cue.zh, 0, 0);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(cue.zh, 0, 0);
      ctx.restore();
    }
  }
}
