// Instrument cluster for the vehicles, drawn on one small canvas: speed dial with a segmented rpm ring, gear, an artificial-horizon
// tilt indicator (lean for the bike, roll for the cars), a top-down tyre-grip diagram and the boost meter.
const TAU = Math.PI * 2, A0 = 135 * Math.PI / 180, SWEEP = 270 * Math.PI / 180;
const W = 330, H = 188, CX = 112, CY = 98;

function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const arc = (c, r, f0, f1) => { c.beginPath(); c.arc(CX, CY, r, A0 + SWEEP * f0, A0 + SWEEP * f1); c.stroke(); };
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

/** canvas: the <canvas> to draw on. Returns { draw(state) }.
 *  state: { name, kmh, max, rpm, gear, boost, boosting, lean, pitch, tiltLabel, wheels:[{x,z,v}], tick } */
export function makeGauge(canvas) {
  const c = canvas.getContext('2d'); let dpr = 0;
  function fit() {
    const d = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1); if (d === dpr) return; dpr = d;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  fit();
  let flash = 0;
  function draw(s) {
    fit(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const f = Math.min(1, Math.max(0, s.kmh / s.max)), rpm = Math.min(1, Math.max(0, s.rpm));
    flash = (flash + 1) % 8;
    // ---- rpm ring (segments)
    c.lineCap = 'butt'; c.lineWidth = 5;
    const NS = 32;
    for (let i = 0; i < NS; i++) {
      const a = i / NS, b = (i + 0.78) / NS, lit = (i + 0.5) / NS < rpm, red = a > 0.82;
      c.strokeStyle = lit ? (red ? (rpm > 0.97 && flash < 4 ? '#ffd0c8' : '#ff5a4a') : a > 0.64 ? '#ffc15a' : '#7fe3c0') : 'rgba(255,255,255,.09)';
      arc(c, 87, a, b);
    }
    // ---- speed track
    c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.10)'; arc(c, 70, 0, 1);
    if (f > 0.004) {
      c.strokeStyle = hsl(168 - 150 * f, 84, 60); arc(c, 70, 0, f);
      c.lineWidth = 2; c.strokeStyle = hsl(168 - 150 * f, 90, 75, 0.9); arc(c, 62.5, 0, f);
    }
    // ---- ticks and labels
    c.lineCap = 'butt'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 9.5px system-ui,sans-serif';
    for (let v = 0; v <= s.max + 0.1; v += 10) {
      const a = A0 + SWEEP * v / s.max, major = v % 20 === 0, r0 = 56, r1 = major ? 49 : 52.5;
      c.strokeStyle = major ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.35)'; c.lineWidth = major ? 1.6 : 1;
      c.beginPath(); c.moveTo(CX + Math.cos(a) * r0, CY + Math.sin(a) * r0); c.lineTo(CX + Math.cos(a) * r1, CY + Math.sin(a) * r1); c.stroke();
      if (major && v > 0 && v < s.max - 1) { c.fillStyle = 'rgba(255,255,255,.62)'; c.fillText(String(v), CX + Math.cos(a) * 40, CY + Math.sin(a) * 40); }
    }
    // ---- needle
    const na = A0 + SWEEP * f;
    c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 4;
    c.beginPath(); c.moveTo(CX + Math.cos(na) * 14, CY + Math.sin(na) * 14); c.lineTo(CX + Math.cos(na) * 60, CY + Math.sin(na) * 60); c.stroke(); c.shadowBlur = 0;
    c.fillStyle = '#10161a'; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(CX, CY, 7, 0, TAU); c.fill(); c.stroke();
    // ---- digital speed + gear
    c.fillStyle = '#fff'; c.font = '700 30px system-ui,sans-serif'; c.fillText(String(Math.round(s.kmh)), CX, CY + 22);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '600 9px system-ui,sans-serif'; c.fillText('KM/H', CX, CY + 40);
    rrect(c, CX - 17, CY + 49, 34, 22, 7); c.fillStyle = s.boosting ? 'rgba(255,170,60,.9)' : 'rgba(255,255,255,.14)'; c.fill();
    c.fillStyle = s.boosting ? '#2a1700' : '#fff'; c.font = '700 14px system-ui,sans-serif'; c.fillText(String(s.gear), CX, CY + 60.5);

    // ---- right column
    const X0 = 216, XC = 268;
    c.textAlign = 'left'; c.fillStyle = 'rgba(255,255,255,.55)'; c.font = '700 9.5px system-ui,sans-serif'; c.fillText(s.name.toUpperCase(), X0, 13);
    // tilt indicator (artificial horizon)
    const TY = 58, TR = 30;
    c.save(); c.beginPath(); c.arc(XC, TY, TR, 0, TAU); c.clip(); c.translate(XC, TY); c.rotate(-s.lean);
    const py = Math.max(-TR, Math.min(TR, s.pitch * 46));
    c.fillStyle = '#3d7fb5'; c.fillRect(-60, -80 + py, 120, 80); c.fillStyle = '#6b4f33'; c.fillRect(-60, py, 120, 80);
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-60, py); c.lineTo(60, py); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; for (const k of [-2, -1, 1, 2]) { const yy = py + k * 12, hw = k % 2 ? 7 : 11; c.beginPath(); c.moveTo(-hw, yy); c.lineTo(hw, yy); c.stroke(); }
    c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(XC, TY, TR, 0, TAU); c.stroke();
    c.strokeStyle = '#ffc15a'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(XC - 16, TY); c.lineTo(XC - 5, TY); c.lineTo(XC, TY + 4); c.lineTo(XC + 5, TY); c.lineTo(XC + 16, TY); c.stroke();
    c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '600 10px system-ui,sans-serif';
    const la = Math.round(Math.abs(s.lean) * 180 / Math.PI), pa = Math.round(s.pitch * 180 / Math.PI);
    c.fillText(s.tiltLabel + ' ' + la + '°' + (la > 1 ? (s.lean > 0 ? ' R' : ' L') : ''), XC, 100);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillText('PITCH ' + (pa > 0 ? '+' : '') + pa + '°', XC, 112);
    // tyre grip diagram: 0 = airborne, then green (grip) .. red (sliding)
    const GY = 142;
    c.fillStyle = 'rgba(255,255,255,.12)'; const bw = s.wheels.length > 2 ? 15 : 6; rrect(c, XC - bw / 2, GY - 21, bw, 42, 4); c.fill();
    for (const w of s.wheels) {
      const x = XC + w.z * 22, y = GY - w.x * 19, ww = s.wheels.length > 2 ? 9 : 6, hh = s.wheels.length > 2 ? 15 : 17;
      c.fillStyle = w.v < 0 ? 'rgba(255,255,255,.18)' : w.v < 0.25 ? '#6fe3a0' : w.v < 0.6 ? '#ffc15a' : '#ff5a4a';
      rrect(c, x - ww / 2, y - hh / 2, ww, hh, 2.5); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.45)'; c.font = '700 8.5px system-ui,sans-serif'; c.textAlign = 'left'; c.fillText('GRIP', X0, GY - 14);
    // boost
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillText('BOOST', X0, 174);
    rrect(c, X0 + 38, 169.5, 60, 6, 3); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
    if (s.boost > 0.01) { rrect(c, X0 + 38, 169.5, Math.max(6, 60 * s.boost), 6, 3); c.fillStyle = s.boosting ? '#ffb347' : '#8fd0ff'; c.fill(); }
  }
  return { draw };
}
