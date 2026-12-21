/* HPX labs — download site interactions (no dependencies) */
(() => {
  'use strict';

  // Repository used to resolve the latest release assets
  const GITHUB_OWNER = 'hphuc193';
  const GITHUB_REPO = 'hpx-labs';

  const repoUrl = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
  const releasesUrl = `${repoUrl}/releases`;
  const latestReleasePage = `${releasesUrl}/latest`;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  root.classList.add('js');

  /* ------------------------------------------------------------------ toast */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* ------------------------------------------------------------------ theme */
  const themeListeners = [];
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('hpx_web_theme', theme); } catch (e) {}
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#07070a' : '#fbfbfd');
    themeListeners.forEach((fn) => fn(theme));
  }
  $('#theme-toggle')?.addEventListener('click', () => {
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  /* ------------------------------------------------- navbar, progress, menu */
  const navbar = $('#navbar');
  const progressBar = $('#scroll-progress-bar');
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      navbar?.classList.toggle('scrolled', y > 8);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar) progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const menuBtn = $('#menu-btn');
  const navLinks = $('#nav-links');
  function setMenu(open) {
    navLinks?.classList.toggle('open', open);
    menuBtn?.setAttribute('aria-expanded', String(open));
  }
  menuBtn?.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
  $$('#nav-links a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

  // Highlight the nav link for the section in view
  const sectionLinks = new Map($$('#nav-links a').map((a) => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            sectionLinks.forEach((a) => a.classList.remove('active'));
            sectionLinks.get(en.target.id)?.classList.add('active');
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    sectionLinks.forEach((_, id) => { const s = document.getElementById(id); if (s) so.observe(s); });
  }

  /* --------------------------------------------------------- reveal on view */
  const revealEls = $$('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const ro = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            ro.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => ro.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------------------------------------------------------- stat counters */
  function animateCount(el) {
    const target = Number(el.dataset.count || 0);
    const suffix = el.dataset.suffix || '';
    if (reduceMotion || target === 0) { el.textContent = target + suffix; return; }
    const dur = 1400;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const counters = $$('[data-count]');
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { animateCount(en.target); co.unobserve(en.target); } });
    }, { threshold: 0.6 });
    counters.forEach((el) => co.observe(el));
  } else counters.forEach(animateCount);

  /* ----------------------------------------------------- spotlight on cards */
  if (finePointer) {
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest?.('.spotlight');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--x', `${e.clientX - r.left}px`);
      card.style.setProperty('--y', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  /* ----------------------------------------------------- 3D tilt on windows */
  if (finePointer && !reduceMotion) {
    $$('.tilt').forEach((el) => {
      const max = el.classList.contains('small') ? 7 : 5;
      let raf = 0;
      el.addEventListener('pointermove', (e) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const r = el.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          el.style.transition = 'transform 0.12s ease-out';
          el.style.transform = `rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateZ(0)`;
          el.style.setProperty('--mx', `${px * 100}%`);
          el.style.setProperty('--my', `${py * 100}%`);
        });
      });
      el.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf);
        el.style.transition = '';
        el.style.transform = '';
      });
    });

    // Magnetic buttons
    $$('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        btn.style.transform = `translate(${dx * 0.18}px, ${dy * 0.28}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });

    // Soft glow that follows the cursor across the page
    const glow = document.createElement('div');
    glow.className = 'cursor-glow';
    glow.setAttribute('aria-hidden', 'true');
    document.body.appendChild(glow);
    let gx = innerWidth / 2, gy = innerHeight / 3, tx = gx, ty = gy;
    window.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function follow() {
      gx += (tx - gx) * 0.12;
      gy += (ty - gy) * 0.12;
      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      requestAnimationFrame(follow);
    })();
  }

  /* --------------------------------------------------------- showcase tabs */
  const shots = {
    home: ['./assets/screen-home.webp', 'Giao diện trang chủ HPX labs với Thả tệp thông minh và công cụ yêu thích'],
    pdf: ['./assets/screen-pdf.webp', 'Sắp xếp trang PDF bằng ảnh thu nhỏ kéo thả'],
    settings: ['./assets/screen-settings.webp', 'Cài đặt với kiểm tra hệ thống thực tế: Python, FFmpeg và các thư viện']
  };
  const shotImg = $('#shot-img');
  const tabs = $$('.showcase-tabs [role="tab"]');
  let shotIdx = 0;
  let autoTimer;
  function showShot(key, user) {
    if (!shotImg || !shots[key]) return;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.shot === key)));
    shotIdx = Object.keys(shots).indexOf(key);
    if (shotImg.getAttribute('src') === shots[key][0]) return;
    shotImg.classList.add('swap');
    const pre = new Image();
    pre.src = shots[key][0];
    pre.onload = () => setTimeout(() => {
      shotImg.src = shots[key][0];
      shotImg.alt = shots[key][1];
      shotImg.classList.remove('swap');
    }, 180);
    if (user) clearInterval(autoTimer);
  }
  tabs.forEach((t) => t.addEventListener('click', () => showShot(t.dataset.shot, true)));
  Object.values(shots).forEach(([src]) => { const i = new Image(); i.src = src; });
  if (!reduceMotion) {
    autoTimer = setInterval(() => {
      if (document.hidden) return;
      const keys = Object.keys(shots);
      showShot(keys[(shotIdx + 1) % keys.length], false);
    }, 6000);
  }

  /* ------------------------------------------------------------ copy button */
  $$('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = $(btn.dataset.copy)?.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        const old = btn.textContent;
        btn.textContent = 'Đã chép ✓';
        setTimeout(() => (btn.textContent = old), 1600);
        toast('Đã sao chép lệnh vào bộ nhớ tạm');
      } catch (e) {
        toast('Không sao chép được — hãy chọn và sao chép thủ công');
      }
    });
  });

  /* ============================================================ PARTICLES
     Tiny drifting particles that are pushed away from the cursor, link to
     their neighbours and to the pointer, and burst outward on click. */
  const canvas = $('#particles');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.parentElement;
    let w = 0, h = 0, dpr = 1;
    let particles = [];
    let color = '200, 210, 255';
    let running = false;
    let visible = true;
    const mouse = { x: -9999, y: -9999, active: false };
    const LINK = 110;
    const MOUSE_R = 150;

    const readColor = () => {
      color = getComputedStyle(root).getPropertyValue('--particle').trim() || color;
    };
    readColor();
    themeListeners.push(() => { readColor(); if (!running) drawFrame(); });

    function makeParticle(x, y) {
      const speed = 0.12 + Math.random() * 0.28;
      const ang = Math.random() * Math.PI * 2;
      return {
        x: x ?? Math.random() * w,
        y: y ?? Math.random() * h,
        bvx: Math.cos(ang) * speed,
        bvy: Math.sin(ang) * speed,
        vx: 0,
        vy: 0,
        r: Math.random() < 0.12 ? 1.6 + Math.random() * 1.2 : 0.6 + Math.random() * 1.1,
        a: 0.25 + Math.random() * 0.55,
        tw: Math.random() * Math.PI * 2
      };
    }

    function resize() {
      const rect = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(170, Math.max(50, (w * h) / 8500)) * (w < 700 ? 0.6 : 1));
      if (particles.length > target) particles.length = target;
      while (particles.length < target) particles.push(makeParticle());
      particles.forEach((p) => { if (p.x > w) p.x = Math.random() * w; if (p.y > h) p.y = Math.random() * h; });
      if (!running) drawFrame();
    }

    function step() {
      for (const p of particles) {
        // pointer repulsion
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < MOUSE_R * MOUSE_R && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / MOUSE_R) * 0.9;
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
          }
        }
        p.vx *= 0.93;
        p.vy *= 0.93;
        p.x += p.bvx + p.vx;
        p.y += p.bvy + p.vy;
        p.tw += 0.02;
        // wrap around edges
        if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; else if (p.y > h + 10) p.y = -10;
      }
    }

    function drawFrame() {
      ctx.clearRect(0, 0, w, h);
      const n = particles.length;
      // neighbour links
      ctx.lineWidth = 0.6;
      for (let i = 0; i < n; i++) {
        const a = particles[i];
        for (let j = i + 1; j < n; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          if (dx > LINK || dx < -LINK) continue;
          const dy = a.y - b.y;
          if (dy > LINK || dy < -LINK) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK * LINK) {
            const o = (1 - Math.sqrt(d2) / LINK) * 0.16;
            ctx.strokeStyle = `rgba(${color}, ${o})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      // links to the pointer
      if (mouse.active) {
        ctx.lineWidth = 0.8;
        const R = MOUSE_R * 1.25;
        for (const p of particles) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const o = (1 - Math.sqrt(d2) / R) * 0.45;
            ctx.strokeStyle = `rgba(${color}, ${o})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }
      // dots
      for (const p of particles) {
        const alpha = p.a * (0.75 + Math.sin(p.tw) * 0.25);
        ctx.fillStyle = `rgba(${color}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        if (p.r > 1.6) {
          ctx.fillStyle = `rgba(${color}, ${alpha * 0.12})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function loop() {
      if (!running) return;
      step();
      drawFrame();
      requestAnimationFrame(loop);
    }
    function start() {
      if (running || reduceMotion || !visible || document.hidden) return;
      running = true;
      requestAnimationFrame(loop);
    }
    function stop() { running = false; }

    window.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      mouse.active = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      mouse.x = x;
      mouse.y = y;
    }, { passive: true });
    document.addEventListener('pointerleave', () => { mouse.active = false; });
    hero.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button, .showcase')) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      // shockwave on existing particles
      for (const p of particles) {
        const dx = p.x - x, dy = p.y - y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 260) { const f = (1 - d / 260) * 9; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
      }
      // a few new sparks that replace the oldest particles
      for (let i = 0; i < 8; i++) {
        const sp = makeParticle(x, y);
        const ang = Math.random() * Math.PI * 2;
        sp.vx = Math.cos(ang) * (3 + Math.random() * 4);
        sp.vy = Math.sin(ang) * (3 + Math.random() * 4);
        sp.a = 0.9;
        particles.shift();
        particles.push(sp);
      }
      if (!running) drawFrame();
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible ? start() : stop(); }).observe(hero);
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
    resize();
    start();
  }

  /* =========================================================== RELEASES */
  function setHref(id, url) { const el = document.getElementById(id); if (el) el.setAttribute('href', url); }
  function setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  const formatMB = (bytes) => (bytes ? `${(bytes / 1048576).toFixed(0)} MB` : '');

  setHref('nav-github', repoUrl);
  setHref('btn-github-repo', repoUrl);
  setHref('btn-all-releases', releasesUrl);
  setHref('footer-releases', releasesUrl);
  setHref('footer-issues', `${repoUrl}/issues`);
  setHref('footer-changelog', `${repoUrl}/blob/main/CHANGELOG.md`);
  ['btn-download-installer', 'btn-download-portable', 'card-installer-link', 'card-portable-link', 'btn-sha256'].forEach((id) =>
    setHref(id, latestReleasePage)
  );

  // Not Windows? Say so on the primary button, but keep the link working.
  const ua = navigator.userAgent || '';
  if (!/Windows/i.test(ua)) {
    setText('meta-os', /Mac|iPhone|iPad|Android|Linux/i.test(ua)
      ? 'Hiện chỉ hỗ trợ Windows 10 / 11 · 64-bit'
      : 'Windows 10 / 11 · 64-bit');
  }

  async function hydrateRelease() {
    try {
      const resp = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const tag = data.tag_name || '';
      const assets = Array.isArray(data.assets) ? data.assets : [];
      const installer = assets.find((a) => /setup.*\.exe$/i.test(a.name)) || assets.find((a) => /\.exe$/i.test(a.name));
      const portable = assets.find((a) => /portable.*\.zip$/i.test(a.name)) || assets.find((a) => /\.zip$/i.test(a.name));
      const sha = assets.find((a) => /sha256/i.test(a.name));

      if (installer) {
        ['btn-download-installer', 'card-installer-link'].forEach((id) => setHref(id, installer.browser_download_url));
        setText('installer-filename', installer.name);
        setText('installer-size', formatMB(installer.size));
        setText('hero-size', `${tag} · ${formatMB(installer.size)}`);
      }
      if (portable) {
        ['btn-download-portable', 'card-portable-link'].forEach((id) => setHref(id, portable.browser_download_url));
        setText('portable-filename', portable.name);
        setText('portable-size', formatMB(portable.size));
      }
      if (sha) setHref('btn-sha256', sha.browser_download_url);
      if (tag) setText('repo-config-note', `Bản phát hành mới nhất: ${tag}`);
    } catch (e) {
      ['btn-download-installer', 'btn-download-portable', 'card-installer-link', 'card-portable-link'].forEach((id) =>
        setHref(id, releasesUrl)
      );
    }
  }

  async function hydrateStars() {
    try {
      const r = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`, {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!r.ok) return;
      const d = await r.json();
      const el = $('#gh-stars');
      if (el && typeof d.stargazers_count === 'number' && d.stargazers_count > 0) {
        const n = d.stargazers_count;
        el.textContent = n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
        el.hidden = false;
      }
    } catch (e) {}
  }

  hydrateRelease();
  hydrateStars();
})();
