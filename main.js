/* ==========================================================================
   FLASH 1214 — Case Study 001
   Interaction layer: loader, generative hero field, chart, replay, frame
   sequence, joint-order map, incident accordion and lightbox.
   ========================================================================== */
(() => {
  'use strict';

  const doc = document.documentElement;
  const body = document.body;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const debounce = (fn, wait = 150) => {
    let timeout;
    return (...args) => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => fn(...args), wait);
    };
  };
  const formatNumber = (value, decimals = 0) =>
    Number(value).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  /* ------------------------------------------------------------------------
     Loader
     ------------------------------------------------------------------------ */
  const loader = $('#loader');
  const loaderBar = $('#loader-bar');
  const loaderPct = $('#loader-pct');
  let loaderFinished = false;

  function completeLoader() {
    if (loaderFinished) return;
    loaderFinished = true;

    if (loader) {
      if (loaderBar) loaderBar.style.width = '100%';
      if (loaderPct) loaderPct.textContent = '100';
      loader.classList.add('is-done');
      window.setTimeout(() => loader.classList.add('is-hidden'), 1100);
    }

    doc.classList.add('is-ready');
    body.classList.remove('loading');
    window.setTimeout(initCounters, 650);
  }

  function startLoader() {
    if (!loader) {
      completeLoader();
      return;
    }
    if (reduceMotion) {
      loader.classList.add('is-hidden');
      completeLoader();
      return;
    }

    const start = performance.now();
    const duration = 1250;

    function tick(now) {
      const progress = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 2.2);
      const pct = Math.round(eased * 96);
      if (loaderBar) loaderBar.style.width = `${pct}%`;
      if (loaderPct) loaderPct.textContent = pad2(pct);
      if (progress < 1) window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);

    const minWait = new Promise((resolve) => window.setTimeout(resolve, 1150));
    const fontWait = document.fonts && document.fonts.ready
      ? Promise.race([document.fonts.ready.catch(() => {}), new Promise((resolve) => window.setTimeout(resolve, 1800))])
      : Promise.resolve();

    Promise.all([minWait, fontWait]).then(completeLoader);
    window.setTimeout(completeLoader, 3400);
  }

  /* ------------------------------------------------------------------------
     Scroll chrome: header state, progress line, active navigation
     ------------------------------------------------------------------------ */
  function initScrollChrome() {
    const header = $('#site-header');
    const progress = $('#scroll-progress');

    let ticking = false;
    const update = () => {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle('is-stuck', scrollY > 24);
      if (progress) {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progress.style.transform = `scaleX(${clamp(scrollY / max, 0, 1)})`;
      }
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    update();

    const sections = ['brief', 'evidence', 'system', 'next']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const navLinks = $$('[data-nav]');

    if ('IntersectionObserver' in window && sections.length) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.dataset.nav === entry.target.id);
          });
        });
      }, { rootMargin: '-38% 0px -54% 0px', threshold: 0 });
      sections.forEach((section) => observer.observe(section));
    }

    const footer = document.querySelector('.site-footer');
    if (footer && 'IntersectionObserver' in window) {
      const footerObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) navLinks.forEach((link) => link.classList.remove('is-active'));
        });
      }, { threshold: 0.15 });
      footerObserver.observe(footer);
    }
  }

  /* ------------------------------------------------------------------------
     Mobile menu
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    const toggle = $('#menu-toggle');
    const menu = $('#mobile-menu');
    if (!toggle || !menu) return;

    const setOpen = (open) => {
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      if ('inert' in menu) menu.inert = !open;
      body.classList.toggle('menu-open', open);
    };

    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
    $$('[data-menu-link]', menu).forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.classList.contains('is-open')) setOpen(false);
    });
    window.addEventListener('resize', debounce(() => {
      if (window.innerWidth > 980) setOpen(false);
    }, 120));
  }

  /* ------------------------------------------------------------------------
     Custom cursor
     ------------------------------------------------------------------------ */
  function initCursor() {
    if (!finePointer || reduceMotion) return;
    const cursor = $('#cursor');
    if (!cursor) return;
    const ring = $('.cursor__ring', cursor);
    const dot = $('.cursor__dot', cursor);

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let ringX = targetX;
    let ringY = targetY;

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!doc.classList.contains('has-cursor')) {
        doc.classList.add('has-cursor');
        cursor.classList.add('is-visible');
      }
    }, { passive: true });

    document.addEventListener('pointerover', (event) => {
      const target = event.target instanceof Element
        ? event.target.closest('a, button, summary, input[type="range"], .joint-chip')
        : null;
      cursor.classList.toggle('is-hover', Boolean(target));
    });
    window.addEventListener('pointerdown', () => cursor.classList.add('is-down'));
    window.addEventListener('pointerup', () => cursor.classList.remove('is-down'));
    document.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'));
    document.addEventListener('mouseenter', () => {
      if (doc.classList.contains('has-cursor')) cursor.classList.add('is-visible');
    });

    function loop() {
      ringX += (targetX - ringX) * 0.18;
      ringY += (targetY - ringY) * 0.18;
      if (dot) dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      if (ring) ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      window.requestAnimationFrame(loop);
    }
    window.requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     Hero: generative contour field
     ------------------------------------------------------------------------ */
  function initField() {
    const hero = $('.hero');
    const canvas = $('#field');
    if (!hero || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let running = false;
    let visible = true;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!mouse.tx) {
        mouse.tx = width * 0.72;
        mouse.ty = height * 0.34;
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      }
      draw(performance.now() / 1000);
    }

    function draw(time) {
      ctx.clearRect(0, 0, width, height);

      const blue = ctx.createLinearGradient(0, 0, width, 0);
      blue.addColorStop(0, 'rgba(120, 145, 255, 0)');
      blue.addColorStop(0.28, 'rgba(120, 145, 255, 0.075)');
      blue.addColorStop(0.62, 'rgba(120, 145, 255, 0.18)');
      blue.addColorStop(0.88, 'rgba(120, 145, 255, 0.1)');
      blue.addColorStop(1, 'rgba(120, 145, 255, 0)');

      const orange = ctx.createLinearGradient(0, 0, width, 0);
      orange.addColorStop(0, 'rgba(255, 90, 43, 0)');
      orange.addColorStop(0.35, 'rgba(255, 90, 43, 0.12)');
      orange.addColorStop(0.68, 'rgba(255, 90, 43, 0.34)');
      orange.addColorStop(1, 'rgba(255, 90, 43, 0.16)');

      const lines = 42;
      const step = Math.max(9, width / 150);

      for (let i = 0; i < lines; i += 1) {
        const ratio = i / (lines - 1);
        const baseY = height * (0.08 + ratio * 0.88);
        const amplitude = 7 + Math.sin(i * 1.71) * 5 + Math.sin(ratio * Math.PI * 3.2) * 7;
        const phase = i * 0.42;

        ctx.beginPath();
        for (let x = -24; x <= width + 24; x += step) {
          const y = baseY
            + Math.sin(x * 0.0034 + time * 0.145 + phase) * amplitude
            + Math.sin(x * 0.0098 - time * 0.1 + phase * 1.6) * (amplitude * 0.28)
            + Math.exp(-Math.pow((x - mouse.x) / (width * 0.17), 2)) * 18 * Math.cos(time * 0.2 + i * 0.23);
          if (x === -24) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        if (i === 17 || i === 28) {
          ctx.strokeStyle = orange;
          ctx.globalAlpha = 0.95;
          ctx.lineWidth = 1.1;
        } else {
          ctx.strokeStyle = blue;
          ctx.globalAlpha = 0.32 + 0.28 * (0.5 + 0.5 * Math.sin(i * 1.37));
          ctx.lineWidth = 1;
        }
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
    }

    function loop(now) {
      if (!running) return;
      mouse.x += (mouse.tx - mouse.x) * 0.055;
      mouse.y += (mouse.ty - mouse.y) * 0.055;
      draw(now / 1000);
      raf = window.requestAnimationFrame(loop);
    }

    function setRunning(next) {
      if (reduceMotion) return;
      if (next && !running && !document.hidden) {
        running = true;
        raf = window.requestAnimationFrame(loop);
      } else if (!next && running) {
        running = false;
        window.cancelAnimationFrame(raf);
      }
    }

    hero.addEventListener('pointermove', (event) => {
      if (!finePointer) return;
      const rect = canvas.getBoundingClientRect();
      mouse.tx = event.clientX - rect.left;
      mouse.ty = event.clientY - rect.top;
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      mouse.tx = width * 0.72;
      mouse.ty = height * 0.34;
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          visible = entry.isIntersecting;
          setRunning(visible && !document.hidden);
        });
      }, { threshold: 0.02 });
      observer.observe(hero);
    } else {
      setRunning(true);
    }

    document.addEventListener('visibilitychange', () => {
      setRunning(visible && !document.hidden);
    });

    window.addEventListener('resize', debounce(resize, 180));
    resize();
    if (!reduceMotion) setRunning(true);
  }

  /* ------------------------------------------------------------------------
     Reveal observer
     ------------------------------------------------------------------------ */
  function initReveal() {
    const items = $$('[data-reveal], .display');
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    items.forEach((item) => observer.observe(item));
  }

  /* ------------------------------------------------------------------------
     Counters
     ------------------------------------------------------------------------ */
  let countersInitialized = false;
  function initCounters() {
    if (countersInitialized) return;
    countersInitialized = true;
    const counters = $$('[data-count]');
    if (!counters.length) return;

    const setFinal = (el) => {
      const decimals = Number(el.dataset.decimals || 0);
      const suffix = el.dataset.suffix || '';
      el.textContent = `${formatNumber(Number(el.dataset.count), decimals)}${suffix}`;
    };

    if (reduceMotion || !('IntersectionObserver' in window)) {
      counters.forEach(setFinal);
      return;
    }

    const animate = (el) => {
      const target = Number(el.dataset.count);
      const decimals = Number(el.dataset.decimals || 0);
      const suffix = el.dataset.suffix || '';
      const duration = 1800;
      const start = performance.now();
      function tick(now) {
        const progress = clamp((now - start) / duration, 0, 1);
        const value = target * easeOutCubic(progress);
        el.textContent = `${formatNumber(value, decimals)}${suffix}`;
        if (progress < 1) window.requestAnimationFrame(tick);
        else setFinal(el);
      }
      window.requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        observer.unobserve(el);
        animate(el);
      });
    }, { threshold: 0.45, rootMargin: '0px 0px -6% 0px' });

    counters.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
     Hero tilt + magnetic buttons
     ------------------------------------------------------------------------ */
  function initTilt() {
    if (!finePointer || reduceMotion) return;
    const card = $('[data-tilt]');
    if (!card) return;

    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(1100px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) translateY(-3px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  }

  function initMagnetic() {
    if (!finePointer || reduceMotion) return;
    $$('.magnetic').forEach((element) => {
      element.addEventListener('pointermove', (event) => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) * 0.14;
        const y = (event.clientY - rect.top - rect.height / 2) * 0.24;
        element.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
      });
      element.addEventListener('pointerleave', () => {
        element.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     Training curve chart
     ------------------------------------------------------------------------ */
  const seriesData = {
    reward: {
      label: 'Mean reward',
      name: '平均奖励',
      color: '#de4d21',
      labelColor: '#b83c14',
      yMin: -4,
      yMax: 12,
      ticks: [-4, -2, 0, 2, 4, 6, 8, 10, 12],
      decimals: 2,
      points: [
        [0, -0.56], [23, -3.69], [250, 0.29], [500, 1.76], [1000, 2.94],
        [1500, 4.22], [2000, 7.37], [2500, 8.62], [2999, 10.20],
      ],
      description: '平均奖励从第 0 轮的 −0.56 升到第 2999 轮的 10.20，过程中最低到过第 23 轮的 −3.69。',
    },
    episode: {
      label: 'Episode length',
      name: '回合长度',
      color: '#2f57e0',
      labelColor: '#2848b8',
      yMin: 0,
      yMax: 320,
      ticks: [0, 80, 160, 240, 320],
      decimals: 1,
      points: [
        [0, 10.0], [250, 56.9], [500, 62.5], [1000, 65.6],
        [1500, 114.9], [2000, 220.7], [2500, 260.6], [2999, 285.3],
      ],
      description: '回合长度从第 0 轮的 10 步升到第 2999 轮的 285.3 步，约 5.7 秒；最大值为 327.9 步。',
    },
  };

  function initChart() {
    const chartEl = $('#curve-chart');
    const tooltip = $('#chart-tooltip');
    const desc = $('#curve-desc');
    const buttons = $$('.chart-toggle');
    if (!chartEl) return;

    let active = 'reward';
    let renderState = null;
    let firstVisible = false;

    function formatValue(value, decimals) {
      return formatNumber(value, decimals).replace('-', '−');
    }

    function buildSmoothPath(points) {
      if (!points.length) return '';
      if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
      let d = `M ${points[0].x} ${points[0].y}`;
      for (let i = 0; i < points.length - 1; i += 1) {
        const p0 = points[i - 1] || points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] || p2;
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
      }
      return d;
    }

    function render(animate) {
      const width = Math.max(280, chartEl.clientWidth);
      const height = Math.max(240, chartEl.clientHeight);
      const series = seriesData[active];
      const narrow = width < 480;
      const margin = { top: 26, right: narrow ? 20 : 28, bottom: 34, left: narrow ? 38 : 48 };
      const innerW = width - margin.left - margin.right;
      const innerH = height - margin.top - margin.bottom;
      const xScale = (iteration) => margin.left + (iteration / 3000) * innerW;
      const yScale = (value) => margin.top + innerH - ((value - series.yMin) / (series.yMax - series.yMin)) * innerH;
      const points = series.points.map(([iteration, value]) => ({
        iteration,
        value,
        x: xScale(iteration),
        y: yScale(value),
      }));
      const linePath = buildSmoothPath(points);
      const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(margin.top + innerH).toFixed(2)} L ${points[0].x.toFixed(2)} ${(margin.top + innerH).toFixed(2)} Z`;
      const xTicks = narrow ? [0, 1000, 2000, 3000] : [0, 500, 1000, 1500, 2000, 2500, 3000];

      const grid = [];
      series.ticks.forEach((tick) => {
        const y = yScale(tick);
        grid.push(`<line x1="${margin.left}" x2="${margin.left + innerW}" y1="${y.toFixed(2)}" y2="${y.toFixed(2)}"/>`);
        grid.push(`<text x="${margin.left - 12}" y="${(y + 3.5).toFixed(2)}" text-anchor="end">${formatValue(tick, 0)}</text>`);
      });

      const verticals = xTicks.map((tick) => {
        const x = xScale(tick);
        return `<line x1="${x.toFixed(2)}" x2="${x.toFixed(2)}" y1="${margin.top}" y2="${(margin.top + innerH).toFixed(2)}" stroke="rgba(11,13,17,0.045)" stroke-dasharray="2 6"/>`;
      }).join('');

      const xLabels = xTicks.map((tick) => {
        const x = xScale(tick);
        const anchor = tick === 0 ? 'start' : tick === 3000 ? 'end' : 'middle';
        return `<text x="${x.toFixed(2)}" y="${height - 10}" text-anchor="${anchor}">${tick}</text>`;
      }).join('');

      const dots = points.map((point) =>
        `<circle class="chart-dot" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="${point.iteration === 23 && active === 'reward' ? 4.2 : 3}" fill="${point.iteration === 23 && active === 'reward' ? series.color : '#f7f4ed'}" stroke="${series.color}" stroke-width="1.5"/>`
      ).join('');

      const last = points[points.length - 1];
      const endLabelY = last.y - 17 < margin.top + 8 ? last.y + 24 : last.y - 17;

      const svg = `
        <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
          <defs>
            <linearGradient id="curveArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${series.color}" stop-opacity="0.2"/>
              <stop offset="100%" stop-color="${series.color}" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <g class="chart-grid">${grid.join('')}</g>
          <g class="chart-grid">${verticals}</g>
          <g class="chart-axis">${xLabels}</g>
          <path d="${areaPath}" fill="url(#curveArea)"/>
          <path class="chart-line${animate ? ' is-drawing' : ''}" d="${linePath}" stroke="${series.color}" pathLength="1"/>
          <g class="chart-dots">${dots}</g>
          <g class="chart-end">
            <circle class="chart-end-point" cx="${last.x.toFixed(2)}" cy="${last.y.toFixed(2)}" r="5" fill="${series.color}"/>
            <circle cx="${last.x.toFixed(2)}" cy="${last.y.toFixed(2)}" r="10" fill="none" stroke="${series.color}" stroke-opacity="0.18"/>
            <text class="chart-end-label" x="${(last.x - 8).toFixed(2)}" y="${endLabelY.toFixed(2)}" fill="${series.labelColor || series.color}" text-anchor="end">${formatValue(last.value, series.decimals)}</text>
          </g>
          <g class="chart-hover">
            <line class="chart-crosshair" x1="0" x2="0" y1="${margin.top}" y2="${(margin.top + innerH).toFixed(2)}" stroke="${series.color}" stroke-width="1" stroke-dasharray="3 4"/>
            <circle class="chart-active-dot" cx="0" cy="0" r="5.5" fill="#f7f4ed" stroke="${series.color}" stroke-width="2.5"/>
          </g>
        </svg>`;
      chartEl.innerHTML = svg;

      renderState = { width, height, margin, innerW, innerH, xScale, yScale, points, series };
      tooltip.classList.remove('is-visible');
      const crosshair = $('.chart-crosshair', chartEl);
      const activeDot = $('.chart-active-dot', chartEl);
      if (crosshair) crosshair.classList.remove('is-visible');
      if (activeDot) activeDot.classList.remove('is-visible');

      const label = series.label;
      chartEl.setAttribute('aria-label', `${label} 随 PPO 迭代变化的折线图。${series.description}`);
    }

    let currentHover = null;
    function hideTooltip() {
      if (!renderState || !tooltip) return;
      tooltip.classList.remove('is-visible');
      currentHover = null;
      const crosshair = $('.chart-crosshair', chartEl);
      const activeDot = $('.chart-active-dot', chartEl);
      if (crosshair) crosshair.classList.remove('is-visible');
      if (activeDot) activeDot.classList.remove('is-visible');
    }

    function handleMove(event) {
      if (!renderState) return;
      if (event.pointerType === 'touch') return;
      const rect = chartEl.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const { margin, innerW, innerH, points, series, width, height } = renderState;
      if (px < margin.left - 12 || px > margin.left + innerW + 12 || py < margin.top - 10 || py > margin.top + innerH + 10) {
        hideTooltip();
        return;
      }
      let nearest = points[0];
      let nearestDistance = Infinity;
      points.forEach((point) => {
        const distance = Math.abs(point.x - px);
        if (distance < nearestDistance) {
          nearest = point;
          nearestDistance = distance;
        }
      });
      currentHover = nearest;
      const crosshair = $('.chart-crosshair', chartEl);
      const activeDot = $('.chart-active-dot', chartEl);
      if (crosshair) {
        crosshair.setAttribute('x1', nearest.x);
        crosshair.setAttribute('x2', nearest.x);
        crosshair.classList.add('is-visible');
      }
      if (activeDot) {
        activeDot.setAttribute('cx', nearest.x);
        activeDot.setAttribute('cy', nearest.y);
        activeDot.classList.add('is-visible');
      }
      const isLow = active === 'reward' && nearest.iteration === 23;
      tooltip.innerHTML = `<span>ITER ${nearest.iteration}${isLow ? ' · 最低' : ''}</span><strong>${formatValue(nearest.value, series.decimals)}</strong><em>${series.name}</em>`;
      const flip = px > width - 160;
      tooltip.style.left = `${clamp(px, margin.left, width - 8)}px`;
      tooltip.style.top = `${clamp(nearest.y, margin.top, height - 20)}px`;
      tooltip.style.transform = flip ? 'translate(calc(-100% - 12px), -50%)' : 'translate(12px, -50%)';
      tooltip.classList.add('is-visible');
    }

    chartEl.addEventListener('pointermove', handleMove);
    chartEl.addEventListener('pointerleave', hideTooltip);

    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const next = button.dataset.metric;
        if (!next || next === active) return;
        active = next;
        buttons.forEach((item) => {
          const pressed = item === button;
          item.classList.toggle('is-active', pressed);
          item.setAttribute('aria-pressed', String(pressed));
        });
        if (desc) desc.textContent = seriesData[active].description;
        hideTooltip();
        render(true);
      });
    });

    if (desc) desc.textContent = seriesData[active].description;
    render(false);

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || firstVisible) return;
          firstVisible = true;
          render(true);
          observer.disconnect();
        });
      }, { threshold: 0.25 });
      observer.observe(chartEl);
    }

    window.addEventListener('resize', debounce(() => {
      const before = currentHover;
      render(false);
      if (before) {
        const found = renderState.points.find((point) => point.iteration === before.iteration);
        if (found) {
          // Leave tooltip closed after a resize; it will reappear on the next pointer move.
        }
      }
    }, 180));
  }

  /* ------------------------------------------------------------------------
     MuJoCo replay video
     ------------------------------------------------------------------------ */
  function initVideo() {
    const video = $('#replay-video');
    const stage = $('#cinema-stage');
    const toggle = $('#video-toggle');
    const bigPlay = $('#video-big-play');
    const range = $('#video-range');
    const timeLabel = $('#video-time');
    const fullscreen = $('#video-fullscreen');
    if (!video || !stage) return;

    const mobileQuery = window.matchMedia('(max-width: 640px)');
    let userPaused = false;
    let autoPaused = false;
    let hasAutoPlayed = false;
    let currentTime = 0;

    function syncPoster() {
      if (!video.dataset.playing) {
        video.poster = mobileQuery.matches
          ? 'assets/media/kick-compare-mobile-poster.jpg'
          : 'assets/media/kick-compare-poster.jpg';
      }
    }
    syncPoster();
    mobileQuery.addEventListener?.('change', syncPoster);

    const formatTime = (seconds) => {
      if (!Number.isFinite(seconds)) return '00:00';
      const whole = Math.max(0, Math.floor(seconds));
      return `${pad2(Math.floor(whole / 60))}:${pad2(whole % 60)}`;
    };

    function setFill(input, percent) {
      input.style.setProperty('--fill', `${clamp(percent, 0, 100)}%`);
    }

    function updateUI() {
      const isPlaying = !video.paused && !video.ended;
      stage.classList.toggle('is-playing', isPlaying);
      stage.classList.toggle('is-paused', !isPlaying);
      video.dataset.playing = isPlaying ? 'true' : '';
      if (toggle) toggle.setAttribute('aria-label', isPlaying ? '暂停回放' : '播放回放');
    }

    function updateTime() {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      currentTime = current;
      if (range && duration > 0) {
        const percent = clamp((current / duration) * 100, 0, 100);
        range.value = String(percent);
        setFill(range, percent);
      }
      if (timeLabel) timeLabel.textContent = `${formatTime(current)} / ${formatTime(duration)}`;
    }

    function play() {
      userPaused = false;
      autoPaused = false;
      const promise = video.play();
      if (promise && typeof promise.catch === 'function') promise.catch(() => {});
    }

    function pause() {
      video.pause();
    }

    video.addEventListener('play', updateUI);
    video.addEventListener('playing', updateUI);
    video.addEventListener('pause', updateUI);
    video.addEventListener('loadedmetadata', updateTime);
    video.addEventListener('durationchange', updateTime);
    video.addEventListener('timeupdate', () => {
      updateTime();
      updateUI();
    });
    video.addEventListener('seeked', updateTime);
    video.addEventListener('click', () => {
      if (video.paused) play();
      else {
        userPaused = true;
        pause();
      }
    });

    if (bigPlay) bigPlay.addEventListener('click', play);
    if (toggle) {
      toggle.addEventListener('click', () => {
        if (video.paused) play();
        else {
          userPaused = true;
          pause();
        }
      });
    }
    if (range) {
      range.addEventListener('input', () => {
        if (!Number.isFinite(video.duration)) return;
        const percent = Number(range.value);
        video.currentTime = (percent / 100) * video.duration;
        setFill(range, percent);
        updateTime();
      });
    }
    if (fullscreen && stage.requestFullscreen) {
      fullscreen.addEventListener('click', () => {
        if (document.fullscreenElement === stage) {
          document.exitFullscreen?.();
        } else {
          stage.requestFullscreen?.().catch(() => {});
        }
      });
    }

    updateUI();
    updateTime();
    syncPoster();

    if ('IntersectionObserver' in window) {
      let inView = false;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            inView = true;
            if (!reduceMotion && !hasAutoPlayed && !userPaused) {
              hasAutoPlayed = true;
              play();
            } else if (autoPaused) {
              autoPaused = false;
              if (!userPaused) video.play().catch(() => {});
            }
          } else {
            inView = false;
            if (!video.paused) {
              autoPaused = true;
              video.pause();
            }
          }
        });
      }, { threshold: 0.45 });
      observer.observe(stage);
    }
  }

  /* ------------------------------------------------------------------------
     Frame sequence
     ------------------------------------------------------------------------ */
  function initSequence() {
    const image = $('#sequence-image');
    const range = $('#sequence-range');
    const toggle = $('#sequence-toggle');
    const frameLabel = $('#sequence-frame');
    const timeLabel = $('#sequence-time');
    const readout = $('#sequence-readout');
    const total = 12;

    if (!image || !range) return;

    let current = 6;
    let timer = 0;
    let playing = false;

    const frameSource = (index) => `assets/images/frames/frame-${pad2(index + 1)}.jpg`;

    function setFill() {
      const min = Number(range.min);
      const max = Number(range.max);
      const percent = ((Number(range.value) - min) / (max - min)) * 100;
      range.style.setProperty('--fill', `${clamp(percent, 0, 100)}%`);
    }

    function paint() {
      image.src = frameSource(current);
      image.alt = `策略动作第 ${current + 1} 帧，t = ${(current * 0.5).toFixed(1)} 秒`;
      if (frameLabel) frameLabel.textContent = pad2(current + 1);
      if (timeLabel) timeLabel.textContent = `t = ${(current * 0.5).toFixed(1)} s`;
      if (readout) readout.textContent = `${pad2(current + 1)} / ${pad2(total)}`;
      range.value = String(current + 1);
      setFill();
    }

    function stop() {
      playing = false;
      window.clearInterval(timer);
      timer = 0;
      if (toggle) {
        toggle.classList.remove('is-playing');
        toggle.setAttribute('aria-label', '播放帧序列');
      }
    }

    function start() {
      if (playing) return;
      playing = true;
      if (toggle) {
        toggle.classList.add('is-playing');
        toggle.setAttribute('aria-label', '暂停帧序列');
      }
      timer = window.setInterval(() => {
        current = (current + 1) % total;
        paint();
      }, 500);
    }

    toggle?.addEventListener('click', () => {
      if (playing) stop();
      else start();
    });

    range.addEventListener('input', () => {
      current = clamp(Number(range.value) - 1, 0, total - 1);
      stop();
      paint();
    });

    image.addEventListener('click', () => {
      if (playing) stop();
      else start();
    });

    // Preload the 12 stills once the page is idle.
    const preload = () => {
      for (let i = 0; i < total; i += 1) {
        const img = new Image();
        img.src = frameSource(i);
      }
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(preload, { timeout: 2500 });
    else window.setTimeout(preload, 1200);

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting && playing) stop();
        });
      }, { threshold: 0.05 });
      observer.observe(image);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playing) stop();
    });

    paint();
  }

  /* ------------------------------------------------------------------------
     Joint order map
     ------------------------------------------------------------------------ */
  const policyJoints = [
    ['l_hip_pitch', 'leg'], ['l_shoulder_pitch', 'arm'], ['r_hip_pitch', 'leg'], ['r_shoulder_pitch', 'arm'],
    ['l_hip_roll', 'leg'], ['l_shoulder_roll', 'arm'], ['r_hip_roll', 'leg'], ['r_shoulder_roll', 'arm'],
    ['l_thigh', 'leg'], ['l_upper_arm', 'arm'], ['r_thigh', 'leg'], ['r_upper_arm', 'arm'],
    ['l_calf', 'leg'], ['l_elbow', 'arm'], ['r_calf', 'leg'], ['r_elbow', 'arm'],
    ['l_ankle_pitch', 'leg'], ['l_wrist', 'wrist'], ['r_ankle_pitch', 'leg'], ['r_wrist', 'wrist'],
    ['l_ankle_roll', 'leg'], ['r_ankle_roll', 'leg'],
  ];
  const deviceJoints = [
    ['l_hip_pitch', 'leg'], ['l_hip_roll', 'leg'], ['l_thigh', 'leg'], ['l_calf', 'leg'], ['l_ankle_pitch', 'leg'], ['l_ankle_roll', 'leg'],
    ['r_hip_pitch', 'leg'], ['r_hip_roll', 'leg'], ['r_thigh', 'leg'], ['r_calf', 'leg'], ['r_ankle_pitch', 'leg'], ['r_ankle_roll', 'leg'],
    ['l_shoulder_pitch', 'arm'], ['l_shoulder_roll', 'arm'], ['l_upper_arm', 'arm'], ['l_elbow', 'arm'],
    ['r_shoulder_pitch', 'arm'], ['r_shoulder_roll', 'arm'], ['r_upper_arm', 'arm'], ['r_elbow', 'arm'],
    ['head_yaw', 'head'], ['head_pitch', 'head'],
  ];
  const jointMap = [0, 4, 8, 12, 16, 20, 2, 6, 10, 14, 18, 21, 1, 5, 9, 13, 3, 7, 11, 15];
  const displayJoint = (name) => name.replace(/_joint$/, '').replace(/_/g, '_');

  function initMap() {
    const board = $('#map-board');
    const policyList = $('#map-policy');
    const deviceList = $('#map-device');
    const svg = $('#map-svg');
    if (!board || !policyList || !deviceList || !svg) return;

    const policyToDevice = new Map();
    jointMap.forEach((policyIndex, deviceIndex) => policyToDevice.set(policyIndex, deviceIndex));

    const colorFor = (group) => ({ leg: '#7e9dff', arm: '#ff5a2b', wrist: '#9aa1ae', head: '#f0b85c' }[group] || '#9aa1ae');

    policyList.innerHTML = policyJoints.map(([name, group], index) => {
      const deviceIndex = policyToDevice.get(index);
      const mapped = deviceIndex !== undefined;
      const ref = mapped ? `→ D${pad2(deviceIndex)}` : 'NO MAP';
      const aria = mapped
        ? `Policy 第 ${index} 位 ${name}，对应真机第 ${deviceIndex} 位`
        : `Policy 第 ${index} 位 ${name}，真机没有对应关节`;
      return `<li class="joint-chip${mapped ? '' : ' is-unmapped'}" tabindex="0" data-policy="${index}" data-group="${group}" aria-label="${aria}">
        <span class="joint-chip__idx">${pad2(index)}</span>
        <span class="joint-chip__dot"></span>
        <span class="joint-chip__name">${displayJoint(name)}</span>
        <span class="joint-chip__ref">${ref}</span>
      </li>`;
    }).join('');

    deviceList.innerHTML = deviceJoints.map(([name, group], index) => {
      const policyIndex = deviceJoints.length > index && index < jointMap.length ? jointMap[index] : undefined;
      const mapped = policyIndex !== undefined;
      const ref = mapped ? `← P${pad2(policyIndex)}` : 'NO MAP';
      const aria = mapped
        ? `真机第 ${index} 位 ${name}，来自 Policy 第 ${policyIndex} 位`
        : `真机第 ${index} 位 ${name}，Policy 中没有对应输出`;
      return `<li class="joint-chip${mapped ? '' : ' is-unmapped'}" tabindex="0" data-device="${index}" data-group="${group}" aria-label="${aria}">
        <span class="joint-chip__idx">${pad2(index)}</span>
        <span class="joint-chip__dot"></span>
        <span class="joint-chip__name">${displayJoint(name)}</span>
        <span class="joint-chip__ref">${ref}</span>
      </li>`;
    }).join('');

    const chips = $$('.joint-chip', board);
    const links = [];

    function setActive(pair, sourceChip) {
      const { policyIndex, deviceIndex } = pair;
      board.classList.add('is-tracing');
      chips.forEach((chip) => {
        const isPolicyMatch = chip.dataset.policy !== undefined && Number(chip.dataset.policy) === policyIndex;
        const isDeviceMatch = chip.dataset.device !== undefined && Number(chip.dataset.device) === deviceIndex;
        chip.classList.toggle('is-active', isPolicyMatch || isDeviceMatch);
        chip.classList.toggle('is-dim', !(isPolicyMatch || isDeviceMatch));
      });
      svg.querySelectorAll('.map-link').forEach((path) => {
        const activePath = Number(path.dataset.policy) === policyIndex && Number(path.dataset.device) === deviceIndex;
        path.classList.toggle('is-active', activePath);
        path.classList.toggle('is-dim', !activePath);
      });
      if (deviceIndex === undefined) {
        // An unmapped wrist: only the policy chip itself stays highlighted.
        chips.forEach((chip) => {
          chip.classList.remove('is-active', 'is-dim');
          chip.classList.add('is-dim');
        });
        if (sourceChip) {
          sourceChip.classList.remove('is-dim');
          sourceChip.classList.add('is-active');
        }
      }
    }

    function clearActive() {
      board.classList.remove('is-tracing');
      chips.forEach((chip) => chip.classList.remove('is-active', 'is-dim'));
      svg.querySelectorAll('.map-link').forEach((path) => path.classList.remove('is-active', 'is-dim'));
    }

    let tracing = false;
    chips.forEach((chip) => {
      const policyIndex = chip.dataset.policy !== undefined ? Number(chip.dataset.policy) : undefined;
      const deviceIndex = chip.dataset.device !== undefined ? Number(chip.dataset.device) : undefined;
      const pair = policyIndex !== undefined
        ? { policyIndex, deviceIndex: policyToDevice.get(policyIndex) }
        : { policyIndex: jointMap[deviceIndex], deviceIndex };
      const enter = () => {
        tracing = true;
        setActive(pair, chip);
      };
      const leave = () => {
        tracing = false;
        clearActive();
      };
      chip.addEventListener('pointerenter', () => {
        if (finePointer) enter();
      });
      chip.addEventListener('pointerleave', () => {
        if (finePointer) leave();
      });
      chip.addEventListener('focus', enter);
      chip.addEventListener('blur', leave);
    });

    function drawLinks(animate) {
      if (!window.matchMedia('(min-width: 1081px)').matches) {
        svg.innerHTML = '';
        links.length = 0;
        return;
      }
      const boardRect = board.getBoundingClientRect();
      const width = boardRect.width;
      const height = boardRect.height;
      if (!width || !height) return;

      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.setAttribute('width', width);
      svg.setAttribute('height', height);

      const paths = [];
      jointMap.forEach((policyIndex, deviceIndex) => {
        const policyChip = policyList.querySelector(`[data-policy="${policyIndex}"]`);
        const deviceChip = deviceList.querySelector(`[data-device="${deviceIndex}"]`);
        if (!policyChip || !deviceChip) return;

        const policyRect = policyChip.getBoundingClientRect();
        const deviceRect = deviceChip.getBoundingClientRect();
        const x1 = policyRect.right - boardRect.left;
        const y1 = policyRect.top - boardRect.top + policyRect.height / 2;
        const x2 = deviceRect.left - boardRect.left;
        const y2 = deviceRect.top - boardRect.top + deviceRect.height / 2;
        const bend = Math.max(36, (x2 - x1) * 0.42);
        const group = policyJoints[policyIndex][1];
        const color = colorFor(group);
        paths.push(`<path class="map-link" data-policy="${policyIndex}" data-device="${deviceIndex}" d="M ${x1.toFixed(2)} ${y1.toFixed(2)} C ${(x1 + bend).toFixed(2)} ${y1.toFixed(2)}, ${(x2 - bend).toFixed(2)} ${y2.toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}" style="stroke:${color};--i:${paths.length}"/>`);
      });

      svg.innerHTML = paths.join('');
      if (animate) board.classList.remove('is-drawn');
    }

    const revealObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            board.classList.add('is-drawn');
            revealObserver.disconnect();
          });
        }, { threshold: 0.15 })
      : null;

    function redraw(animate = false) {
      drawLinks(animate);
      if (revealObserver && board.classList.contains('is-drawn')) board.classList.add('is-drawn');
    }

    drawLinks(true);
    if (revealObserver) revealObserver.observe(board);
    else board.classList.add('is-drawn');

    window.addEventListener('resize', debounce(() => redraw(false), 160));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => drawLinks(false)).catch(() => {});
    }

    // Keep the connection state conservative when the board changes width.
    if ('ResizeObserver' in window) {
      let lastWidth = board.clientWidth;
      const ro = new ResizeObserver(() => {
        const width = board.clientWidth;
        if (Math.abs(width - lastWidth) > 2) {
          lastWidth = width;
          drawLinks(false);
        }
      });
      ro.observe(board);
    }

    $('#incident-meta')?.setAttribute('data-ready', 'true');
  }

  /* ------------------------------------------------------------------------
     Incident log accordion
     ------------------------------------------------------------------------ */
  function initIncidents() {
    const incidents = $$('.incident');
    if (!incidents.length) return;

    incidents.forEach((incident) => {
      const button = $('.incident__summary', incident);
      const content = $('.incident__content', incident);
      if (!button || !content) return;

      const setState = (open) => {
        incident.classList.toggle('is-open', open);
        button.setAttribute('aria-expanded', String(open));
        if ('inert' in content) content.inert = !open;
      };
      setState(incident.classList.contains('is-open'));

      button.addEventListener('click', () => {
        const open = !incident.classList.contains('is-open');
        setState(open);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Terminal tabs + copy
     ------------------------------------------------------------------------ */
  function initTerminal() {
    const tabs = $$('.terminal-tab');
    const panes = $$('.terminal-pane');
    const copy = $('#terminal-copy');
    const label = copy ? $('.terminal-copy__label', copy) : null;
    if (!tabs.length || !panes.length) return;

    let activePane = 'train';
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        activePane = tab.dataset.pane;
        tabs.forEach((item) => {
          const pressed = item === tab;
          item.classList.toggle('is-active', pressed);
          item.setAttribute('aria-pressed', String(pressed));
        });
        panes.forEach((pane) => pane.classList.toggle('is-active', pane.dataset.pane === activePane));
      });
    });

    copy?.addEventListener('click', async () => {
      const pane = panes.find((item) => item.dataset.pane === activePane);
      if (!pane) return;
      const text = pane.textContent.trim();
      let copied = false;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch (error) {
        copied = false;
      }
      if (!copied) {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try {
          copied = document.execCommand('copy');
        } catch (error) {
          copied = false;
        }
        area.remove();
      }
      if (label) label.textContent = copied ? 'COPIED' : 'PRESS ⌘C';
      copy.classList.toggle('is-copied', copied);
      window.setTimeout(() => {
        if (label) label.textContent = 'COPY';
        copy.classList.remove('is-copied');
      }, 1700);
    });
  }

  /* ------------------------------------------------------------------------
     Lightbox for source records
     ------------------------------------------------------------------------ */
  function initLightbox() {
    const dialog = $('#lightbox');
    const image = $('#lightbox-image');
    const caption = $('#lightbox-caption');
    const close = $('#lightbox-close');
    if (!dialog || !image || !caption) return;

    $$('.record').forEach((record) => {
      record.addEventListener('click', () => {
        image.src = record.dataset.lightbox || '';
        image.alt = record.dataset.caption || '';
        caption.textContent = record.dataset.caption || '';
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      });
    });

    close?.addEventListener('click', () => dialog.close?.());
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close?.();
    });
    dialog.addEventListener('close', () => {
      // Keep the last image loaded for instant reopen, but reset scroll.
      dialog.scrollTop = 0;
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function boot() {
    initScrollChrome();
    initMobileMenu();
    initCursor();
    initReveal();
    initField();
    initTilt();
    initMagnetic();
    initChart();
    initVideo();
    initSequence();
    initMap();
    initIncidents();
    initTerminal();
    initLightbox();
    startLoader();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
