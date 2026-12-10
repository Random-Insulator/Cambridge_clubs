// ═══════════════════════════════════════════════════════════════════════════
//  CCWS EXPLORE — BRIGHT SCROLLYTELLING, SCULPTED X -> Y MORPH,
//  SPINNING 8AM WHEEL + POST-SPIN AI INVITE, & SPLIT PARABOLIC MENU
// ═══════════════════════════════════════════════════════════════════════════

(function initExploreScrolly() {
  if (typeof window === 'undefined') return;

  const REDUCED_MOTION = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PHOTO_OVERRIDE = {
    theatre: 'images/theatre_act1.jpg',
    drama: 'images/theatre_act1.jpg',
    eco: 'images/eco_act1.jpg',
    technocrates: 'images/science_act1.jpg',
    science: 'images/science_act1.jpg'
  };

  function getClubPhoto(c) {
    const slug = slugFromClub(c);
    return PHOTO_OVERRIDE[slug] || c.img || 'images/favicon.jpg';
  }

  const CLUB_TLDR = {
    teded: {
      hook: 'Student-led talks on ideas worth spreading.',
      vibe: 'Turn a curiosity into a real stage talk.',
      bullets: [
        'Brainstorm big topics from science to pop culture',
        'Write, rehearse, and sharpen stage presence',
        'Speak live to an auditorium audience'
      ],
      bestFor: 'Anyone who likes debating ideas, storytelling, or beating stage fright.'
    },
    robotics: {
      hook: 'Build autonomous bots, sensors, and real hardware.',
      vibe: 'From loose wires to working autonomous machines.',
      bullets: [
        'Wire Arduino boards, ultrasonic sensors, and servos',
        'Code smart rovers and obstacle-avoiding robots',
        'Build live prototypes for tech exhibitions'
      ],
      bestFor: 'Builders, tinkerers, coders, and curious problem-solvers.'
    },
    cookery: {
      hook: 'Fireless gourmet cooking, global flavors, and plating.',
      vibe: 'Hands-on culinary craft without a stovetop.',
      bullets: [
        'Master global cold plates, mocktails, and desserts',
        'Learn plating aesthetics and flavor pairing',
        'Run pop-up tasting counters on campus'
      ],
      bestFor: 'Food lovers who enjoy experimenting with flavors and presentation.'
    },
    theatre: {
      hook: 'Live stage acting, scriptwriting, and dramatic direction.',
      vibe: 'Command the spotlight and bring stories to life.',
      bullets: [
        'Practice voice projection, improv, and movement',
        'Direct, light, and stage original short plays',
        'Perform live showcases on the auditorium stage'
      ],
      bestFor: 'Expressive performers, directors, and creative storytellers.'
    },
    eco: {
      hook: 'Campus sustainability, upcycling, and green drives.',
      vibe: 'Practical action for a cleaner, greener school.',
      bullets: [
        'Design zero-waste and paper upcycling projects',
        'Build vertical gardens and rainwater prototypes',
        'Lead campus-wide sustainability challenges'
      ],
      bestFor: 'Students who want visible real-world impact instead of just talking.'
    },
    technocrates: {
      hook: 'Hands-on physics experiments, optics, and discovery.',
      vibe: 'Test theories physically beyond textbook pages.',
      bullets: [
        'Run real lab experiments with lenses and circuits',
        'Observe specimens and test chemical reactions safely',
        'Present live working science models'
      ],
      bestFor: 'Curious minds who keep asking why things work the way they do.'
    },
    science: {
      hook: 'Hands-on physics experiments, optics, and discovery.',
      vibe: 'Test theories physically beyond textbook pages.',
      bullets: [
        'Run real lab experiments with lenses and circuits',
        'Observe specimens and test chemical reactions safely',
        'Present live working science models'
      ],
      bestFor: 'Curious minds who keep asking why things work the way they do.'
    },
    literary: {
      hook: 'Book salons, creative writing, and lively critique.',
      vibe: 'Deep reads, sharp essays, and original voices.',
      bullets: [
        'Dissect short fiction, poetry, and modern classics',
        'Workshop original stories, zines, and essays',
        'Host fast-paced literary circles and slams'
      ],
      bestFor: 'Readers, writers, and deep thinkers who love sharp dialogue.'
    }
  };

  function slugFromClub(c) {
    const id = String(c.clubId || '').toLowerCase().trim();
    if (id) return id;
    return String(c.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function stripHtml(s) {
    return String(s || '').replace(/<[^>]*>/g, '');
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  }

  // ─── 1. SCULPTED OBJECT X -> PARABOLIC RIBBONS -> OBJECT Y RENDERER ──────
  const heroTrack = document.getElementById('exHeroTrack');
  const stageCanvas = document.getElementById('exStageCanvas');
  const act1El = document.getElementById('exAct1');
  const act2El = document.getElementById('exAct2');
  const act3El = document.getElementById('exAct3');
  const act4El = document.getElementById('exAct4');
  const kineticChips = Array.from(document.querySelectorAll('#exKineticWords span'));
  const scrollCue = document.getElementById('exScrollCue');
  const topBar = document.getElementById('exTopBar');
  const deckSection = document.getElementById('exDeckSection');
  const deckHeader = document.getElementById('exDeckHeader');
  const aiOutroEl = document.getElementById('exAiOutro');
  const actDots = Array.from(document.querySelectorAll('.ex-act-dot'));

  let pointer = { tx: 0, ty: 0, x: 0, y: 0 };
  let rafId = 0;
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    pointer.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    if (typeof scheduleTick === 'function') scheduleTick();
  }, { passive: true });

  actDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.dataset.act || '0', 10);
      if (idx === 4 && deckSection) {
        deckSection.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (!heroTrack) return;
      const maxScroll = Math.max(1, heroTrack.offsetHeight - window.innerHeight);
      const fracs = [0, 0.30, 0.56, 0.84];
      window.scrollTo({ top: heroTrack.offsetTop + maxScroll * (fracs[idx] || 0), behavior: 'smooth' });
    });
  });

  const ctx = stageCanvas ? stageCanvas.getContext('2d') : null;
  let canvasW = 0;
  let canvasH = 0;
  let dpr = 1;

  function resizeCanvas() {
    if (!stageCanvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = stageCanvas.clientWidth || window.innerWidth;
    canvasH = stageCanvas.clientHeight || window.innerHeight;
    stageCanvas.width = Math.round(canvasW * dpr);
    stageCanvas.height = Math.round(canvasH * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });

  // Draw bold sculpted 3D Geometric Orrery (Object X), filled Parabolic Ribbons (Mid), & Geometric Compass Beacon (Object Y)
  function renderSculptedMorph(timeSec, p) {
    if (!ctx || !canvasW || !canvasH) return;
    ctx.clearRect(0, 0, canvasW, canvasH);

    const cx = canvasW * 0.5 + pointer.x * 26;
    const cy = canvasH * 0.5 + pointer.y * 18;
    const minDim = Math.min(canvasW, canvasH);

    // Phase curves across Hero Track:
    // p ∈ [0.00, 0.22]: Object X full sculpted presence
    // p ∈ [0.22, 0.48]: Object X explodes/unfolds into filled sweeping Parabolic Ribbons behind CCWS Clubs
    // p ∈ [0.48, 0.72]: Parabolic Ribbons coalesce into Object Y (Rotating Compass Petal Portal)
    // p ∈ [0.72, 1.00]: Object Y parts into horizontal wave carpet leading seamlessly into Clubs Deck
    const xOut = smoothstep(0.14, 0.40, p);
    const ribbonPeak = smoothstep(0.16, 0.40, p) * (1 - smoothstep(0.46, 0.68, p) * 0.45);
    const yIn = smoothstep(0.44, 0.68, p);
    const yFadeToCarpet = smoothstep(0.76, 1.00, p);

    // ── OBJECT X: Sculpted 3D Faceted Brass/Crimson Astrolabe & Orbiting Satellites ──
    const xVis = 1 - xOut;
    if (xVis > 0.02) {
      const r = minDim * (0.29 + xOut * 0.22);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = xVis;

      // 1) Solid tinted faceted polygon plates rotating smoothly in 3D space
      const facets = 6;
      for (let f = 0; f < facets; f++) {
        const ang = (f / facets) * Math.PI * 2 + timeSec * 0.45 + pointer.x * 0.25;
        const tiltScale = 0.55 + 0.35 * Math.sin(timeSec * 0.6 + f * 1.1);
        const fx = Math.cos(ang) * r * 0.36;
        const fy = Math.sin(ang) * r * 0.26 * tiltScale;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(ang + timeSec * 0.3);
        ctx.beginPath();
        const pw = r * 0.52;
        const ph = r * 0.22;
        ctx.moveTo(0, -ph);
        ctx.lineTo(pw, 0);
        ctx.lineTo(0, ph);
        ctx.lineTo(-pw, 0);
        ctx.closePath();

        if (f % 3 === 0) {
          ctx.fillStyle = 'rgba(139, 29, 44, 0.16)';
          ctx.strokeStyle = 'rgba(139, 29, 44, 0.58)';
        } else if (f % 3 === 1) {
          ctx.fillStyle = 'rgba(184, 140, 40, 0.18)';
          ctx.strokeStyle = 'rgba(184, 140, 40, 0.65)';
        } else {
          ctx.fillStyle = 'rgba(15, 28, 41, 0.10)';
          ctx.strokeStyle = 'rgba(15, 28, 41, 0.38)';
        }
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 2) Thick architectural gyroscope rings
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.rotate(ring * 0.65 + timeSec * (0.22 - ring * 0.14) + pointer.y * 0.18);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1.02 + ring * 0.12), r * (0.38 + ring * 0.14), 0, 0, Math.PI * 2);
        ctx.strokeStyle = ring === 1 ? 'rgba(139, 29, 44, 0.72)' : 'rgba(15, 28, 41, 0.42)';
        ctx.lineWidth = ring === 1 ? 2.6 : 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // 3) Bold orbiting satellite spheres around Object X
      for (let s = 0; s < 5; s++) {
        const satAng = timeSec * (0.65 + s * 0.12) + s * 1.25;
        const rx = r * (0.88 + (s % 2) * 0.25);
        const ry = r * (0.42 + (s % 3) * 0.12);
        const sx = Math.cos(satAng) * rx;
        const sy = Math.sin(satAng) * ry;
        ctx.fillStyle = s % 2 === 0 ? '#8b1d2c' : '#b88c28';
        ctx.beginPath();
        ctx.arc(sx, sy, 6 + (s % 2) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 4) Soft center breathing disc so "Cambridge Court World School presents" reads effortlessly
      ctx.fillStyle = 'rgba(248, 247, 243, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.min(r * 0.92, 230), Math.min(r * 0.34, 72), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // ── CONTINUOUS LAYERED PARABOLIC RIBBON SEA (Rises smoothly at scroll start -> straight into Clubs) ──
    const carpetReveal = smoothstep(0.10, 0.32, p);
    if (carpetReveal > 0.01) {
      const waveAmp = Math.max(ribbonPeak, 0.45);
      const waveCols = [
        { fill: `rgba(15, 28, 41, ${(0.06 * carpetReveal).toFixed(3)})`, stroke: `rgba(15, 28, 41, ${(0.22 * carpetReveal).toFixed(3)})`, amp: 84, base: 0.66, speed: 0.6 },
        { fill: `rgba(139, 29, 44, ${(0.09 * carpetReveal).toFixed(3)})`, stroke: `rgba(139, 29, 44, ${(0.38 * carpetReveal).toFixed(3)})`, amp: 108, base: 0.74, speed: 0.85 },
        { fill: `rgba(184, 140, 40, ${(0.12 * carpetReveal).toFixed(3)})`, stroke: `rgba(184, 140, 40, ${(0.44 * carpetReveal).toFixed(3)})`, amp: 68, base: 0.82, speed: 1.05 }
      ];

      waveCols.forEach((w, idx) => {
        const steps = 40;
        const baseY = canvasH * lerp(0.88, w.base, waveAmp) + pointer.y * (12 + idx * 6);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * canvasW;
          const parabola = 1 - Math.pow((u - 0.5) * 2, 2);
          const y =
            baseY -
            Math.sin(u * Math.PI * 2.4 + timeSec * w.speed + idx * 1.4) * w.amp * waveAmp -
            parabola * (48 * (idx + 1) * waveAmp);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = w.stroke;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.lineTo(canvasW, canvasH + 20);
        ctx.lineTo(0, canvasH + 20);
        ctx.closePath();
        ctx.fillStyle = w.fill;
        ctx.fill();
      });
    }

    // ── OBJECT Y: Bold Sculpted 8-Blade Compass Aperture & Kinetic Portal (Act 3) ──
    const yVis = yIn * (1 - yFadeToCarpet * 0.65);
    if (yVis > 0.02) {
      const radiusY = minDim * (0.28 + (1 - yIn) * 0.14 + yFadeToCarpet * 0.12);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = yVis;

      // Concentric crisp compass halo rings
      ctx.strokeStyle = 'rgba(15, 28, 41, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, radiusY * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 8 sculpted geometric prism petals rotating into crisp alignment
      const blades = 8;
      for (let b = 0; b < blades; b++) {
        const angle = (b / blades) * Math.PI * 2 - timeSec * 0.28 + pointer.x * 0.2;
        ctx.save();
        ctx.rotate(angle);
        const stretch = radiusY * (0.94 + Math.sin(timeSec * 1.6 + b) * 0.08);
        ctx.beginPath();
        ctx.moveTo(radiusY * 0.26, 0);
        ctx.quadraticCurveTo(radiusY * 0.65, -radiusY * 0.22, stretch, 0);
        ctx.quadraticCurveTo(radiusY * 0.65, radiusY * 0.22, radiusY * 0.26, 0);
        ctx.closePath();

        if (b % 2 === 0) {
          ctx.fillStyle = 'rgba(139, 29, 44, 0.14)';
          ctx.strokeStyle = 'rgba(139, 29, 44, 0.68)';
        } else {
          ctx.fillStyle = 'rgba(184, 140, 40, 0.16)';
          ctx.strokeStyle = 'rgba(184, 140, 40, 0.72)';
        }
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Outer crimson/gold floating jewel nodes
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2 + timeSec * 0.45;
        const jx = Math.cos(a) * radiusY * 1.18;
        const jy = Math.sin(a) * radiusY * 1.18;
        ctx.fillStyle = j % 2 === 0 ? '#8b1d2c' : '#0f1c29';
        ctx.beginPath();
        ctx.arc(jx, jy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f8f7f3';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  // Update HTML Acts 1 -> 2 -> 3 -> 4 synced with heroP
  function updateHeroDom(p) {
    if (REDUCED_MOTION()) return;

    // Act 1 ("Cambridge Court World School presents")
    const op1 = 1 - smoothstep(0.10, 0.22, p);
    const y1 = -smoothstep(0.08, 0.22, p) * 48;
    if (act1El) {
      act1El.style.opacity = String(op1.toFixed(3));
      act1El.style.transform = `translate3d(0, ${y1.toFixed(1)}px, 0)`;
    }

    // Act 2 ("CCWS Clubs")
    const in2 = smoothstep(0.18, 0.30, p);
    const out2 = 1 - smoothstep(0.38, 0.48, p);
    const op2 = in2 * out2;
    const y2 = lerp(42, 0, in2) - smoothstep(0.38, 0.48, p) * 44;
    if (act2El) {
      act2El.style.opacity = String(op2.toFixed(3));
      act2El.style.transform = `translate3d(0, ${y2.toFixed(1)}px, 0) scale(${lerp(0.92, 1, in2).toFixed(3)})`;
    }

    // Act 3 ("Where Passion Meets Purpose")
    const in3 = smoothstep(0.44, 0.56, p);
    const out3 = 1 - smoothstep(0.66, 0.76, p);
    const op3 = in3 * out3;
    const y3 = lerp(42, 0, in3) - smoothstep(0.66, 0.76, p) * 44;
    if (act3El) {
      act3El.style.opacity = String(op3.toFixed(3));
      act3El.style.transform = `translate3d(0, ${y3.toFixed(1)}px, 0)`;
    }

    // Act 4 ("Seven Societies. Built by Students." + scrolling highlighted discipline chips)
    const in4 = smoothstep(0.70, 0.80, p);
    const out4 = 1 - smoothstep(0.90, 1.00, p);
    const op4 = in4 * out4;
    const y4 = lerp(42, 0, in4) - smoothstep(0.90, 1.00, p) * 48;
    if (act4El) {
      act4El.style.opacity = String(op4.toFixed(3));
      act4El.style.transform = `translate3d(0, ${y4.toFixed(1)}px, 0) scale(${lerp(1, 0.96, 1 - out4).toFixed(3)})`;
    }
    if (kineticChips.length) {
      const chipProg = clamp01((p - 0.76) / 0.22);
      const litIdx = Math.min(kineticChips.length - 1, Math.floor(chipProg * kineticChips.length));
      kineticChips.forEach((chip, i) => {
        chip.classList.toggle('is-lit', p > 0.75 && i === litIdx);
      });
    }

    if (scrollCue) {
      scrollCue.style.opacity = p < 0.12 ? '1' : '0';
    }

    const activeDot = p < 0.22 ? 0 : p < 0.46 ? 1 : p < 0.72 ? 2 : 3;
    actDots.forEach((d, idx) => d.classList.toggle('is-active', idx === activeDot));
  }

  // ─── 2. CONTINUOUS SPINNING CLUB CARD WHEEL + 3-SCROLL AI INVITE ────────
  const listEl = document.getElementById('clubsList');
  let deckCards = [];
  let deckClubsData = [];
  let dialogOpenIndex = 0;
  let clubScrollCount = 0;
  let lastClubScrollAt = 0;
  let spinGestureBoost = 0;

  function isViewingClubsDeck() {
    if (!deckSection) return false;
    const r = deckSection.getBoundingClientRect();
    return r.top < window.innerHeight * 0.55 && r.bottom > window.innerHeight * 0.35;
  }

  function recordClubScrollGesture(deltaY) {
    if (!isViewingClubsDeck()) return;
    const now = performance.now();
    if (now - lastClubScrollAt > 220) {
      clubScrollCount += 1;
      lastClubScrollAt = now;
    }
    if (typeof deltaY === 'number' && deltaY !== 0) {
      spinGestureBoost += Math.sign(deltaY) * 0.14;
    }
  }

  window.addEventListener('wheel', (e) => recordClubScrollGesture(e.deltaY), { passive: true });
  window.addEventListener('touchmove', () => recordClubScrollGesture(1), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) recordClubScrollGesture(1);
  });

  function computeSpinningWheel(deckP, cards) {
    if (!cards.length || !listEl || REDUCED_MOTION()) return;

    const total = cards.length;
    const vw = window.innerWidth;
    const isPhone = vw <= 640;
    const radius = isPhone ? 290 : Math.min(Math.max(vw * 0.46, 360), 680);

    // Continuous spinning angular offset across scroll depth + gentle gesture boost:
    const spinP = clamp01(deckP / 0.84);
    const totalArcRadians = Math.PI * 1.45;
    const spinOffset = lerp(Math.PI * 0.45, -totalArcRadians * 0.95, spinP) - Math.max(-0.6, Math.min(0.6, spinGestureBoost * 0.2));

    const canShowAi = clubScrollCount >= 3 && deckP >= 0.72;
    const outroFade = canShowAi ? smoothstep(0.74, 0.90, deckP) : 0;

    cards.forEach((card, i) => {
      // Wrap angle smoothly around [-PI, PI] so cards NEVER flip upside down
      const baseTheta = (i / total) * (Math.PI * 1.42) - Math.PI * 0.12;
      const rawTheta = baseTheta + spinOffset;
      const theta = Math.atan2(Math.sin(rawTheta), Math.cos(rawTheta));

      const x = Math.sin(theta) * radius;
      const yArc = (1 - Math.cos(theta)) * radius * (isPhone ? 0.30 : 0.48);
      const rotDeg = Math.max(-24, Math.min(24, (theta * 180) / Math.PI * 0.36));

      // Front hemisphere only (cos(theta) > 0) so back-side cards stay hidden cleanly
      const frontVis = clamp01((Math.cos(theta) - 0.15) * 1.45);
      const distCenter = Math.abs(Math.sin(theta));
      const scale = lerp(1.05, 0.82, clamp01(distCenter * 1.1)) * (1 - outroFade * 0.08);
      const opacity = frontVis * (1 - outroFade * 0.82);

      card.style.transform = `translate3d(${x.toFixed(1)}px, ${yArc.toFixed(1)}px, 0) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = String(opacity.toFixed(3));
      card.style.zIndex = String(Math.round(100 - distCenter * 80));
      card.style.pointerEvents = opacity > 0.25 && outroFade < 0.7 ? 'auto' : 'none';
    });

    if (deckHeader) {
      deckHeader.style.opacity = String(Math.max(0, 1 - outroFade * 1.15).toFixed(3));
      deckHeader.style.transform = `translate3d(0, ${(-outroFade * 24).toFixed(1)}px, 0)`;
    }

    if (aiOutroEl) {
      aiOutroEl.classList.toggle('is-visible', canShowAi);
    }
  }

  // Wire "Keep browsing clubs ↑" button on AI Outro
  const respinBtn = document.getElementById('exRespinBtn');
  if (respinBtn && deckSection) {
    respinBtn.addEventListener('click', () => {
      clubScrollCount = 0;
      const range = Math.max(1, deckSection.offsetHeight - window.innerHeight);
      window.scrollTo({ top: deckSection.offsetTop + range * 0.35, behavior: 'smooth' });
    });
  }

  // Lazy Reader's TL;DR Split-Screen Dialog (Zero grades / Zero timings / Zero mentor clutter)
  let dlgBackdrop = document.getElementById('exClubBackdrop');
  function ensureClubDialog() {
    if (dlgBackdrop) return dlgBackdrop;
    dlgBackdrop = document.createElement('div');
    dlgBackdrop.id = 'exClubBackdrop';
    dlgBackdrop.className = 'ex-dialog-backdrop';
    dlgBackdrop.setAttribute('role', 'dialog');
    dlgBackdrop.setAttribute('aria-modal', 'true');
    dlgBackdrop.innerHTML = `
      <div class="ex-dialog" id="exClubDialog">
        <div class="ex-dialog-left" id="exDlgLeft">
          <div>
            <h3 class="ex-dlg-title" id="exDlgTitle">Club</h3>
            <p class="ex-dlg-vibe" id="exDlgVibe"></p>
            <div class="ex-dlg-tldr-label">What You Actually Do</div>
            <ul class="ex-dlg-bullets" id="exDlgBullets"></ul>
          </div>
          <button type="button" class="ex-dlg-next" id="exDlgNextBtn">Next Club &rarr;</button>
        </div>
        <div class="ex-dialog-right">
          <button type="button" class="ex-dlg-close" id="exDlgCloseBtn" aria-label="Close summary">&times;</button>
          <div>
            <div class="ex-dlg-photo-frame"><img id="exDlgImg" src="images/favicon.jpg" alt=""></div>
            <div class="ex-dlg-bestfor" id="exDlgBestFor"></div>
          </div>
          <div class="ex-dlg-actions">
            <a id="exDlgLearnLink" href="#" class="ex-dlg-btn-secondary">Open Full Club Page &rarr;</a>
            <button type="button" id="exDlgJoinBtn" class="ex-dlg-btn-primary">Apply to Join</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(dlgBackdrop);

    dlgBackdrop.addEventListener('click', (e) => {
      if (e.target === dlgBackdrop) closeClubDialog();
    });
    dlgBackdrop.querySelector('#exDlgCloseBtn').addEventListener('click', closeClubDialog);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dlgBackdrop.classList.contains('is-open')) closeClubDialog();
    });
    return dlgBackdrop;
  }

  function openClubDialog(index) {
    if (!deckClubsData.length) return;
    dialogOpenIndex = ((index % deckClubsData.length) + deckClubsData.length) % deckClubsData.length;
    const c = deckClubsData[dialogOpenIndex];
    const nextC = deckClubsData[(dialogOpenIndex + 1) % deckClubsData.length];
    const d = ensureClubDialog();
    const slug = slugFromClub(c);
    const tldr = CLUB_TLDR[slug] || {
      hook: c.desc || 'Student-led co-curricular society.',
      vibe: c.desc || 'Hands-on student sessions and creative work.',
      bullets: [
        'Weekly hands-on practice and collaborative builds',
        'Student-led project sprints and showcase prep',
        'Open campus competitions and exhibitions'
      ],
      bestFor: 'Anyone eager to build real skills and meet driven peers.'
    };

    d.querySelector('#exDlgLeft').style.setProperty('--dlg-cc', c.color || '#1b2a3a');
    d.querySelector('#exDlgTitle').textContent = `${stripHtml(c.formattedName || c.name).replace(/\.$/, '')} Club`;
    d.querySelector('#exDlgVibe').textContent = tldr.vibe;
    d.querySelector('#exDlgBullets').innerHTML = tldr.bullets.map((b) => `<li>${b}</li>`).join('');

    const imgEl = d.querySelector('#exDlgImg');
    imgEl.src = getClubPhoto(c);
    imgEl.alt = `${c.name} photograph`;

    d.querySelector('#exDlgBestFor').innerHTML = `<strong>Best for:</strong> ${tldr.bestFor}`;
    d.querySelector('#exDlgLearnLink').href = c.link || `club.html?club=${encodeURIComponent(slug)}`;

    const nextBtn = d.querySelector('#exDlgNextBtn');
    nextBtn.textContent = `Next Club: ${nextC.name} →`;
    nextBtn.onclick = () => openClubDialog(dialogOpenIndex + 1);

    const joinBtn = d.querySelector('#exDlgJoinBtn');
    joinBtn.onclick = () => {
      closeClubDialog();
      if (typeof window.ccwsOpenJoinModal === 'function') {
        window.ccwsOpenJoinModal(c.clubId || slug, c.name, c.joinLink || '');
      } else {
        window.location.href = c.link || `club.html?club=${encodeURIComponent(slug)}`;
      }
    };

    d.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeClubDialog() {
    if (!dlgBackdrop) return;
    dlgBackdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  // Expose showcase deck builder hook used cleanly by main.js
  window.ccwsRenderShowcaseDeck = function ccwsRenderShowcaseDeck(_filtered, allClubs) {
    if (!listEl) return;
    deckClubsData = Array.isArray(allClubs) && allClubs.length ? allClubs : [];
    listEl.innerHTML = '';

    deckCards = deckClubsData.map((c, idx) => {
      const slug = slugFromClub(c);
      const tldr = CLUB_TLDR[slug];
      const hook = tldr ? tldr.hook : (c.desc || '');
      const col = c.color || '#1b2a3a';

      const card = document.createElement('div');
      card.className = 'deck-card';
      card.dataset.paraBound = '1';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.style.setProperty('--cc', col);

      card.innerHTML = `
        <div class="deck-card-head">
          <span class="deck-card-num">${String(idx + 1).padStart(2, '0')}</span>
        </div>
        <div class="deck-card-photo">
          <img src="${getClubPhoto(c)}" alt="${c.name}" loading="lazy" onerror="this.src='images/favicon.jpg'">
        </div>
        <div class="deck-card-title">${c.formattedName || c.name}</div>
        <div class="deck-card-hook">${hook}</div>
        <div class="deck-card-cta">Quick Summary &rarr;</div>
      `;

      card.addEventListener('click', () => openClubDialog(idx));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openClubDialog(idx);
        }
      });
      listEl.appendChild(card);
      return card;
    });

    if (deckClubsData.length) {
      renderSplitMenu(deckClubsData);
    }

    computeSpinningWheel(currentDeckP, deckCards);
  };

  // ─── 3. BETTER 60/40 PARABOLIC SPLIT MENU DRAWER ─────────────────────────
  const menuBtn = document.getElementById('exMenuBtn');
  const indexOverlay = document.getElementById('exIndexOverlay');
  const indexCloseBtn = document.getElementById('exIndexCloseBtn');
  const indexList = document.getElementById('adriIndexList');
  const prevImg = document.getElementById('exMenuPreviewImg');
  const prevTitle = document.getElementById('exMenuPreviewTitle');
  const prevDesc = document.getElementById('exMenuPreviewDesc');
  const prevLink = document.getElementById('exMenuPreviewLink');

  function setMenuPreview(c) {
    if (!c) return;
    const slug = slugFromClub(c);
    const tldr = CLUB_TLDR[slug];
    if (prevImg) prevImg.src = getClubPhoto(c);
    if (prevTitle) prevTitle.textContent = `${stripHtml(c.formattedName || c.name).replace(/\.$/, '')} Club`;
    if (prevDesc) prevDesc.textContent = tldr ? `${tldr.vibe} ${tldr.hook}` : (c.desc || '');
    if (prevLink) prevLink.href = c.link || `club.html?club=${encodeURIComponent(slug)}`;
  }

  function renderSplitMenu(clubsList) {
    if (!indexList) return;
    const shortLabels = {
      teded: 'Talks & Rhetoric',
      robotics: 'Autonomous Hardware',
      cookery: 'Fireless Culinary',
      theatre: 'Live Stagecraft',
      eco: 'Green Action',
      technocrates: 'Lab Discovery',
      science: 'Lab Discovery',
      literary: 'Book Salons'
    };
    indexList.innerHTML = clubsList.map((c, idx) => {
      const slug = slugFromClub(c);
      const hook = shortLabels[slug] || 'Student Society';
      const cleanName = stripHtml(c.formattedName || c.name).replace(/\.$/, '');
      const letters = cleanName
        .split('')
        .map((ch, k) => `<span class="ex-menu-ch" style="--k:${k}">${ch === ' ' ? '&nbsp;' : ch}</span>`)
        .join('');
      const href = c.link || `club.html?club=${encodeURIComponent(slug)}`;

      return `
        <li class="ex-menu-item" style="--row-i:${idx}">
          <a href="${href}" class="ex-menu-row" data-menu-idx="${idx}">
            <span class="ex-menu-num">${String(idx + 1).padStart(2, '0')}</span>
            <span class="ex-menu-title">${letters}</span>
            <span class="ex-menu-hook">${hook}</span>
          </a>
        </li>
      `;
    }).join('');

    setMenuPreview(clubsList[0]);

    const rows = indexList.querySelectorAll('.ex-menu-row');
    rows.forEach((row) => {
      const idx = parseInt(row.dataset.menuIdx || '0', 10);
      row.addEventListener('mouseenter', () => {
        rows.forEach((r) => r.classList.remove('is-focused'));
        row.classList.add('is-focused');
        setMenuPreview(clubsList[idx]);
      });
      row.addEventListener('focus', () => {
        rows.forEach((r) => r.classList.remove('is-focused'));
        row.classList.add('is-focused');
        setMenuPreview(clubsList[idx]);
      });
    });
  }

  function openIndexDrawer() {
    if (!indexOverlay || !menuBtn) return;
    indexOverlay.classList.add('is-open');
    indexOverlay.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeIndexDrawer() {
    if (!indexOverlay || !menuBtn) return;
    indexOverlay.classList.remove('is-open');
    indexOverlay.setAttribute('aria-hidden', 'true');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', () => {
      if (indexOverlay?.classList.contains('is-open')) closeIndexDrawer();
      else openIndexDrawer();
    });
  }
  if (indexCloseBtn) indexCloseBtn.addEventListener('click', closeIndexDrawer);

  // Wire menu AI pill trigger cleanly
  const menuAiTrigger = document.getElementById('exMenuAiTrigger');
  if (menuAiTrigger) {
    menuAiTrigger.addEventListener('click', () => {
      closeIndexDrawer();
      document.getElementById('chatPanel')?.classList.add('active');
      document.getElementById('chatInput')?.focus();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && indexOverlay?.classList.contains('is-open')) {
      closeIndexDrawer();
    }
  });

  // Fallback menu data before API responds
  if (indexList && !indexList.children.length) {
    renderSplitMenu([
      { clubId: 'teded', name: 'TedEd', img: 'images/teded.jpg', link: 'teded/teded.html' },
      { clubId: 'robotics', name: 'Robotics', img: 'images/robotics.jpg', link: 'robotics/robotics.html' },
      { clubId: 'cookery', name: 'Cookery', img: 'images/cookery.jpg', link: 'cookery/cookery.html' },
      { clubId: 'theatre', name: 'Theatre', img: 'images/Theatre.jpg', link: 'drama/drama.html' },
      { clubId: 'eco', name: 'Eco', img: 'images/eco.jpg', link: 'eco/eco.html' },
      { clubId: 'technocrates', name: 'Science', img: 'images/Technocrates.jpg', link: 'technogrades/technogrades.html' },
      { clubId: 'literary', name: 'Literary', img: 'images/literary.jpg', link: 'literary/literary.html' }
    ]);
  }

  // ─── 4. UNIFIED SCROLL + ANIMATION LOOP ──────────────────────────────────
  let targetHeroP = 0;
  let currentHeroP = 0;
  let targetDeckP = 0;
  let currentDeckP = 0;

  function computeScrollTargets() {
    const sy = window.scrollY || 0;
    if (heroTrack) {
      const heroMax = Math.max(1, heroTrack.offsetHeight - window.innerHeight);
      targetHeroP = clamp01((sy - heroTrack.offsetTop) / heroMax);
    }
    if (deckSection) {
      const rect = deckSection.getBoundingClientRect();
      const deckRange = Math.max(1, deckSection.offsetHeight - window.innerHeight);
      const entry = window.innerHeight * 0.25;
      targetDeckP = clamp01((-rect.top + entry) / (deckRange + entry * 0.4));
    }
    if (topBar) {
      topBar.classList.toggle('is-scrolled', sy > window.innerHeight * 0.42);
    }
  }

  window.addEventListener('scroll', () => {
    computeScrollTargets();
    scheduleTick();
  }, { passive: true });
  window.addEventListener('resize', () => {
    computeScrollTargets();
    computeSpinningWheel(currentDeckP, deckCards);
    scheduleTick();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scheduleTick();
  });
  computeScrollTargets();

  const startMs = performance.now();
  function scheduleTick() {
    if (!rafId && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    rafId = 0;
    if (document.hidden) return;

    const reduce = REDUCED_MOTION();
    if (reduce) {
      currentHeroP = 0;
      currentDeckP = 1;
      renderSculptedMorph(0, 0);
      updateHeroDom(0);
      if (deckCards.length) {
        computeSpinningWheel(1, deckCards);
      }
      return;
    }

    pointer.x = lerp(pointer.x, pointer.tx, 0.08);
    pointer.y = lerp(pointer.y, pointer.ty, 0.08);
    currentHeroP = lerp(currentHeroP, targetHeroP, 0.11);
    currentDeckP = lerp(currentDeckP, targetDeckP, 0.12);

    const t = (now - startMs) * 0.001;
    const heroOnScreen = targetHeroP <= 1.05 || currentHeroP <= 1.05;
    if (heroOnScreen) {
      renderSculptedMorph(t, currentHeroP);
    }
    updateHeroDom(currentHeroP);
    if (deckCards.length) {
      computeSpinningWheel(currentDeckP, deckCards);
    }

    const settling =
      Math.abs(targetHeroP - currentHeroP) > 0.0004 ||
      Math.abs(targetDeckP - currentDeckP) > 0.0004 ||
      Math.abs(pointer.tx - pointer.x) > 0.001 ||
      Math.abs(pointer.ty - pointer.y) > 0.001;

    if (heroOnScreen || settling) {
      scheduleTick();
    }
  }
  scheduleTick();
})();
