(() => {
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const hero = document.getElementById('hero');

  const triggerHeroReady = () => {
    requestAnimationFrame(() => {
      hero?.classList.add('is-ready');
    });
  };

  /* ========================================================================
     0. MINIMAL PRELOADER (Fast, Skippable, Triggers Kinetic Hero Reveal)
     ======================================================================== */
  const preloader = document.getElementById('preloader');
  if (preloader) {
    const numEl = preloader.querySelector('[data-preloader-num]');
    const fillEl = preloader.querySelector('[data-preloader-fill]');
    const skipBtn = preloader.querySelector('[data-preloader-skip]');

    const finishPreloader = () => {
      preloader.classList.add('is-done');
      triggerHeroReady();
      setTimeout(() => preloader.remove(), 700);
    };

    const start = performance.now();
    const duration = 760;
    let cancelled = false;

    skipBtn?.addEventListener('click', () => {
      cancelled = true;
      finishPreloader();
    });

    const tick = (now) => {
      if (cancelled) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const progress = Math.round(eased * 100);
      if (numEl) numEl.textContent = String(progress).padStart(2, '0');
      if (fillEl) fillEl.style.transform = `scaleX(${eased})`;
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(finishPreloader, 120);
      }
    };
    requestAnimationFrame(tick);
  } else {
    triggerHeroReady();
  }

  /* ========================================================================
     1. LIVE PIXEL / VERTEX HEADER NAME EFFECT (Auto-Shimmer + Hover Decode)
     ======================================================================== */
  const wordmark = document.querySelector('.wordmark');
  const vertexName = document.querySelector('[data-vertex-text]');

  if (vertexName) {
    const original = vertexName.getAttribute('data-vertex-text') || 'AHMED ALHADIM';
    const pixelGlyphs = ['░', '▒', '▓', '┼', '◆', '▪', '▫', '0', '1', 'X', 'V'];
    let decodeRaf = null;

    const renderClean = () => {
      vertexName.innerHTML = `${original}<span class="v-dot">.</span>`;
    };

    const runVertexDecode = (durationMs = 520) => {
      if (decodeRaf) cancelAnimationFrame(decodeRaf);
      const start = performance.now();

      const step = (now) => {
        const ratio = Math.min(1, (now - start) / durationMs);
        const locked = Math.floor(ratio * original.length);
        let html = '';

        for (let i = 0; i < original.length; i += 1) {
          const ch = original[i];
          if (ch === ' ') {
            html += ' ';
          } else if (i < locked) {
            html += `<span class="v-char">${ch}</span>`;
          } else {
            const g = pixelGlyphs[(i + Math.floor(now / 42)) % pixelGlyphs.length];
            html += `<span class="v-char is-pixel">${g}</span>`;
          }
        }
        vertexName.innerHTML = `${html}<span class="v-dot">.</span>`;

        if (ratio < 1) {
          decodeRaf = requestAnimationFrame(step);
        } else {
          renderClean();
          decodeRaf = null;
        }
      };

      decodeRaf = requestAnimationFrame(step);
    };

    // Initial vertex snap right after load + subtle periodic pixel sweep
    setTimeout(() => runVertexDecode(640), 860);
    setInterval(() => {
      if (!decodeRaf && document.visibilityState === 'visible') {
        runVertexDecode(420);
      }
    }, 5200);

    wordmark?.addEventListener('mouseenter', () => runVertexDecode(460));
    wordmark?.addEventListener('focus', () => runVertexDecode(460));
  }

  /* ========================================================================
     2. REAL-TIME 3D XR SPATIAL VIEWPORT CANVAS (#xr-canvas)
        Geodesic Wireframe + Point Cloud + XR Spatial Floor Grid + LiDAR
     ======================================================================== */
  const canvas = document.getElementById('xr-canvas');
  let xrMode = 'spatial'; // 'spatial' | 'wire' | 'scan'

  if (canvas) {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    // Icosahedron 3D Geometry (12 vertices, 30 edges)
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
    ].map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return { x: x / len, y: y / len, z: z / len };
    });

    const edges = [];
    for (let i = 0; i < rawVerts.length; i += 1) {
      for (let j = i + 1; j < rawVerts.length; j += 1) {
        const d = Math.hypot(
          rawVerts[i].x - rawVerts[j].x,
          rawVerts[i].y - rawVerts[j].y,
          rawVerts[i].z - rawVerts[j].z
        );
        if (d < 1.15) edges.push([i, j]);
      }
    }

    // Inner Octahedron (6 vertices, 12 edges)
    const innerVerts = [
      { x: 0.56, y: 0, z: 0 }, { x: -0.56, y: 0, z: 0 },
      { x: 0, y: 0.56, z: 0 }, { x: 0, y: -0.56, z: 0 },
      { x: 0, y: 0, z: 0.56 }, { x: 0, y: 0, z: -0.56 }
    ];
    const innerEdges = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2]
    ];

    // Orbital 3D Spatial Point Cloud
    const particles = Array.from({ length: 72 }, (_, idx) => {
      const angle = (idx / 72) * Math.PI * 2 * 3;
      const radius = 1.25 + (idx % 9) * 0.22;
      const y = ((idx % 13) - 6) * 0.24;
      return {
        x: Math.cos(angle) * radius,
        y,
        z: Math.sin(angle) * radius,
        speed: 0.15 + (idx % 5) * 0.05
      };
    });

    let targetRx = 0.22;
    let targetRy = 0.4;
    let curRx = 0.22;
    let curRy = 0.4;

    if (finePointer) {
      hero?.addEventListener('pointermove', (event) => {
        const rect = hero.getBoundingClientRect();
        const normX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        const normY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        targetRy = normX * 0.75;
        targetRx = 0.2 + normY * 0.45;
      });
    }

    const project = (v, rx, ry, cx, cy, scale) => {
      const cosY = Math.cos(ry), sinY = Math.sin(ry);
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;
      const cosX = Math.cos(rx), sinX = Math.sin(rx);
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;
      const fov = 3.6;
      const depth = fov / (fov + z2 + 1.8);
      return { x: cx + x1 * scale * depth, y: cy + y2 * scale * depth, z: z2, depth };
    };

    let t = 0;
    const render = () => {
      t += 0.0085;
      ctx.clearRect(0, 0, width, height);

      curRx += (targetRx - curRx) * 0.06;
      curRy += (targetRy - curRy) * 0.06;

      const isMobile = width < 768;
      const cx = isMobile ? width * 0.56 : width * 0.76;
      const cy = isMobile ? height * 0.44 : height * 0.45;
      const scale = Math.min(width, height) * (isMobile ? 0.34 : 0.41);

      const glow = ctx.createRadialGradient(cx, cy, scale * 0.1, cx, cy, scale * 1.45);
      glow.addColorStop(0, xrMode === 'scan' ? 'rgba(110, 168, 254, 0.22)' : 'rgba(56, 130, 246, 0.14)');
      glow.addColorStop(1, 'rgba(8, 9, 12, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // 1. Perspective XR Spatial Floor Grid
      const gridAlpha = xrMode === 'scan' ? 0.22 : xrMode === 'wire' ? 0.16 : 0.1;
      ctx.strokeStyle = `rgba(110, 168, 254, ${gridAlpha})`;
      ctx.lineWidth = 1;
      const horizonY = height * 0.64;
      for (let i = -12; i <= 12; i += 1) {
        const spread = i / 12;
        ctx.beginPath();
        ctx.moveTo(cx + spread * width * 0.18, horizonY);
        ctx.lineTo(cx + spread * width * 1.15, height + 20);
        ctx.stroke();
      }
      for (let r = 1; r <= 7; r += 1) {
        const p = Math.pow(r / 7, 1.85);
        const y = horizonY + p * (height - horizonY + 10);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 2. LiDAR Radial Scan Ring
      const pulse = (t * 0.65) % 1;
      const ringRadius = pulse * scale * 2.15;
      const ringAlpha = (1 - pulse) * (xrMode === 'scan' ? 0.55 : 0.2);
      ctx.beginPath();
      ctx.ellipse(cx, cy + scale * 0.52, ringRadius, ringRadius * 0.28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(163, 200, 255, ${ringAlpha.toFixed(3)})`;
      ctx.lineWidth = xrMode === 'scan' ? 1.8 : 1;
      ctx.stroke();

      // 3. Outer Orbital Spatial Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.3);
      ctx.strokeStyle = `rgba(110, 168, 254, ${xrMode === 'wire' ? 0.35 : 0.18})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, scale * 1.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 4. Floating 3D Spatial Point Cloud
      particles.forEach((p, idx) => {
        const ang = t * p.speed;
        const rotP = {
          x: p.x * Math.cos(ang) - p.z * Math.sin(ang),
          y: p.y + Math.sin(t * 1.4 + idx) * 0.06,
          z: p.x * Math.sin(ang) + p.z * Math.cos(ang)
        };
        const pt = project(rotP, curRx, curRy, cx, cy, scale);
        const size = Math.max(1, pt.depth * (xrMode === 'spatial' ? 2.6 : 1.8));
        const alpha = Math.max(0.12, Math.min(0.82, pt.depth * 0.65));
        ctx.fillStyle = `rgba(163, 200, 255, ${alpha.toFixed(2)})`;
        ctx.fillRect(pt.x - size * 0.5, pt.y - size * 0.5, size, size);
      });

      // 5. Outer Geodesic Wireframe + Glowing Vertices
      const rotY = curRy + t * 0.45;
      const rotX = curRx + Math.sin(t * 0.6) * 0.14;
      const projOuter = rawVerts.map((v) => project(v, rotX, rotY, cx, cy, scale));

      ctx.lineWidth = xrMode === 'wire' ? 1.35 : 1;
      edges.forEach(([a, b]) => {
        const pA = projOuter[a];
        const pB = projOuter[b];
        const avgDepth = (pA.depth + pB.depth) * 0.5;
        const baseAlpha = xrMode === 'wire' ? 0.62 : xrMode === 'scan' ? 0.46 : 0.34;
        ctx.strokeStyle = `rgba(110, 168, 254, ${(avgDepth * baseAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      });

      projOuter.forEach((pt, idx) => {
        const r = Math.max(2, pt.depth * (xrMode === 'spatial' ? 4.2 : 3.2));
        ctx.fillStyle = xrMode === 'scan' ? '#ffffff' : '#a3c8ff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();

        if ((xrMode === 'wire' || xrMode === 'scan') && idx % 3 === 0) {
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(163, 200, 255, 0.72)';
          ctx.fillText(`v${String(idx + 1).padStart(2, '0')}`, pt.x + 8, pt.y - 6);
        }
      });

      // 6. Inner Counter-Rotating Spatial Core
      const projInner = innerVerts.map((v) => project(v, -rotX * 1.15, -rotY * 1.35, cx, cy, scale));
      ctx.strokeStyle = xrMode === 'scan' ? 'rgba(255, 255, 255, 0.55)' : 'rgba(163, 200, 255, 0.48)';
      ctx.lineWidth = 1.1;
      innerEdges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projInner[a].x, projInner[a].y);
        ctx.lineTo(projInner[b].x, projInner[b].y);
        ctx.stroke();
      });

      requestAnimationFrame(render);
    };
    requestAnimationFrame(render);
  }

  /* ========================================================================
     3. HERO MODE SWITCHER (Spatial / Wire / Scan)
     ======================================================================== */
  const modeButtons = document.querySelectorAll('[data-hero-mode]');
  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      xrMode = btn.getAttribute('data-hero-mode') || 'spatial';
      hero?.setAttribute('data-mode', xrMode);
      modeButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  });

  const phaseBtns = document.querySelectorAll('[data-phase]');
  const phaseCaption = document.querySelector('[data-phase-caption]');
  const activatePhase = (btn) => {
    phaseBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    if (phaseCaption && btn.dataset.caption) {
      phaseCaption.textContent = btn.dataset.caption;
    }
  };
  phaseBtns.forEach((btn) => {
    btn.addEventListener('click', () => activatePhase(btn));
    btn.addEventListener('mouseenter', () => activatePhase(btn));
  });

  /* ========================================================================
     4. XR RETICLE CUSTOM CURSOR & CARD SPOTLIGHT TRACKING
     ======================================================================== */
  if (finePointer) {
    const cursor = document.createElement('div');
    cursor.className = 'xr-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    document.body.append(cursor);

    let mx = -100;
    let my = -100;
    let cx = -100;
    let cy = -100;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      cursor.classList.add('is-visible');
    }, { passive: true });

    document.addEventListener('pointerover', (e) => {
      if (e.target.closest('a, button')) cursor.classList.add('is-hover');
    });
    document.addEventListener('pointerout', (e) => {
      if (e.target.closest('a, button')) cursor.classList.remove('is-hover');
    });

    const moveCursor = () => {
      cx += (mx - cx) * 0.22;
      cy += (my - cy) * 0.22;
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      requestAnimationFrame(moveCursor);
    };
    requestAnimationFrame(moveCursor);

    // Spotlight radial glow on cards
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  /* ========================================================================
     5. FULL-SCREEN INDEX OVERLAY (Syncs Across All Pages)
     ======================================================================== */
  const header = document.querySelector('.site-header');
  if (header && !document.getElementById('site-menu')) {
    header.insertAdjacentHTML(
      'afterend',
      `<div class="menu-panel" id="site-menu" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Site index navigation">
        <div class="menu-inner wrap">
          <div class="menu-caption mono">
            <span class="menu-caption-left"><i class="square"></i> INDEX</span>
            <span>AHMED ALHADIM — XR DESIGNER &amp; 3D ART LEAD</span>
          </div>
          <nav class="menu-links" aria-label="Full index">
            <a href="index.html#work"><span class="menu-row-left"><small>01</small><strong>Work (11)</strong></span><span class="menu-arrow" aria-hidden="true">→</span></a>
            <a href="index.html#about"><span class="menu-row-left"><small>02</small><strong>About</strong></span><span class="menu-arrow" aria-hidden="true">→</span></a>
            <a href="articles.html"><span class="menu-row-left"><small>03</small><strong>Articles</strong></span><span class="menu-arrow" aria-hidden="true">→</span></a>
            <a href="index.html#process"><span class="menu-row-left"><small>04</small><strong>Pipeline</strong></span><span class="menu-arrow" aria-hidden="true">→</span></a>
            <a href="index.html#experience"><span class="menu-row-left"><small>05</small><strong>Experience</strong></span><span class="menu-arrow" aria-hidden="true">→</span></a>
            <a href="index.html#contact"><span class="menu-row-left"><small>06</small><strong>Contact</strong></span><span class="menu-arrow" aria-hidden="true">→</span></a>
          </nav>
          <div class="menu-bottom">
            <a class="menu-email" href="mailto:alhadim.xr@gmail.com">alhadim.xr@gmail.com ↗</a>
            <div class="menu-externals">
              <a href="assets/Ahmed_Alhadim_3D_Artist.pdf" target="_blank" rel="noopener noreferrer">Resume PDF ↗</a>
              <a href="https://www.linkedin.com/in/ahmed-alhadim-01a59b157" data-social="linkedin" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
              <a href="https://www.behance.net/ahmedalhadim" data-social="behance" target="_blank" rel="noopener noreferrer">Behance ↗</a>
              <a href="https://www.artstation.com/ahmedalhadim" data-social="artstation" target="_blank" rel="noopener noreferrer">ArtStation ↗</a>
              <a href="https://vimeo.com/1254668786" data-social="vimeo" target="_blank" rel="noopener noreferrer">Vimeo ↗</a>
              <a href="#contact" data-social="instagram">Instagram ↗</a>
              <a href="#contact" data-social="tiktok">TikTok ↗</a>
              <a href="#contact" data-social="youtube">YouTube ↗</a>
            </div>
          </div>
        </div>
      </div>`
    );
  }

  const menuBtn = document.querySelector('.menu-toggle');
  const menuLabel = menuBtn?.querySelector('.menu-label');
  const menuGlyph = menuBtn?.querySelector('.menu-glyph');
  const menuPanel = document.getElementById('site-menu');

  const setMenuOpen = (open) => {
    if (!menuBtn || !menuPanel) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    if (menuLabel) menuLabel.textContent = open ? 'Close' : 'Menu';
    if (menuGlyph) menuGlyph.textContent = open ? '×' : '◆';
    menuPanel.classList.toggle('is-open', open);
    menuPanel.setAttribute('aria-hidden', String(!open));
    header?.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) menuPanel.querySelector('a')?.focus();
    else menuBtn.focus();
  };

  menuBtn?.addEventListener('click', () => setMenuOpen(menuBtn.getAttribute('aria-expanded') !== 'true'));
  menuPanel?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenuOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuBtn?.getAttribute('aria-expanded') === 'true') setMenuOpen(false);
  });

  /* ========================================================================
     6. ARTSTATION / BEHANCE-GRADE GALLERY (#work):
        Category Filters + Gallery/Index Toggle + Live Frame Scrubbing +
        Darkroom Lightbox Modal + Cursor-Following Index Preview
     ======================================================================== */
  const workSection = document.getElementById('work');
  const exhibitionView = document.getElementById('exhibition-view');
  const indexView = document.getElementById('index-view');
  const viewButtons = document.querySelectorAll('[data-work-view]');
  const filterButtons = document.querySelectorAll('[data-filter]');
  const exhibitCards = [...document.querySelectorAll('[data-exhibit-card]')];

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const isExhibition = btn.getAttribute('data-work-view') === 'exhibition';
      if (exhibitionView) exhibitionView.hidden = !isExhibition;
      if (indexView) indexView.hidden = isExhibition;
      viewButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-filter') || 'all';
      filterButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      exhibitCards.forEach((card) => {
        const match = cat === 'all' || card.getAttribute('data-category') === cat;
        card.hidden = !match;
      });
    });
  });

  // Darkroom Lightbox Modal (auto-injected so it works on index.html AND all 11 exhibition pages)
  let lightbox = document.getElementById('lightbox');
  if (!lightbox) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-hidden="true" aria-label="Artwork full-screen inspector">
        <div class="lightbox-top">
          <div class="lightbox-title-wrap">
            <span class="lightbox-title" data-lb-title>Artwork</span>
            <span class="mono muted" data-lb-frame>01</span>
          </div>
          <div class="lightbox-actions">
            <a class="inline-link" href="index.html#work" data-lb-study>Open Full Exhibition ↗</a>
            <button type="button" class="lightbox-close" data-lb-close>Close ×</button>
          </div>
        </div>
        <div class="lightbox-stage" data-lb-stage>
          <button type="button" class="lightbox-nav prev" data-lb-prev aria-label="Previous frame">←</button>
          <img src="assets/blue-portal.jpg" alt="" data-lb-img>
          <button type="button" class="lightbox-nav next" data-lb-next aria-label="Next frame">→</button>
        </div>
        <div class="lightbox-bottom">
          <div class="lightbox-thumbs" data-lb-thumbs></div>
          <span class="mono muted" data-lb-counter>01 / 01</span>
        </div>
      </div>`
    );
    lightbox = document.getElementById('lightbox');
  }
  const lbImg = lightbox?.querySelector('[data-lb-img]');
  const lbTitle = lightbox?.querySelector('[data-lb-title]');
  const lbFrame = lightbox?.querySelector('[data-lb-frame]');
  const lbStudy = lightbox?.querySelector('[data-lb-study]');
  const lbThumbs = lightbox?.querySelector('[data-lb-thumbs]');
  const lbCounter = lightbox?.querySelector('[data-lb-counter]');
  const lbStage = lightbox?.querySelector('[data-lb-stage]');
  let lbFrames = [];
  let lbIndex = 0;

  // Touch swipe helper for mobile gallery & lightbox
  const bindSwipe = (el, onLeft, onRight) => {
    if (!el) return;
    let sx = 0, sy = 0;
    el.addEventListener('touchstart', (e) => {
      sx = e.changedTouches[0].clientX;
      sy = e.changedTouches[0].clientY;
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) onLeft();
        else onRight();
      }
    }, { passive: true });
  };
  bindSwipe(lbStage, () => renderLightboxFrame(lbIndex + 1), () => renderLightboxFrame(lbIndex - 1));

  const renderLightboxFrame = (idx) => {
    if (!lbFrames.length) return;
    lbIndex = (idx + lbFrames.length) % lbFrames.length;
    const f = lbFrames[lbIndex];
    if (lbImg) { lbImg.src = f.src; lbImg.alt = f.label || ''; }
    if (lbFrame) lbFrame.textContent = f.label || '';
    if (lbCounter) lbCounter.textContent = `${String(lbIndex + 1).padStart(2, '0')} / ${String(lbFrames.length).padStart(2, '0')}`;
    lbThumbs?.querySelectorAll('.lightbox-thumb').forEach((t, i) => t.classList.toggle('is-active', i === lbIndex));
  };

  const openLightbox = (title, href, frames, startIdx = 0) => {
    if (!lightbox || !frames.length) return;
    lbFrames = frames;
    if (lbTitle) lbTitle.textContent = title;
    if (lbStudy && href) lbStudy.setAttribute('href', href);
    if (lbThumbs) {
      lbThumbs.innerHTML = frames
        .map((f, i) => `<button type="button" class="lightbox-thumb${i === startIdx ? ' is-active' : ''}" data-lb-idx="${i}" aria-label="${f.label}"><img src="${f.src}" alt=""></button>`)
        .join('');
      lbThumbs.querySelectorAll('[data-lb-idx]').forEach((b) => {
        b.addEventListener('click', () => renderLightboxFrame(Number(b.dataset.lbIdx)));
      });
    }
    renderLightboxFrame(startIdx);
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };

  const closeLightbox = () => {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  lightbox?.querySelector('[data-lb-close]')?.addEventListener('click', closeLightbox);
  lightbox?.querySelector('[data-lb-prev]')?.addEventListener('click', () => renderLightboxFrame(lbIndex - 1));
  lightbox?.querySelector('[data-lb-next]')?.addEventListener('click', () => renderLightboxFrame(lbIndex + 1));
  lightbox?.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (!lightbox?.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowRight') renderLightboxFrame(lbIndex + 1);
    else if (e.key === 'ArrowLeft') renderLightboxFrame(lbIndex - 1);
  });

  // Live Frame Scrubber + Ambient Glow + Quick Inspect Binding per Exhibit
  exhibitCards.forEach((card) => {
    const stage = card.querySelector('[data-scrub-stage]');
    const img = card.querySelector('[data-scrub-img]');
    const label = card.querySelector('[data-scrub-label]');
    const barsWrap = card.querySelector('[data-scrub-bars]');
    const inspectBtn = card.querySelector('[data-open-lightbox]');
    const glowColor = card.getAttribute('data-glow');
    const title = card.getAttribute('data-title') || '';
    const href = card.getAttribute('data-href') || '#work';

    let frames = [];
    try { frames = JSON.parse(card.getAttribute('data-frames') || '[]'); } catch { frames = []; }

    let currentIdx = 0;
    if (barsWrap && frames.length > 1) {
      barsWrap.innerHTML = frames.map((_, idx) => `<span class="scrub-seg${idx === 0 ? ' is-active' : ''}"></span>`).join('');
    }
    const segs = barsWrap ? [...barsWrap.querySelectorAll('.scrub-seg')] : [];

    const setFrame = (idx) => {
      if (!frames.length || idx === currentIdx) return;
      currentIdx = idx;
      const frame = frames[idx];
      if (img && frame.src) img.src = frame.src;
      if (label && frame.label) label.textContent = frame.label;
      segs.forEach((s, i) => s.classList.toggle('is-active', i === idx));
    };

    inspectBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openLightbox(title, href, frames, currentIdx);
    });

    if (finePointer) {
      card.addEventListener('pointerenter', () => {
        if (workSection && glowColor) workSection.style.setProperty('--work-glow', glowColor);
      });

      stage?.addEventListener('pointermove', (e) => {
        if (frames.length <= 1) return;
        const rect = stage.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
        setFrame(Math.floor(ratio * frames.length));
      });

      stage?.addEventListener('pointerleave', () => setFrame(0));
    }
  });

  // Index Mode: Cursor-Following Floating Preview Portal
  const cursorPreview = document.getElementById('cursor-preview');
  const cursorPreviewImg = cursorPreview?.querySelector('[data-cursor-preview-img]');
  const cursorPreviewLabel = cursorPreview?.querySelector('[data-cursor-preview-label]');
  const indexRows = document.querySelectorAll('.index-row');

  if (finePointer && cursorPreview && indexRows.length) {
    let px = -999, py = -999, tx = -999, ty = -999, visible = false;
    const animatePreview = () => {
      px += (tx - px) * 0.16;
      py += (ty - py) * 0.16;
      const vx = Math.max(-8, Math.min(8, (tx - px) * 0.1));
      cursorPreview.style.transform = `translate3d(${(px + 24).toFixed(1)}px, ${(py - 110).toFixed(1)}px, 0) rotate(${vx.toFixed(1)}deg)`;
      requestAnimationFrame(animatePreview);
    };
    requestAnimationFrame(animatePreview);

    indexRows.forEach((row) => {
      row.addEventListener('pointerenter', (e) => {
        const src = row.getAttribute('data-preview-src');
        const lbl = row.getAttribute('data-preview-label');
        if (cursorPreviewImg && src) cursorPreviewImg.src = src;
        if (cursorPreviewLabel && lbl) cursorPreviewLabel.textContent = lbl;
        tx = e.clientX; ty = e.clientY;
        if (!visible) { px = tx; py = ty; visible = true; }
        cursorPreview.classList.add('is-visible');
      });
      row.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; });
      row.addEventListener('pointerleave', () => cursorPreview.classList.remove('is-visible'));
    });
  }

  /* ========================================================================
     7. MARQUEE PAUSE/PLAY, COPY EMAIL, REVEALS & SCROLL PROGRESS
     ======================================================================== */
  const marquee = document.querySelector('[data-marquee]');
  const marqueeToggle = document.querySelector('[data-marquee-toggle]');
  const marqueeLabel = document.querySelector('[data-marquee-label]');
  const marqueeIcon = document.querySelector('[data-marquee-icon]');
  if (marquee && marqueeToggle) {
    let paused = false;
    marqueeToggle.addEventListener('click', () => {
      paused = !paused;
      marquee.classList.toggle('is-paused', paused);
      marqueeToggle.setAttribute('aria-pressed', String(paused));
      if (marqueeLabel) marqueeLabel.textContent = paused ? 'Play' : 'Pause';
      if (marqueeIcon) marqueeIcon.textContent = paused ? '▶' : '❚❚';
    });
  }

  const copyBtn = document.querySelector('[data-copy-email]');
  const copyStatus = document.querySelector('[data-copy-status]');
  copyBtn?.addEventListener('click', async () => {
    const email = copyBtn.getAttribute('data-copy-email') || 'alhadim.xr@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
      if (copyStatus) copyStatus.textContent = 'Copied ✓';
    } catch {
      window.location.href = `mailto:${email}`;
      if (copyStatus) copyStatus.textContent = 'Opened Mail';
    }
    setTimeout(() => { if (copyStatus) copyStatus.textContent = 'Copy'; }, 2200);
  });

  const resumeBtn = document.querySelector('[data-resume-todo]');
  resumeBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    const orig = resumeBtn.innerHTML;
    resumeBtn.textContent = 'Add CV PDF to site/assets/ first';
    setTimeout(() => { resumeBtn.innerHTML = orig; }, 2600);
  });

  document.querySelectorAll('[data-year]').forEach((n) => { n.textContent = String(new Date().getFullYear()); });

  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    reveals.forEach((n) => obs.observe(n));
  } else {
    reveals.forEach((n) => n.classList.add('is-visible'));
  }

  const kpiNums = document.querySelectorAll('[data-count-to]');
  if (kpiNums.length && 'IntersectionObserver' in window) {
    const kpiObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          const target = Number(el.getAttribute('data-count-to') || 0);
          const pad = Number(el.getAttribute('data-count-pad') || 0);
          const suffix = el.getAttribute('data-count-suffix') || '';
          const start = performance.now();
          const animateNum = (now) => {
            const p = Math.min(1, (now - start) / 760);
            const val = Math.round((1 - Math.pow(1 - p, 3)) * target);
            const formatted = pad ? String(val).padStart(pad, '0') : String(val);
            el.innerHTML = suffix ? `${formatted}<span>${suffix}</span>` : formatted;
            if (p < 1) requestAnimationFrame(animateNum);
          };
          requestAnimationFrame(animateNum);
          kpiObs.unobserve(el);
        }
      },
      { threshold: 0.35 }
    );
    kpiNums.forEach((el) => kpiObs.observe(el));
  }

  const progressBar = document.createElement('div');
  progressBar.className = 'scroll-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.append(progressBar);

  const navLinks = [...document.querySelectorAll('.nav a[href^="#"]')];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);

  /* ========================================================================
     8. INTERACTIVE CINEMA REEL (For Puture-Inspired Case Study Pages)
        Auto-play reel with progress bar, manual scrub, keyboard & fullscreen
     ======================================================================== */
  const reelRoot = document.querySelector('[data-cinema-reel]');
  if (reelRoot) {
    const viewport = reelRoot.querySelector('[data-reel-viewport]');
    const imgEl = reelRoot.querySelector('[data-reel-img]');
    const counterEl = reelRoot.querySelector('[data-reel-counter]');
    const captionEl = reelRoot.querySelector('[data-reel-caption]');
    const fillEl = reelRoot.querySelector('[data-reel-fill]');
    const playBtn = reelRoot.querySelector('[data-reel-play]');
    const fullBtn = reelRoot.querySelector('[data-reel-fullscreen]');
    const prevBtn = reelRoot.querySelector('[data-reel-prev]');
    const nextBtn = reelRoot.querySelector('[data-reel-next]');
    const stripEl = reelRoot.querySelector('[data-reel-strip]');

    let frames = [];
    try { frames = JSON.parse(reelRoot.getAttribute('data-reel-frames') || '[]'); } catch { frames = []; }
    const reelTitle = reelRoot.getAttribute('data-reel-title') || 'Project Study';

    let current = 0;
    let playing = true;
    let elapsed = 0;
    const DURATION = 4200;
    let lastTs = performance.now();

    if (stripEl && frames.length) {
      stripEl.innerHTML = frames
        .map((f, i) => `<button type="button" class="reel-thumb${i === 0 ? ' is-active' : ''}" data-thumb-idx="${i}" aria-label="${f.label}"><img src="${f.src}" alt=""></button>`)
        .join('');
    }
    const thumbs = stripEl ? [...stripEl.querySelectorAll('.reel-thumb')] : [];

    const goToFrame = (idx, animate = true) => {
      if (!frames.length) return;
      current = (idx + frames.length) % frames.length;
      elapsed = 0;
      const f = frames[current];

      const apply = () => {
        if (imgEl) { imgEl.src = f.src; imgEl.alt = f.label || ''; }
        if (counterEl) counterEl.textContent = `${String(current + 1).padStart(2, '0')} / ${String(frames.length).padStart(2, '0')}`;
        if (captionEl) captionEl.textContent = f.label || '';
        thumbs.forEach((t, i) => t.classList.toggle('is-active', i === current));
      };

      if (!animate) {
        apply();
        return;
      }

      viewport?.classList.add('is-fading');
      setTimeout(() => {
        apply();
        viewport?.classList.remove('is-fading');
      }, 170);
    };

    const syncPlayUI = () => {
      viewport?.classList.toggle('is-playing', playing);
      if (playBtn) {
        playBtn.classList.toggle('is-active', playing);
        playBtn.setAttribute('aria-pressed', String(playing));
        playBtn.textContent = playing ? '❚❚ Playing Reel' : '▶ Play Reel';
      }
    };

    prevBtn?.addEventListener('click', () => goToFrame(current - 1));
    nextBtn?.addEventListener('click', () => goToFrame(current + 1));
    bindSwipe(viewport, () => goToFrame(current + 1), () => goToFrame(current - 1));
    thumbs.forEach((b) => b.addEventListener('click', () => goToFrame(Number(b.dataset.thumbIdx))));
    playBtn?.addEventListener('click', () => {
      playing = !playing;
      lastTs = performance.now();
      syncPlayUI();
    });

    fullBtn?.addEventListener('click', () => {
      if (lightbox && frames.length) {
        openLightbox(reelTitle, window.location.pathname.split('/').pop() || 'index.html', frames, current);
      } else if (viewport?.requestFullscreen) {
        viewport.requestFullscreen().catch(() => {});
      }
    });

    document.addEventListener('keydown', (e) => {
      if (lightbox?.classList.contains('is-open')) return;
      if (e.key === 'ArrowRight') goToFrame(current + 1);
      else if (e.key === 'ArrowLeft') goToFrame(current - 1);
    });

    const reelTick = (now) => {
      const dt = now - lastTs;
      lastTs = now;
      if (playing && document.visibilityState === 'visible') {
        elapsed += dt;
        if (fillEl) fillEl.style.width = `${Math.min(100, (elapsed / DURATION) * 100).toFixed(1)}%`;
        if (elapsed >= DURATION) goToFrame(current + 1);
      }
      requestAnimationFrame(reelTick);
    };

    goToFrame(0, false);
    syncPlayUI();
    requestAnimationFrame(reelTick);
  }

  /* ========================================================================
     9. CENTRAL SOCIAL LINKS, LAZY VIMEO THEATER & ARTICLES READER
     ======================================================================== */
  const socials = window.ALHADIM_CONFIG?.socials || {};
  document.querySelectorAll('[data-social]').forEach((link) => {
    const key = link.getAttribute('data-social');
    const url = socials[key];
    if (url) {
      link.setAttribute('href', url);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.classList.remove('is-pending');
    } else {
      link.classList.add('is-pending');
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const orig = link.textContent;
        link.textContent = `Add ${key} URL in site-config.js`;
        setTimeout(() => { link.textContent = orig; }, 2200);
      });
    }
  });

  // Lazy Vimeo Theater Embed (0 KB iframe cost until clicked)
  document.querySelectorAll('[data-vimeo-theater]').forEach((theater) => {
    const vimeoId = theater.getAttribute('data-vimeo-id');
    const playBtn = theater.querySelector('[data-vimeo-play]');
    if (!vimeoId || !playBtn) return;
    playBtn.addEventListener('click', () => {
      theater.innerHTML = `<iframe src="https://player.vimeo.com/video/${encodeURIComponent(vimeoId)}?autoplay=1&dnt=1&title=0&byline=0&portrait=0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Vimeo Film Player"></iframe>`;
    });
  });

  // Articles Page Renderer & Full-Screen Editorial Reader Modal
  const articleList = document.querySelector('[data-article-list]');
  const readerModal = document.getElementById('reader-modal');
  if (articleList && Array.isArray(window.ALHADIM_ARTICLES)) {
    const articles = window.ALHADIM_ARTICLES;
    const rKicker = readerModal?.querySelector('[data-reader-kicker]');
    const rTitle = readerModal?.querySelector('[data-reader-title]');
    const rMeta = readerModal?.querySelector('[data-reader-meta]');
    const rBody = readerModal?.querySelector('[data-reader-body]');

    const openArticle = (art) => {
      if (!readerModal) return;
      if (rKicker) rKicker.textContent = `${art.num} / ${art.categoryLabel} · ${art.status}`;
      if (rTitle) rTitle.textContent = art.title;
      if (rMeta) rMeta.innerHTML = `<span>${art.date}</span><span>·</span><span>${art.readTime}</span>`;
      if (rBody) {
        rBody.innerHTML = art.sections
          .map((s) => `<h3>${s.heading}</h3><p>${s.body}</p>`)
          .join('');
      }
      readerModal.classList.add('is-open');
      readerModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    };

    const closeArticle = () => {
      if (!readerModal?.classList.contains('is-open')) return;
      readerModal.classList.remove('is-open');
      readerModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    };

    readerModal?.querySelector('[data-reader-close]')?.addEventListener('click', closeArticle);
    readerModal?.addEventListener('click', (e) => { if (e.target === readerModal) closeArticle(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeArticle(); });

    const renderArticles = (filter = 'all') => {
      const filtered = filter === 'all' ? articles : articles.filter((a) => a.category === filter);
      articleList.innerHTML = filtered
        .map(
          (a) => `<button type="button" class="article-row" data-article-id="${a.id}">
            <span class="article-num mono">${a.num}</span>
            <span class="article-title">${a.title}</span>
            <p class="article-excerpt">${a.excerpt}</p>
            <span class="article-meta mono"><span>${a.categoryLabel}</span><span>${a.status} ↗</span></span>
          </button>`
        )
        .join('');
      articleList.querySelectorAll('[data-article-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = articles.find((a) => a.id === btn.dataset.articleId);
          if (found) openArticle(found);
        });
      });
    };

    document.querySelectorAll('[data-article-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-article-filter') || 'all';
        document.querySelectorAll('[data-article-filter]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
        renderArticles(cat);
      });
    });

    renderArticles('all');
  }

  let ticking = false;
  const paintScroll = () => {
    const y = window.scrollY;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progressBar.style.transform = `scaleX(${Math.min(1, y / max)})`;
    header?.classList.toggle('is-scrolled', y > 24);
    if (sections.length) {
      let currentId = '';
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= 160) currentId = `#${sec.id}`;
      }
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === currentId));
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(paintScroll); }
  }, { passive: true });
  paintScroll();
})();
