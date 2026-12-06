// The renderer: everything the player sees, drawn on one 2D canvas.
// The brief's legibility bar drives the layout — big type, high contrast, and
// the four things a screenshot must show at a glance (ship, planets, a resource
// figure, the discovery log) are on screen in every play frame.

import { FUEL_MAX, HULL_MAX, SUN, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { SCREEN_CODEX, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, nearestScannable } from './world.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function camera(state) {
    if (state.screen === SCREEN_TITLE) {
      // Frame the title with a planet close-up on the open left: Ember sits
      // left of the (right-shifted) panel and the ship below it, so the first
      // frame itself proves this is a space exploration game.
      return { x: 320, y: 100 };
    }
    const ship = state.ship;
    return {
      x: Math.min(WORLD_W - VIEW_W, Math.max(0, ship.x - VIEW_W / 2)),
      y: Math.min(WORLD_H - VIEW_H, Math.max(0, ship.y - VIEW_H / 2)),
    };
  }

  function drawBackground(state, cam) {
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const n of state.nebulas) {
      const sx = n.x - cam.x;
      const sy = n.y - cam.y;
      if (sx < -n.r || sx > VIEW_W + n.r || sy < -n.r || sy > VIEW_H + n.r) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dust motes: the faintest layer, drawn under the stars.
    for (const d of state.dust) {
      const sx = d.x - cam.x;
      const sy = d.y - cam.y;
      if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
      const tw = 0.7 + 0.3 * Math.sin(state.time * 0.9 + d.tw);
      ctx.globalAlpha = d.a * tw;
      ctx.fillStyle = '#9fb6dd';
      ctx.beginPath();
      ctx.arc(sx, sy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of state.stars) {
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.6 + s.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.color;
      // Bright stars get a soft halo so they read as stars, not dust.
      if (s.r >= 2.0) {
        ctx.globalAlpha = tw * 0.25;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = tw;
      }
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(state, cam) {
    const sx = SUN.x - cam.x;
    const sy = SUN.y - cam.y;
    if (sx < -220 || sx > VIEW_W + 220 || sy < -220 || sy > VIEW_H + 220) return;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, SUN.r + 130);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(0.45, 'rgba(255,160,60,0.18)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, SUN.r + 130, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(sx - 18, sy - 18, 8, sx, sy, SUN.r);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.6, '#ffc93d');
    body.addColorStop(1, '#ff8a2a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, SUN.r, 0, Math.PI * 2);
    ctx.fill();
    if (sy - SUN.r - 26 > 110) label(sx, sy + SUN.r + 26, 'SOLARA', '#ffd76a', 20);
  }

  function label(x, y, text, color, size, weight = 800) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2,4,12,0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // Planet art alone (glow + body + surface marks), drawable at any scale:
  // the map draws it at 1x, the codex detail panel at ~1.7x.
  function drawPlanetArt(sx, sy, p, scale = 1) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    ctx.translate(-sx, -sy);
    const glow = ctx.createRadialGradient(sx, sy, p.r * 0.7, sx, sy, p.r + 46);
    glow.addColorStop(0, p.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, p.r + 46, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.35, p.r * 0.1, sx, sy, p.r);
    body.addColorStop(0, p.color);
    body.addColorStop(1, p.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks so each world reads as a place, not a ball.
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    if (p.id === 'ember') {
      ctx.beginPath(); ctx.ellipse(sx - 14, sy + 8, 30, 10, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 20, sy - 18, 22, 8, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.ellipse(sx + 4, sy + 22, 16, 5, 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.id === 'tidewater') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx - 10, sy - 6, 34, 0.3, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx + 16, sy + 18, 26, 3.6, 5.6); ctx.stroke();
    } else if (p.id === 'verdant') {
      ctx.fillStyle = 'rgba(10,60,20,0.5)';
      ctx.beginPath(); ctx.ellipse(sx - 8, sy - 4, 40, 16, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 18, sy + 20, 26, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (p.id === 'frostfall') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(sx - 12, sy - 14, 34, 12, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 18, sy + 16, 24, 9, 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (p.id === 'halloway') {
      ctx.strokeStyle = 'rgba(230,210,255,0.75)';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(sx, sy, p.r + 26, 16, -0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(20,8,40,0.5)';
      ctx.beginPath(); ctx.arc(sx + 22, sy - 12, 12, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawPlanet(state, cam, p) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -p.r - 140 || sx > VIEW_W + p.r + 140 || sy < -p.r - 140 || sy > VIEW_H + p.r + 140) return;
    drawPlanetArt(sx, sy, p);

    const inRange = nearestScannable(state) === p;
    const selected = state.selectedId === p.id;
    if (inRange || selected || state.scan?.planetId === p.id) {
      ctx.strokeStyle = inRange ? '#7dffb0' : 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(sx, sy, p.r + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (state.scan?.planetId === p.id) {
      const prog = state.scan.progress;
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r + 40, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      label(sx, sy - p.r - 62, `SCANNING… ${Math.round(prog * 100)}%`, '#7dffb0', 20);
    }
    label(sx, sy - p.r - 26, p.name, '#ffffff', 24);
    if (state.scan?.planetId !== p.id) {
      ctx.font = `600 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(p.kind, sx, sy + p.r + 24);
    }
    if (p.charted) {
      ctx.font = `800 18px ${FONT}`;
      ctx.fillStyle = '#7dffb0';
      ctx.fillText('✓ CHARTED', sx, sy + p.r + 46);
    }
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    // Soft engine glow so the ship reads at a glance, even on a busy frame.
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 52);
    glow.addColorStop(0, 'rgba(55,200,255,0.30)');
    glow.addColorStop(1, 'rgba(55,200,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Drawn 1.5x: the old sprite was small and dark next to the planets.
    ctx.scale(1.5, 1.5);
    if (ship.thrusting) {
      const flick = 18 + Math.sin(state.time * 40) * 6;
      ctx.fillStyle = '#ff9a2f';
      ctx.beginPath();
      ctx.moveTo(-12, 7);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, -7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.lineTo(-12 - flick * 0.55, 0);
      ctx.lineTo(-12, -4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8f0ff';
    ctx.strokeStyle = '#0b1020';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#37c8ff';
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Nav line to the selected planet or the clicked marker.
    const target = state.selectedId
      ? state.planets.find((p) => p.id === state.selectedId)
      : null;
    const dest = target ? { x: target.x, y: target.y } : state.nav;
    if (dest && state.screen === SCREEN_PLAY) {
      const dx = dest.x - cam.x;
      const dy = dest.y - cam.y;
      ctx.strokeStyle = 'rgba(125,255,176,0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPickupsAndRocks(state, cam) {
    for (const a of state.asteroids) {
      const sx = a.x - cam.x;
      const sy = a.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a.rot);
      ctx.fillStyle = '#8a7f72';
      ctx.strokeStyle = '#4a4238';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const rr = a.r * (0.85 + ((i * 37) % 10) / 40);
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const o of state.ores) {
      if (o.taken) continue;
      const sx = o.x - cam.x;
      const sy = o.y - cam.y + Math.sin(state.time * 2 + o.phase) * 3;
      if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd34d';
      ctx.strokeStyle = '#a86f00';
      ctx.lineWidth = 2;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
    }
    for (const f of state.fuelPods) {
      if (f.taken) continue;
      const sx = f.x - cam.x;
      const sy = f.y - cam.y + Math.sin(state.time * 2 + f.phase) * 3;
      if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
      ctx.fillStyle = '#ff8a3d';
      ctx.strokeStyle = '#7a2f00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `800 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', sx, sy + 0.5);
    }
    for (const p of state.particles) {
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // --- HUD: the resource figures, big and always on screen ---
  function bar(x, y, w, h, frac, fill, labelText, valueText) {
    ctx.fillStyle = 'rgba(2,6,16,0.72)';
    ctx.fillRect(x - 8, y - 8, w + 16, h + 36);
    ctx.textBaseline = 'middle';
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(labelText, x, y + 2);
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(valueText, x + w, y + 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y + 16, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y + 16, Math.max(0, w * frac), h);
  }

  function drawHud(state) {
    ctx.fillStyle = 'rgba(2,6,16,0.78)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    ctx.fillStyle = '#2a3a5f';
    ctx.fillRect(0, 64, VIEW_W, 2);

    // Fuel bar with a number.
    bar(24, 14, 220, 12, state.fuel / FUEL_MAX,
      state.fuel < 25 ? '#ff5a4d' : '#ff8a3d', 'FUEL', `${Math.ceil(state.fuel)} / 100`);
    // Hull bar.
    bar(300, 14, 150, 12, state.hull / HULL_MAX,
      state.hull < 30 ? '#ff5a4d' : '#37c8ff', 'HULL', `${Math.ceil(state.hull)} / 100`);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(`◆ ORE ${state.ore}`, 500, 32);
    ctx.fillStyle = '#7dffb0';
    ctx.fillText(`⬢ DATA ${state.data}`, 660, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`SYSTEMS ${state.charted}/5`, 830, 32);
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`⏱ ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, 1010, 32);
    ctx.fillStyle = '#7dffb0';
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('BEST DATA ' + Math.max(state.bestData, state.data), VIEW_W - 24, 32);
    ctx.textAlign = 'left';

    // Objective strip under the HUD. While a scan runs it turns green and
    // says so outright — a scan frame must not read as "another flight shot".
    const target = nearestScannable(state);
    const scanning = state.scan ? state.planets.find((p) => p.id === state.scan.planetId) : null;
    const objective = scanning
      ? `◉ SCAN MODE — scanning ${scanning.name} · ${Math.round(state.scan.progress * 100)}% · hold position in the ring`
      : state.charted >= 5
        ? 'All systems charted — mission complete!'
        : target
          ? `IN RANGE: press E to scan ${target.name}  ·  ${state.charted}/5 charted`
          : `Fly to a named world — WASD thrust · click a planet to target it · E scans · ${state.charted}/5 charted`;
    ctx.fillStyle = scanning ? 'rgba(16,90,48,0.92)' : 'rgba(2,6,16,0.72)';
    ctx.fillRect(0, 66, VIEW_W, 34);
    ctx.font = `800 19px ${FONT}`;
    ctx.fillStyle = scanning ? '#a9ffcb' : target ? '#7dffb0' : '#e8f0ff';
    ctx.textAlign = 'center';
    ctx.fillText(objective, VIEW_W / 2, 84);
    ctx.textAlign = 'left';

    if (state.flash && state.time < state.flash.until) {
      label(VIEW_W / 2, 150, state.flash.text, '#7dffb0', 34);
    }
  }

  // --- Discovery log: the right-hand panel, always visible in play ---
  function drawLog(state) {
    const x = VIEW_W - 316;
    const y = 112;
    const w = 292;
    const h = 300;
    ctx.fillStyle = 'rgba(2,6,16,0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2a3a5f';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#7dffb0';
    ctx.font = `800 19px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('▤ DISCOVERY LOG', x + 14, y + 24);
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`${state.charted} of 5 systems charted`, x + 14, y + 48);
    ctx.strokeStyle = '#2a3a5f';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 62);
    ctx.lineTo(x + w - 14, y + 62);
    ctx.stroke();
    ctx.font = `600 15px ${FONT}`;
    let ly = y + 82;
    for (const entry of state.log.slice(0, 5)) {
      const color = entry.kind === 'find' ? '#7dffb0' : entry.kind === 'good' ? '#ffd34d' : entry.kind === 'bad' ? '#ff8a7a' : '#cfe3ff';
      const mark = entry.kind === 'find' ? '✦ ' : entry.kind === 'good' ? '◆ ' : entry.kind === 'bad' ? '⚠ ' : '· ';
      ctx.fillStyle = color;
      wrapText(mark + entry.text, x + 14, ly, w - 28, 19);
      ly += 44;
    }
  }

  function wrapText(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '';
    let ly = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, ly);
        line = word;
        ly += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, ly);
  }

  function drawMinimap(state) {
    const x = 24;
    const y = VIEW_H - 168;
    const w = 210;
    const h = 144;
    ctx.fillStyle = 'rgba(2,6,16,0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2a3a5f';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAR MAP', x + 10, y + 16);
    const sx = (wx) => x + 10 + (wx / WORLD_W) * (w - 20);
    const sy = (wy) => y + 26 + (wy / WORLD_H) * (h - 36);
    ctx.fillStyle = '#ffce54';
    ctx.beginPath();
    ctx.arc(sx(SUN.x), sy(SUN.y), 6, 0, Math.PI * 2);
    ctx.fill();
    for (const p of state.planets) {
      ctx.fillStyle = p.charted ? '#7dffb0' : p.color;
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), p.charted ? 6 : 5, 0, Math.PI * 2);
      ctx.fill();
      // Labels are offset per world so none collide on the small map.
      ctx.font = `700 11px ${FONT}`;
      ctx.fillStyle = '#dfeaff';
      if (p.id === 'verdant') ctx.fillText(p.name, sx(p.x) + 8, sy(p.y) - 11);
      else if (p.id === 'frostfall') ctx.fillText(p.name, sx(p.x) + 8, sy(p.y) + 12);
      else if (p.id === 'halloway') {
        ctx.textAlign = 'right';
        ctx.fillText(p.name, sx(p.x) - 8, sy(p.y));
        ctx.textAlign = 'left';
      } else ctx.fillText(p.name, sx(p.x) + 8, sy(p.y));
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#37c8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx(state.ship.x), sy(state.ship.y), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Scan result readout: the payoff box, bottom-right while a scan runs —
  // what was found, not just a percentage.
  function drawScanReadout(state) {
    const p = state.planets.find((q) => q.id === state.scan.planetId);
    if (!p) return;
    const x = VIEW_W - 316;
    const y = 540;
    const w = 292;
    const h = 140;
    ctx.fillStyle = 'rgba(6,24,14,0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dffb0';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`SCAN RESULT — ${p.name}`, x + 14, y + 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 16px ${FONT}`;
    wrapText(p.survey, x + 14, y + 52, w - 28, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 14, y + 92, w - 28, 10);
    ctx.fillStyle = '#7dffb0';
    ctx.fillRect(x + 14, y + 92, (w - 28) * state.scan.progress, 10);
    ctx.fillStyle = '#a9ffcb';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`${Math.round(state.scan.progress * 100)}% — +40 data on completion`, x + 14, y + 122);
  }

  // --- The ship's codex: a full dedicated discoveries screen ---
  function drawCodex(state) {
    ctx.fillStyle = 'rgba(2,4,12,0.85)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const px = 40, py = 36, pw = 1200, ph = 648;
    ctx.fillStyle = 'rgba(6,12,28,0.96)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dffb0';
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText('✦ SHIP’S CODEX — DISCOVERIES', 64, 88);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('L / ESC — RETURN TO FLIGHT', 1216, 88);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe3ff';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`${state.charted} of 5 systems charted  ·  ${state.data} data  ·  ${state.ore} ore  ·  fuel ${Math.ceil(state.fuel)}`, 64, 124);
    ctx.strokeStyle = '#2a3a5f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 144);
    ctx.lineTo(1216, 144);
    ctx.stroke();

    // Left: the discovered-entries list, one row per world.
    const detail = state.planets.find((p) => p.id === state.selectedId && p.charted)
      || state.planets.find((p) => p.charted)
      || state.planets[0];
    const listX = 64, listW = 480;
    let rowY = 160;
    for (const p of state.planets) {
      const selected = p === detail;
      ctx.fillStyle = selected ? 'rgba(125,255,176,0.10)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(listX, rowY, listW, 96);
      ctx.strokeStyle = selected ? '#7dffb0' : '#2a3a5f';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(listX, rowY, listW, 96);
      // Planet icon.
      ctx.fillStyle = p.charted ? p.color : '#1a2438';
      ctx.beginPath();
      ctx.arc(listX + 40, rowY + 48, 26, 0, Math.PI * 2);
      ctx.fill();
      if (!p.charted) {
        ctx.strokeStyle = '#5a6a8a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#8a97ad';
        ctx.font = `800 24px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('?', listX + 40, rowY + 49);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = p.charted ? '#ffffff' : '#8a97ad';
      ctx.font = `800 22px ${FONT}`;
      ctx.fillText(p.name, listX + 76, rowY + 26);
      ctx.fillStyle = '#9fb6dd';
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(p.charted ? `${p.kind}  ·  ✓ CHARTED` : `${p.kind}  ·  NOT YET CHARTED`, listX + 76, rowY + 48);
      ctx.fillStyle = p.charted ? '#cfe3ff' : '#8a97ad';
      ctx.font = `600 15px ${FONT}`;
      wrapText(p.charted ? p.find : 'Fly within scan range and press E to reveal it.', listX + 76, rowY + 69, listW - 90, 17);
      rowY += 104;
    }

    // Right: the detail panel for the selected world — big planet art first.
    const cx = 896;
    if (detail.charted) {
      drawPlanetArt(cx, 300, detail, 1.7);
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(cx, 300, detail.r * 1.7 + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = '#1a2438';
      ctx.beginPath();
      ctx.arc(cx, 300, 119, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a6a8a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#8a97ad';
      ctx.font = `800 72px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('?', cx, 302);
      ctx.textAlign = 'left';
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(detail.name, cx, 462);
    ctx.fillStyle = '#9fb6dd';
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText(detail.kind, cx, 496);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = `600 19px ${FONT}`;
    wrapText(detail.blurb, cx, 528, 560, 24);
    if (detail.charted) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText('DISCOVERY', cx, 566);
      ctx.fillStyle = '#cfe3ff';
      ctx.font = `600 17px ${FONT}`;
      wrapText(detail.find, cx, 592, 560, 22);
      ctx.fillStyle = '#ffd34d';
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(`SURVEY — ${detail.survey}`, cx, 640);
    } else {
      ctx.fillStyle = '#8a97ad';
      ctx.font = `600 18px ${FONT}`;
      ctx.fillText('No survey yet — this world is still a question mark.', cx, 580);
    }
    ctx.textAlign = 'left';
  }

  function drawControlsHint() {
    ctx.font = `600 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(230,240,255,0.85)';
    ctx.fillText('WASD / arrows — thrust   ·   E — scan   ·   L — codex   ·   click a planet — target it   ·   P — pause   ·   R — restart', VIEW_W / 2, VIEW_H - 18);
  }

  function overlay(title, lines, accent, prompt, xShift = 0, dim = 0.66, w = 760) {
    ctx.fillStyle = `rgba(2,4,12,${dim})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const h = 430;
    const x = (VIEW_W - w) / 2 + xShift;
    const y = (VIEW_H - h) / 2;
    ctx.fillStyle = 'rgba(6,12,28,0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    const cx = x + w / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText(title, cx, y + 78);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = `600 21px ${FONT}`;
    let ly = y + 158;
    for (const line of lines) {
      ctx.fillText(line, cx, ly);
      ly += 36;
    }
    ctx.fillStyle = '#ffd34d';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(prompt, cx, y + h - 52);
    ctx.textAlign = 'left';
  }

  function draw(state) {
    const cam = camera(state);
    drawBackground(state, cam);
    drawSun(state, cam);
    for (const p of state.planets) drawPlanet(state, cam, p);
    drawPickupsAndRocks(state, cam);
    drawShip(state, cam);

    if (state.screen === SCREEN_TITLE) {
      // Narrower, right-shifted panel (660 px, +170) so Ember and the ship
      // stay visible on the left; lighter dim so the planet reads through.
      overlay('STARLIGHT DRIFT',
        [
          'Chart all five worlds of the Solara system.',
          'WASD thrust · E scans · click a planet to target it.',
          'Fuel is life: grab orange pods, dodge the rocks,',
          'and log every discovery in the codex (L).',
          'EMBER · TIDEWATER · VERDANT · FROSTFALL · HALLOWAY',
        ],
        '#7dffb0', 'Press Enter or click to launch', 170, 0.38, 660);
      return;
    }

    if (state.screen === SCREEN_CODEX) {
      drawCodex(state);
      return;
    }

    drawHud(state);
    drawLog(state);
    if (state.scan) drawScanReadout(state);
    drawMinimap(state);
    drawControlsHint();

    if (state.screen === SCREEN_PAUSED) {
      overlay('PAUSED',
        ['The drift waits for no one — except now.', 'Your chart, fuel and log are exactly where you left them.'],
        '#9fb6dd', 'Press P or Enter to keep flying');
    } else if (state.screen === SCREEN_WIN) {
      overlay('ALL 5 SYSTEMS CHARTED',
        [
          `Mission complete in ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')} — ${state.data} data, ${state.ore} ore.`,
          'Ember, Tidewater, Verdant, Frostfall, Halloway:',
          'five worlds, five discoveries, one small ship.',
          `Best data on this machine: ${Math.max(state.bestData, state.data)}.`,
        ],
        '#7dffb0', 'Press R to fly it again');
    } else if (state.screen === SCREEN_OVER) {
      const reason = state.fuel <= 0
        ? 'The tanks ran dry between the stars.'
        : 'The hull gave out under the rocks.';
      overlay('MISSION LOST',
        [
          reason,
          `You charted ${state.charted} of 5 systems and gathered ${state.data} data.`,
          'The log keeps what you found. The ship can be rebuilt.',
        ],
        '#ff5a4d', 'Press R to launch again');
    }
  }

  return { draw };
}
