// Upgraded High-Budget Sakuga Anime Fight Engine (1920x1080, 30.0s, 30fps)
// 100% deterministic: zero Date.now(), zero Math.random(), zero timers.

(function () {
  const W = 1920;
  const H = 1080;

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutExpo(t) {
    t = clamp(t, 0, 1);
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  const BUILDINGS = Array.from({ length: 48 }, (_, i) => ({
    x: i * 44 - 60,
    w: 34 + hash(i * 3.1) * 48,
    h: 180 + hash(i * 7.7) * 380,
    winSeed: i * 19.3,
    hasSpire: hash(i * 11.1) > 0.68,
    beacon: hash(i * 17.3) > 0.78,
  }));

  const EMBERS = Array.from({ length: 95 }, (_, i) => ({
    x: hash(i * 4.7) * W,
    y: 420 + hash(i * 8.3) * 660,
    r: 2 + hash(i * 6.9) * 5,
    speed: 45 + hash(i * 14.1) * 105,
    sway: 24 + hash(i * 19.7) * 45,
    isGold: hash(i * 23.3) > 0.48,
  }));

  function getCamera(t) {
    let shake = 0;
    let tilt = 0;
    let zoom = 1.0;
    let cx = 0;
    let cy = 0;

    if (t < 1.8) {
      shake = t < 0.25 ? (0.25 - t) * 48 : 2;
      tilt = t < 1.05 ? -0.02 : -0.06;
      zoom = 1.04 + t * 0.04;
    } else if (t < 3.0) {
      const lt = t - 1.8;
      shake = lt > 0.8 && lt < 1.05 ? 20 : 1.5;
      tilt = 0.035;
      zoom = t >= 2.6 ? 1.14 : 1.03;
    } else if (t < 3.5) {
      shake = 16;
      zoom = 1.08;
    } else if (t < 4.2) {
      shake = 1.5;
      tilt = -0.015;
      zoom = 0.95;
    } else if (t < 11.0) {
      const clashImpulse =
        Math.exp(-Math.abs(t - 4.25) * 14) * 28 + Math.exp(-Math.abs(t - 5.05) * 14) * 36;
      const comboImpulses = [6.6, 7.1, 7.6, 8.2, 8.85, 9.5, 10.1].reduce(
        (acc, ht) => acc + Math.exp(-Math.abs(t - ht) * 18) * 20,
        0
      );
      shake = 3 + clashImpulse + comboImpulses;
      tilt = Math.sin(t * 2.4) * 0.05;
      zoom = 1.04 + Math.sin(t * 1.8) * 0.04;
      cx = Math.sin(t * 2.9) * 28;
    } else if (t < 15.5) {
      const detImpulses = [12.6, 13.2, 13.85, 14.5].reduce(
        (acc, dt) => acc + Math.exp(-Math.abs(t - dt) * 14) * 32,
        0
      );
      shake = 4 + detImpulses;
      tilt = -0.12 + Math.sin(t * 3.1) * 0.025;
      zoom = 1.07;
      cx = -Math.sin((t - 11.0) * 1.4) * 38;
    } else if (t < 17.2) {
      shake = Math.exp(-Math.abs(t - 15.5) * 22) * 18;
      tilt = 0.02;
      zoom = lerp(1.06, 1.18, clamp((t - 15.5) / 1.7, 0, 1));
    } else if (t < 21.0) {
      const revImp =
        Math.exp(-Math.abs(t - 17.2) * 10) * 30 + Math.exp(-Math.abs(t - 19.8) * 12) * 48;
      shake = 5 + revImp;
      tilt = t > 19.4 ? 0.065 : -0.03;
      zoom = t > 19.5 && t < 20.3 ? 1.2 : 1.05;
    } else if (t < 26.0) {
      shake = t >= 23.5 ? 26 + Math.sin(t * 42) * 7 : 8;
      tilt = Math.sin(t * 5.2) * 0.035;
      zoom = t >= 23.5 ? 1.1 + Math.sin(t * 24) * 0.025 : 1.03;
    } else if (t < 29.0) {
      shake = 0.8;
      zoom = lerp(1.04, 0.96, clamp((t - 26.0) / 3.0, 0, 1));
    }

    const sx = (hash(Math.floor(t * 30) * 1.7 + 0.1) - 0.5) * shake * 2;
    const sy = (hash(Math.floor(t * 30) * 2.9 + 0.3) - 0.5) * shake * 2;
    return { sx, sy, tilt, zoom, cx, cy };
  }

  function lightningIntensity(t) {
    const flashes = [1.9, 12.25, 24.1];
    let val = 0;
    for (const ft of flashes) {
      const d = t - ft;
      if (d >= 0 && d < 0.38) {
        val = Math.max(val, Math.exp(-d * 13) * (0.6 + 0.4 * Math.sin(d * 90)));
      }
    }
    return clamp(val, 0, 1);
  }

  function drawSkyAndCity(ctx, t, light) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    const b = light * 80;
    skyGrad.addColorStop(0, `rgb(${7 + b * 0.5}, ${10 + b * 0.6}, ${26 + b})`);
    skyGrad.addColorStop(0.52, `rgb(${20 + b * 0.7}, ${26 + b * 0.8}, ${60 + b})`);
    skyGrad.addColorStop(1, `rgb(${10 + b * 0.4}, ${13 + b * 0.4}, ${28 + b * 0.6})`);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-140, -140, W + 280, H + 280);

    // Storm clouds & parted sky glow during climax
    ctx.save();
    const clm = t >= 23.5 && t < 26.0 ? 0.55 : 0.28;
    ctx.globalAlpha = clm + light * 0.45;
    const cloudGrad = ctx.createRadialGradient(W * 0.5, 200, 30, W * 0.5, 200, 680);
    cloudGrad.addColorStop(0, light > 0.2 ? "#d8e6ff" : "#445894");
    cloudGrad.addColorStop(1, "rgba(12, 16, 36, 0)");
    ctx.fillStyle = cloudGrad;
    ctx.fillRect(0, 0, W, 740);
    ctx.restore();

    if (light > 0.22) {
      ctx.save();
      ctx.strokeStyle = `rgba(225, 240, 255, ${light})`;
      ctx.lineWidth = 4;
      ctx.shadowColor = "#7cb8ff";
      ctx.shadowBlur = 28;
      ctx.beginPath();
      let lx = 1280;
      let ly = 0;
      ctx.moveTo(lx, ly);
      for (let s = 1; s <= 10; s++) {
        lx += (hash(s * 7.3 + Math.floor(t * 2)) - 0.48) * 105;
        ly += 58;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Misty Midnight City Skyline
    const horizonY = 745;
    ctx.save();
    for (const bld of BUILDINGS) {
      const by = horizonY - bld.h;
      ctx.fillStyle = "#090d1d";
      ctx.fillRect(bld.x, by, bld.w, bld.h + 120);
      if (bld.hasSpire) {
        ctx.fillRect(bld.x + bld.w * 0.46, by - 55, 4, 55);
        if (bld.beacon) {
          const blink = Math.sin(t * 4 + bld.x) > 0.2 ? 0.9 : 0.2;
          ctx.fillStyle = `rgba(255, 50, 80, ${blink})`;
          ctx.beginPath();
          ctx.arc(bld.x + bld.w * 0.48, by - 56, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = "rgba(140, 185, 240, 0.24)";
      for (let wy = by + 16; wy < horizonY - 25; wy += 20) {
        for (let wx = bld.x + 7; wx < bld.x + bld.w - 10; wx += 13) {
          if (hash(bld.winSeed + wx * 0.3 + wy * 0.7) > 0.6) {
            ctx.fillRect(wx, wy, 5, 9);
          }
        }
      }
    }
    const mist = ctx.createLinearGradient(0, 510, 0, 830);
    mist.addColorStop(0, "rgba(18, 25, 52, 0)");
    mist.addColorStop(0.6, "rgba(26, 36, 70, 0.62)");
    mist.addColorStop(1, "rgba(11, 15, 32, 0.95)");
    ctx.fillStyle = mist;
    ctx.fillRect(-120, 510, W + 240, 340);
    ctx.restore();
  }

  function drawRuinedBridge(ctx, t, light) {
    const pillars = [
      { x: 170, y: 240, w: 72, h: 540, broken: t >= 12.6 },
      { x: 510, y: 300, w: 58, h: 490, broken: t >= 13.2 },
      { x: 1380, y: 270, w: 66, h: 510, broken: t >= 13.85 },
      { x: 1690, y: 220, w: 78, h: 560, broken: t >= 14.5 },
    ];

    for (const p of pillars) {
      ctx.save();
      ctx.fillStyle = "#151a2c";
      ctx.strokeStyle = light > 0.2 ? "#5e72a8" : "#283250";
      ctx.lineWidth = 2.5;
      if (!p.broken) {
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else {
        ctx.fillRect(p.x, p.y + 190, p.w, p.h - 190);
        // Exposed rebar
        ctx.strokeStyle = "#4b5563";
        ctx.beginPath();
        ctx.moveTo(p.x + 15, p.y + 190);
        ctx.lineTo(p.x + 10, p.y + 158);
        ctx.moveTo(p.x + p.w - 15, p.y + 190);
        ctx.lineTo(p.x + p.w - 8, p.y + 162);
        ctx.stroke();

        ctx.save();
        ctx.translate(p.x + p.w * 0.5, p.y + 110);
        ctx.rotate(0.32);
        ctx.fillStyle = "#151a2c";
        ctx.fillRect(-p.w * 0.5, -100, p.w, 160);
        ctx.restore();
      }
      ctx.restore();
    }

    // Flickering streetlights with volumetric cones
    const lamps = [330, 960, 1580];
    for (let i = 0; i < lamps.length; i++) {
      const lx = lamps[i];
      const flick = Math.sin(t * (21 + i * 7) + i * 2) > -0.6 ? 1 : 0.14;
      ctx.save();
      ctx.strokeStyle = "#1f273b";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(lx, 790);
      ctx.lineTo(lx, 445);
      ctx.lineTo(lx + (i === 2 ? -50 : 50), 445);
      ctx.stroke();

      const gx = lx + (i === 2 ? -50 : 50);
      const lg = ctx.createRadialGradient(gx, 455, 4, gx, 560, 220);
      lg.addColorStop(0, `rgba(190, 230, 255, ${0.6 * flick})`);
      lg.addColorStop(1, "rgba(90, 150, 255, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(gx, 560, 220, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Main bridge deck
    const deckY = 780;
    const deckGrad = ctx.createLinearGradient(0, deckY, 0, H);
    deckGrad.addColorStop(0, "#242c42");
    deckGrad.addColorStop(0.28, "#141826");
    deckGrad.addColorStop(1, "#07090f");
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(-120, deckY + 20);
    ctx.lineTo(420, deckY);
    ctx.lineTo(880, deckY + 10);
    ctx.lineTo(1340, deckY - 6);
    ctx.lineTo(W + 120, deckY + 16);
    ctx.lineTo(W + 120, H + 120);
    ctx.lineTo(-120, H + 120);
    ctx.closePath();
    ctx.fill();

    // Guardrail fragments
    ctx.strokeStyle = "#2d374e";
    ctx.lineWidth = 4;
    for (let rx = 80; rx < W; rx += 260) {
      if (rx > 720 && rx < 1200) continue; // shattered center
      ctx.beginPath();
      ctx.moveTo(rx, deckY + 4);
      ctx.lineTo(rx, deckY - 42);
      ctx.lineTo(rx + 120, deckY - 40);
      ctx.stroke();
    }

    ctx.strokeStyle = light > 0.2 ? "#94bcff" : "#405078";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-120, deckY + 20);
    ctx.lineTo(420, deckY);
    ctx.lineTo(880, deckY + 10);
    ctx.lineTo(1340, deckY - 6);
    ctx.lineTo(W + 120, deckY + 16);
    ctx.stroke();

    if (t >= 23.5) {
      const ca = clamp((t - 23.5) / 0.8, 0, 1) * (t >= 26.0 ? 0.55 : 0.95);
      const cg = ctx.createRadialGradient(W * 0.5, deckY + 25, 20, W * 0.5, deckY + 25, 560);
      cg.addColorStop(0, `rgba(255, 215, 130, ${ca * 0.5})`);
      cg.addColorStop(0.5, `rgba(255, 46, 99, ${ca * 0.3})`);
      cg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(0, deckY - 120, W, 420);
    }
  }

  // High-detail cel-shaded KAIRO
  function drawKairo(ctx, x, y, scale, pose, t, haloBoost = 1.0, alpha = 1.0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Glowing cyan-gold geometric halo behind left shoulder
    ctx.save();
    ctx.translate(-44, -142);
    ctx.rotate(t * 2.1);
    const rr = 38 * haloBoost;
    ctx.strokeStyle = "#ffd166";
    ctx.shadowColor = "#00f5d4";
    ctx.shadowBlur = 22 * haloBoost;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.moveTo(Math.cos(a) * (rr - 10), Math.sin(a) * (rr - 10));
      ctx.lineTo(Math.cos(a) * (rr + 11), Math.sin(a) * (rr + 11));
    }
    ctx.stroke();
    ctx.restore();

    const lean = pose === "lunge" ? 0.32 : pose === "dodge" ? -0.34 : pose === "crouch" ? 0.18 : 0.05;
    ctx.rotate(lean);

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#06080f";
    ctx.lineWidth = 4;

    // Muscular tapered legs + boots
    ctx.fillStyle = "#161d2e";
    // Back leg
    ctx.beginPath();
    ctx.moveTo(-16, -42);
    ctx.quadraticCurveTo(-36, 0, -44, 38);
    ctx.lineTo(-64, 96);
    ctx.lineTo(-36, 98);
    ctx.lineTo(-16, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front leg
    ctx.beginPath();
    ctx.moveTo(10, -42);
    ctx.quadraticCurveTo(32, -2, 42, 34);
    ctx.lineTo(50, 98);
    ctx.lineTo(20, 98);
    ctx.lineTo(8, 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tactical jacket coattail
    const flap = Math.sin(t * 15) * 16;
    ctx.fillStyle = "#c8d6eb";
    ctx.beginPath();
    ctx.moveTo(-28, -45);
    ctx.quadraticCurveTo(-54, -10, -78 - flap, 24);
    ctx.lineTo(-32 - flap * 0.5, 28);
    ctx.lineTo(-8, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek slate-white tactical jacket torso
    const jGrad = ctx.createLinearGradient(-40, -140, 40, -40);
    jGrad.addColorStop(0, "#f4f8ff");
    jGrad.addColorStop(0.55, "#b7c8e6");
    jGrad.addColorStop(1, "#5c7096");
    ctx.fillStyle = jGrad;
    ctx.beginPath();
    ctx.moveTo(-34, -134);
    ctx.lineTo(36, -134);
    ctx.lineTo(24, -42);
    ctx.lineTo(-26, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Open collar & dark inner shirt
    ctx.fillStyle = "#111622";
    ctx.beginPath();
    ctx.moveTo(-15, -134);
    ctx.lineTo(15, -134);
    ctx.lineTo(0, -88);
    ctx.closePath();
    ctx.fill();

    // Cyan energy seam accent
    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-24, -120);
    ctx.lineTo(-18, -50);
    ctx.stroke();

    // Sharp anime head & jawline
    ctx.strokeStyle = "#06080f";
    ctx.lineWidth = 3.5;
    ctx.fillStyle = "#f2d2be";
    ctx.beginPath();
    ctx.moveTo(-14, -166);
    ctx.lineTo(22, -166);
    ctx.lineTo(24, -146);
    ctx.lineTo(8, -135);
    ctx.lineTo(-12, -144);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp amber eye
    ctx.fillStyle = "#ffb703";
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(8, -157);
    ctx.lineTo(22, -160);
    ctx.lineTo(18, -152);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Layered windswept silver-blue hair
    ctx.fillStyle = "#a3c1ed";
    ctx.beginPath();
    ctx.moveTo(-16, -154);
    ctx.lineTo(-42, -172);
    ctx.lineTo(-18, -178);
    ctx.lineTo(-26, -200);
    ctx.lineTo(4, -184);
    ctx.lineTo(26, -198);
    ctx.lineTo(22, -172);
    ctx.lineTo(38, -168);
    ctx.lineTo(10, -162);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Leading arm / palm thrust + kinetic sphere
    const armX = pose === "lunge" || pose === "palm" ? 76 : 36;
    const armY = pose === "palm" ? -122 : -96;
    ctx.strokeStyle = "#dce6f7";
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(20, -120);
    ctx.lineTo(armX, armY);
    ctx.stroke();

    ctx.fillStyle = "#111622";
    ctx.beginPath();
    ctx.arc(armX, armY, 10, 0, Math.PI * 2);
    ctx.fill();

    if (pose === "palm" || pose === "lunge") {
      const orb = ctx.createRadialGradient(armX + 14, armY, 2, armX + 14, armY, 52);
      orb.addColorStop(0, "#ffffff");
      orb.addColorStop(0.32, "#ffd166");
      orb.addColorStop(0.68, "rgba(0, 245, 212, 0.78)");
      orb.addColorStop(1, "rgba(0, 245, 212, 0)");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(armX + 14, armY, 52, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // High-detail cel-shaded VEXIS
  function drawVexis(ctx, x, y, scale, pose, t, facingLeft = true, alpha = 1.0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(facingLeft ? -scale : scale, scale);

    const lean = pose === "lunge" ? 0.36 : pose === "spin" ? 0.16 : 0.08;
    ctx.rotate(lean);

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#040307";
    ctx.lineWidth = 4;

    // Tattered charcoal-obsidian cloak with crimson lining
    const wave = Math.sin(t * 17) * 20;
    ctx.fillStyle = "#0f0b16";
    ctx.beginPath();
    ctx.moveTo(-24, -150);
    ctx.lineTo(-104 - wave, 52);
    ctx.lineTo(-64 - wave * 0.6, 24);
    ctx.lineTo(-36 - wave * 0.4, 64);
    ctx.lineTo(12, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#b90e32";
    ctx.beginPath();
    ctx.moveTo(-18, -138);
    ctx.lineTo(-68 - wave * 0.7, 36);
    ctx.lineTo(-10, -36);
    ctx.closePath();
    ctx.fill();

    // Legs
    ctx.fillStyle = "#15101f";
    ctx.beginPath();
    ctx.moveTo(-12, -45);
    ctx.lineTo(-42, 36);
    ctx.lineTo(-54, 98);
    ctx.lineTo(-24, 98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(12, -45);
    ctx.lineTo(46, 32);
    ctx.lineTo(56, 98);
    ctx.lineTo(26, 98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Torso
    ctx.fillStyle = "#1d152a";
    ctx.beginPath();
    ctx.moveTo(-26, -150);
    ctx.lineTo(30, -150);
    ctx.lineTo(22, -42);
    ctx.lineTo(-22, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head + cracked metallic half-mask + glowing violet eye
    ctx.fillStyle = "#261e36";
    ctx.beginPath();
    ctx.moveTo(-14, -188);
    ctx.lineTo(22, -188);
    ctx.lineTo(26, -162);
    ctx.lineTo(8, -150);
    ctx.lineTo(-14, -160);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#4b5266";
    ctx.beginPath();
    ctx.moveTo(-8, -168);
    ctx.lineTo(28, -168);
    ctx.lineTo(22, -148);
    ctx.lineTo(-4, -150);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e879f9";
    ctx.shadowColor = "#c026d3";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(10, -176);
    ctx.lineTo(26, -179);
    ctx.lineTo(19, -170);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Twin curved crystalline blades dripping liquid shadow
    const bladeAngles = pose === "scythe" ? [-0.35, -0.32] : [-0.45, 0.65];
    for (let b = 0; b < 2; b++) {
      ctx.save();
      ctx.translate(b === 0 ? 40 : -14, b === 0 ? -118 : -106);
      ctx.rotate(bladeAngles[b] + (pose === "spin" ? t * 20 : 0));
      const len = pose === "scythe" ? 215 : 138;
      const bGrad = ctx.createLinearGradient(0, 0, len, 0);
      bGrad.addColorStop(0, "#1d0718");
      bGrad.addColorStop(0.5, "#ff1e4d");
      bGrad.addColorStop(1, "#f0abfc");
      ctx.fillStyle = bGrad;
      ctx.shadowColor = "#ff1e4d";
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(len * 0.6, -28, len, 0);
      ctx.quadraticCurveTo(len * 0.55, 9, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawEyeCloseup(ctx, x, y, w, h, isVexis, openProg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = isVexis ? "#08040e" : "#071022";
    ctx.fillRect(x, y, w, h);

    // Subtle facial shadow lines & brow
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const eyeH = 92 * easeOutExpo(openProg);

    ctx.strokeStyle = isVexis ? "#3a163d" : "#1e3a5f";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 240, cy - eyeH - 25);
    ctx.lineTo(cx + 220, cy - eyeH * 0.45);
    ctx.stroke();

    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 210);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.25, isVexis ? "#e879f9" : "#ffd166");
    g.addColorStop(0.6, isVexis ? "rgba(255, 30, 77, 0.5)" : "rgba(0, 245, 212, 0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = isVexis ? "#d946ef" : "#ffb703";
    ctx.beginPath();
    ctx.moveTo(cx - 195, cy);
    ctx.quadraticCurveTo(cx, cy - eyeH, cx + 195, cy);
    ctx.quadraticCurveTo(cx, cy + eyeH * 0.78, cx - 195, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#08030b";
    ctx.beginPath();
    ctx.ellipse(cx, cy, isVexis ? 20 : 30, Math.max(4, eyeH * 0.54), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 24, cy - eyeH * 0.22, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSpeedLines(ctx, cx, cy, count, color, alpha, t) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.floor(t * 24) * 0.17;
      const r0 = 170 + hash(i * 3.7 + Math.floor(t * 24)) * 220;
      const r1 = 1200;
      ctx.lineWidth = 1.5 + hash(i * 5.9) * 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEchoRifts(ctx, t) {
    const rifts = [
      { spawn: 11.2, det: 12.6, x1: 350, y1: 310, x2: 780, y2: 650 },
      { spawn: 11.55, det: 13.2, x1: 720, y1: 230, x2: 1140, y2: 600 },
      { spawn: 11.9, det: 13.85, x1: 1080, y1: 300, x2: 1470, y2: 670 },
      { spawn: 12.25, det: 14.5, x1: 600, y1: 480, x2: 1300, y2: 420 },
    ];
    for (const r of rifts) {
      if (t >= r.spawn && t < r.det + 0.55) {
        ctx.save();
        if (t < r.det) {
          const pulse = 0.75 + 0.25 * Math.sin(t * 48);
          ctx.strokeStyle = "#ff2e63";
          ctx.shadowColor = "#d946ef";
          ctx.shadowBlur = 26;
          ctx.lineWidth = 8 * pulse;
          ctx.beginPath();
          ctx.moveTo(r.x1, r.y1);
          ctx.quadraticCurveTo((r.x1 + r.x2) * 0.5 + 32, (r.y1 + r.y2) * 0.5 - 48, r.x2, r.y2);
          ctx.stroke();
        } else {
          const dt = (t - r.det) / 0.55;
          const mx = (r.x1 + r.x2) * 0.5;
          const my = (r.y1 + r.y2) * 0.5;
          const rad = 45 + easeOutExpo(dt) * 360;
          const g = ctx.createRadialGradient(mx, my, 5, mx, my, rad);
          g.addColorStop(0, `rgba(255, 255, 255, ${1 - dt})`);
          g.addColorStop(0.35, `rgba(255, 30, 77, ${0.88 * (1 - dt)})`);
          g.addColorStop(0.75, `rgba(192, 38, 211, ${0.52 * (1 - dt)})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(mx, my, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  window.renderAnimeFrame = function (t) {
    const bgCanvas = document.getElementById("bg-canvas");
    const charCanvas = document.getElementById("char-canvas");
    const fxCanvas = document.getElementById("fx-canvas");
    if (!bgCanvas || !charCanvas || !fxCanvas) return;

    const bgCtx = bgCanvas.getContext("2d");
    const cCtx = charCanvas.getContext("2d");
    const fxCtx = fxCanvas.getContext("2d");

    bgCtx.clearRect(0, 0, W, H);
    cCtx.clearRect(0, 0, W, H);
    fxCtx.clearRect(0, 0, W, H);

    if (t >= 29.0) {
      bgCtx.fillStyle = "#000000";
      bgCtx.fillRect(0, 0, W, H);
      return;
    }

    const cam = getCamera(t);
    const light = lightningIntensity(t);

    const applyCam = (ctx) => {
      ctx.save();
      ctx.translate(W * 0.5 + cam.sx + cam.cx, H * 0.5 + cam.sy + cam.cy);
      ctx.rotate(cam.tilt);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-W * 0.5, -H * 0.5);
    };

    applyCam(bgCtx);
    drawSkyAndCity(bgCtx, t, light);
    drawRuinedBridge(bgCtx, t, light);
    bgCtx.restore();

    applyCam(cCtx);

    if (t < 1.8) {
      if (t < 1.05) {
        drawEyeCloseup(cCtx, 0, 0, W, H, true, clamp(t / 0.32, 0, 1));
      } else {
        drawVexis(cCtx, 1200, 690, 1.9, "lunge", t, true);
        drawSpeedLines(cCtx, 1080, 560, 52, "#ff2e4c", 0.58, t);
      }
    } else if (t < 3.0) {
      const p = clamp((t - 1.8) / 1.2, 0, 1);
      drawKairo(cCtx, 620, 695, t >= 2.6 ? 1.7 : 1.38, "idle", t, t >= 2.6 ? 1.95 : 1.1);
      cCtx.fillStyle = "#64748b";
      for (let i = 0; i < 42; i++) {
        const px = 200 + hash(i * 4.1) * 880;
        const py = 780 - (t >= 2.6 ? (t - 2.6) * 680 : p * 120) * (0.5 + hash(i * 7.3));
        cCtx.beginPath();
        cCtx.arc(px, py, 4 + hash(i * 2.9) * 9, 0, Math.PI * 2);
        cCtx.fill();
      }
    } else if (t < 3.5) {
      drawEyeCloseup(cCtx, 0, 0, W * 0.5 - 6, H, false, 1.0);
      drawEyeCloseup(cCtx, W * 0.5 + 6, 0, W * 0.5 - 6, H, true, 1.0);
      cCtx.fillStyle = "#ffffff";
      cCtx.fillRect(W * 0.5 - 5, 0, 10, H);
    } else if (t < 4.2) {
      drawKairo(cCtx, 380, 690, 1.08, "crouch", t, 1.0);
      drawVexis(cCtx, 1540, 690, 1.08, "crouch", t, true);
    } else if (t < 11.0) {
      if (t < 6.5) {
        const p = smooth(clamp((t - 4.2) / 0.85, 0, 1));
        const kx = lerp(420, 790, p);
        const vx = lerp(1500, 990, p);
        // Crimson smear trail behind VEXIS
        drawVexis(cCtx, vx + 90, 685, 1.35, "lunge", t, true, 0.25);
        drawKairo(cCtx, kx, 685, 1.38, t > 4.9 ? "palm" : "lunge", t, t > 4.9 ? 1.55 : 1.1);
        drawVexis(cCtx, vx, 685, 1.38, "lunge", t, true);
        if (t > 5.0 && t < 5.75) {
          const wp = (t - 5.0) / 0.75;
          cCtx.save();
          cCtx.strokeStyle = "#ffd166";
          cCtx.lineWidth = 15 * (1 - wp);
          cCtx.beginPath();
          cCtx.arc(890, 560, 40 + easeOutExpo(wp) * 560, 0, Math.PI * 2);
          cCtx.stroke();
          cCtx.strokeStyle = "#00f5d4";
          cCtx.lineWidth = 7 * (1 - wp);
          cCtx.beginPath();
          cCtx.arc(890, 560, 20 + easeOutExpo(wp) * 420, 0, Math.PI * 2);
          cCtx.stroke();
          cCtx.restore();
        }
      } else {
        const phase = (t - 6.5) / 4.5;
        const kx = 760 + Math.sin(phase * Math.PI * 3) * 250;
        const ky = 680 - Math.abs(Math.sin(phase * Math.PI * 4)) * 170;
        const vx = 1120 - Math.sin(phase * Math.PI * 3) * 230;
        // Afterimage smears
        drawKairo(cCtx, kx - 55, ky + 15, 1.32, "lunge", t, 1.2, 0.24);
        drawVexis(cCtx, vx + 55, 685, 1.32, "spin", t, vx > kx, 0.24);
        drawKairo(cCtx, kx, ky, 1.34, "lunge", t, 1.35);
        drawVexis(cCtx, vx, 685, 1.34, "spin", t, vx > kx);
      }
    } else if (t < 15.5) {
      drawVexis(cCtx, 1520, 410, 1.28, "lunge", t, true);
      const runP = clamp((t - 11.0) / 4.5, 0, 1);
      const kx = lerp(260, 1120, runP);
      const ky = 685 - Math.abs(Math.sin(runP * Math.PI * 4)) * 115;
      drawKairo(cCtx, kx - 45, ky + 10, 1.3, "dodge", t, 1.15, 0.25);
      drawKairo(cCtx, kx, ky, 1.34, "dodge", t, 1.2);
      drawEchoRifts(cCtx, t);
    } else if (t < 17.2) {
      drawKairo(cCtx, 880, 675, 1.78, "palm", t, 1.65);
    } else if (t < 21.0) {
      if (t < 19.5) {
        const bp = clamp((t - 17.2) / 2.3, 0, 1);
        drawKairo(cCtx, 460, 685, 1.34, "palm", t, 2.25);
        drawVexis(cCtx, 1460, 685, 1.34, "spin", t, true);
        for (let r = 0; r < 3; r++) {
          cCtx.save();
          cCtx.strokeStyle = r % 2 === 0 ? "#ffd166" : "#00f5d4";
          cCtx.lineWidth = 5.5;
          cCtx.beginPath();
          cCtx.arc(460, 540, 95 + r * 68 + bp * 48, 0, Math.PI * 2);
          cCtx.stroke();
          cCtx.restore();
        }
        for (let b = 0; b < 8; b++) {
          const bx = lerp(480, 1520, clamp(bp * 1.4 - b * 0.08, 0, 1));
          const by = 450 + Math.sin(b * 2.1) * 145;
          cCtx.fillStyle = "#475569";
          cCtx.strokeStyle = "#ffd166";
          cCtx.lineWidth = 2.5;
          cCtx.beginPath();
          cCtx.arc(bx, by, 26 + (b % 3) * 10, 0, Math.PI * 2);
          cCtx.fill();
          cCtx.stroke();
        }
      } else {
        const tp = clamp((t - 19.5) / 0.3, 0, 1);
        drawVexis(cCtx, 1340, 685, 1.38, "crouch", t, true);
        drawKairo(cCtx, lerp(460, 1140, easeOutExpo(tp)), 685, 1.38, "palm", t, 1.85);
        if (tp < 1.0) {
          cCtx.strokeStyle = "#00f5d4";
          cCtx.lineWidth = 12;
          cCtx.beginPath();
          cCtx.moveTo(460, 560);
          cCtx.lineTo(1140, 560);
          cCtx.stroke();
        }
      }
    } else if (t < 26.0) {
      if (t < 23.5) {
        const p = smooth(clamp((t - 21.0) / 2.5, 0, 1));
        drawKairo(cCtx, lerp(280, 820, p), 680, 1.38, "lunge", t, 2.05);
        drawVexis(cCtx, lerp(1640, 1100, p), 680, 1.38, "scythe", t, true);
      } else {
        drawKairo(cCtx, 740, 680, 1.44, "palm", t, 2.25);
        drawVexis(cCtx, 1180, 680, 1.44, "scythe", t, true);
        const cg = cCtx.createRadialGradient(W * 0.5, 560, 20, W * 0.5, 560, 580);
        cg.addColorStop(0, "#ffffff");
        cg.addColorStop(0.24, "rgba(255, 209, 102, 0.94)");
        cg.addColorStop(0.54, "rgba(255, 30, 77, 0.76)");
        cg.addColorStop(1, "rgba(0, 0, 0, 0)");
        cCtx.fillStyle = cg;
        cCtx.beginPath();
        cCtx.arc(W * 0.5, 560, 580, 0, Math.PI * 2);
        cCtx.fill();
      }
    } else {
      drawKairo(cCtx, 520, 690, 1.18, "crouch", t, 0.7 + 0.2 * Math.sin(t * 14));
      drawVexis(cCtx, 1400, 690, 1.18, "crouch", t, true);
    }

    cCtx.restore();

    applyCam(fxCtx);

    if ((t >= 4.2 && t < 11.0) || (t >= 17.2 && t < 25.9)) {
      drawSpeedLines(fxCtx, W * 0.5, H * 0.5, 38, t > 21.0 ? "#ffffff" : "#93c5fd", 0.26, t);
    }

    if (t >= 26.0) {
      const dt = t - 26.0;
      for (const e of EMBERS) {
        const ey = ((e.y - dt * e.speed) % H + H) % H;
        const ex = e.x + Math.sin(dt * 2.5 + e.x) * e.sway;
        fxCtx.fillStyle = e.isGold ? "rgba(255, 209, 102, 0.88)" : "rgba(255, 46, 76, 0.88)";
        fxCtx.beginPath();
        fxCtx.arc(ex, ey, e.r, 0, Math.PI * 2);
        fxCtx.fill();
      }
    }

    fxCtx.restore();

    // 2-frame pure B&W inverted manga impact frame at 19.80 - 19.87s
    if (t >= 19.80 && t < 19.87) {
      fxCtx.fillStyle = "#000000";
      fxCtx.fillRect(0, 0, W, H);
      drawSpeedLines(fxCtx, W * 0.5 + 180, 560, 84, "#ffffff", 1.0, t);
      fxCtx.fillStyle = "#ffffff";
      fxCtx.beginPath();
      fxCtx.arc(W * 0.5 + 180, 560, 150, 0, Math.PI * 2);
      fxCtx.fill();
    }

    if ((t >= 3.46 && t < 3.51) || (t >= 5.04 && t < 5.08) || (t >= 26.00 && t < 26.35)) {
      const a = t >= 26.0 ? clamp(1 - (t - 26.0) / 0.35, 0, 1) : 0.94;
      fxCtx.fillStyle = `rgba(255, 255, 255, ${a})`;
      fxCtx.fillRect(0, 0, W, H);
    }
  };
})();
