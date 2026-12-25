/* HPX labs download site, no dependencies */
(() => {
  'use strict';
  const REPO = 'hphuc193/hpx-labs';
  const releasesUrl = `https://github.com/${REPO}/releases`;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const theme = () => root.getAttribute('data-theme');
  const onTheme = [];

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* ---- theme, nav ---- */
  $('#theme-toggle').addEventListener('click', () => {
    const next = theme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('hpx_web_theme', next); } catch (e) {}
    onTheme.forEach((fn) => fn());
  });
  onTheme.push(() => $('meta[name="theme-color"]').setAttribute('content', theme() === 'dark' ? '#0f1113' : '#f5f6f7'));
  onTheme[0]();

  const nav = $('#navbar');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const links = $('#nav-links');
  const setMenu = (open) => { links.classList.toggle('open', open); $('#menu-btn').setAttribute('aria-expanded', String(open)); };
  $('#menu-btn').addEventListener('click', () => setMenu(!links.classList.contains('open')));
  links.addEventListener('click', () => setMenu(false));
  addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));
  const spy = new IntersectionObserver((es) => es.forEach((en) => {
    const a = $(`#nav-links a[href="#${en.target.id}"]`);
    if (a) a.classList.toggle('active', en.isIntersecting);
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach((s) => spy.observe(s));

  /* ---- converter ---- */
  const KIND = { DOCX: 'docx', PDF: 'pdf', XLSX: 'xlsx', PPTX: 'any', MD: 'any', CSV: 'xlsx', JPG: 'img' };
  const MAP = {
    'DOCX>PDF': ['Word sang PDF', 'Giữ phông chữ, bảng và ảnh. Dùng Microsoft Office nếu máy có cài, không có thì dùng bộ dựng trang tích hợp.'],
    'DOCX>XLSX': ['Word sang Excel', 'Lấy mọi bảng trong tài liệu, mỗi bảng một sheet. Số được nhận là số để tính toán tiếp.'],
    'DOCX>MD': ['Word sang Markdown, HTML, TXT', 'Xuất tiêu đề, danh sách và bảng thành nội dung sạch cho web hoặc ghi chú.'],
    'PDF>DOCX': ['PDF sang Word', 'Dựng lại đoạn văn, bảng và ảnh thành tệp .docx sửa được. Bản scan cần đọc chữ OCR trước.'],
    'PDF>XLSX': ['PDF sang Excel', 'Nhận diện bảng trong từng trang. Chọn mỗi trang một sheet hoặc gộp tất cả.'],
    'PDF>PPTX': ['PDF sang PowerPoint', 'Mỗi trang PDF thành một slide dạng ảnh, giữ đúng hình thức để trình chiếu.'],
    'PDF>JPG': ['PDF sang ảnh', 'Xuất từng trang thành ảnh, chọn độ nét và trang cần lấy.'],
    'XLSX>PDF': ['Excel sang PDF', 'Tự co cột vừa trang, chọn giấy dọc hoặc ngang.'],
    'XLSX>DOCX': ['Excel sang Word', 'Mỗi sheet thành một bảng có định dạng trong tài liệu Word.'],
    'XLSX>CSV': ['Đổi định dạng bảng tính', 'Xuất CSV hoặc JSON, chọn sheet và ký tự ngăn cách. Tiếng Việt mở đúng trong Excel.'],
    'CSV>XLSX': ['Đổi định dạng bảng tính', 'Tự nhận bảng mã và ký tự ngăn cách, lưu thành sổ tính Excel.'],
    'CSV>PDF': ['Excel sang PDF', 'Công cụ Excel sang PDF nhận cả tệp CSV.'],
    'CSV>DOCX': ['Excel sang Word', 'Công cụ Excel sang Word nhận cả tệp CSV.'],
    'PPTX>PDF': ['PowerPoint sang PDF', 'Cần có Microsoft PowerPoint trên máy.'],
    'MD>DOCX': ['Markdown, TXT sang Word', 'Biến ghi chú thành tài liệu có tiêu đề, danh sách và bảng.'],
    'MD>PDF': ['Markdown, TXT sang PDF', 'Biến ghi chú thành trang in gọn gàng.'],
    'JPG>PDF': ['Ảnh sang PDF', 'Gộp nhiều ảnh theo thứ tự bạn kéo thả, chọn khổ giấy và lề.'],
    'JPG>DOCX': ['Đọc chữ trong ảnh (OCR)', 'Nhận dạng chữ bằng OCR của Windows rồi lưu thành Word hoặc TXT.']
  };
  let from = 'DOCX', to = 'PDF';
  function drawFiles(box, cur, enabled, pick) {
    box.innerHTML = '';
    Object.keys(KIND).forEach((k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'file';
      b.style.setProperty('--c', `var(--${KIND[k]})`);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(k === cur));
      b.tabIndex = k === cur ? 0 : -1;
      b.disabled = !enabled(k);
      b.innerHTML = `<span>${k}</span>`;
      b.addEventListener('click', () => pick(k));
      box.appendChild(b);
    });
  }
  function drawConv(focusBox) {
    if (!MAP[`${from}>${to}`]) to = Object.keys(MAP).find((m) => m.startsWith(`${from}>`)).split('>')[1];
    drawFiles($('#from'), from, () => true, (k) => { from = k; drawConv('#from'); });
    drawFiles($('#to'), to, (k) => !!MAP[`${from}>${k}`], (k) => { to = k; drawConv('#to'); });
    const [name, desc] = MAP[`${from}>${to}`];
    $('#conv-name').textContent = name;
    $('#conv-desc').textContent = desc;
    $('#swap').disabled = !MAP[`${to}>${from}`];
    $('#swap').style.opacity = $('#swap').disabled ? 0.4 : 1;
    if (focusBox) $(`${focusBox} [aria-checked="true"]`).focus({ preventScroll: true });
  }
  drawConv();
  $('#swap').addEventListener('click', () => { [from, to] = [to, from]; $('#swap').classList.toggle('on'); drawConv(); });
  ['#from', '#to'].forEach((sel) => $(sel).addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const all = $$('.file:not(:disabled)', $(sel));
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length].click();
  }));

  /* ---- screens ---- */
  const ALT = {
    word: 'Màn hình Word sang PDF với bản xem trước hợp đồng ở bên phải',
    excel: 'Màn hình Làm sạch Excel với bảng dữ liệu sau khi xóa dòng trùng',
    pdf: 'Màn hình sắp xếp trang PDF bằng ảnh thu nhỏ',
    image: 'Màn hình nén ảnh với thanh trượt so sánh trước và sau',
    home: 'Trang chủ ứng dụng với vùng thả tệp thông minh'
  };
  const img = $('#shot-img');
  const tabs = $$('[data-shot]');
  let shot = 'word';
  function showShot(key) {
    shot = key;
    tabs.forEach((t) => { const on = t.dataset.shot === key; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const src = `./assets/${key}-${theme()}.webp`;
    if (img.getAttribute('src') === src) return;
    const next = new Image();
    next.onload = () => {
      if (shot !== key) return;
      img.classList.add('out');
      setTimeout(() => { img.src = src; img.alt = ALT[key]; img.classList.remove('out'); }, still ? 0 : 160);
    };
    next.src = src;
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => showShot(t.dataset.shot));
    t.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const n = tabs[(i + step + tabs.length) % tabs.length];
      n.click();
      n.focus();
    });
  });
  onTheme.push(() => showShot(shot));
  showShot('word');

  /* ---- tool list ---- */
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const tools = $('#tools');
  const more = $('#tools-more');
  let expanded = false;
  const items = $$('li', tools).map((li) => [li, plain(li.textContent)]);
  const setShort = () => tools.classList.toggle('short', !expanded && !$('#tool-q').value.trim());
  more.hidden = false;
  setShort();
  more.addEventListener('click', () => {
    expanded = !expanded;
    more.setAttribute('aria-expanded', String(expanded));
    more.textContent = expanded ? 'Thu gọn' : 'Xem đủ 106 công cụ';
    setShort();
    if (!expanded) $('#cong-cu').scrollIntoView();
  });
  $('#tool-q').addEventListener('input', (e) => {
    const words = plain(e.target.value).split(/\s+/).filter(Boolean);
    let n = 0;
    items.forEach(([li, text]) => { const ok = words.every((w) => text.includes(w)); li.hidden = !ok; n += ok; });
    $$('.group', tools).forEach((g) => { g.hidden = !$('li:not([hidden])', g); });
    $('#tool-none').hidden = n > 0;
    more.hidden = words.length > 0;
    setShort();
  });

  /* ---- update demo ---- */
  const ub = $('#upd-btn');
  const setUpd = (label, text, fill, cls) => {
    $('#upd-label').textContent = label;
    $('#upd-text').textContent = text;
    $('#upd-fill').style.transform = `scaleX(${fill})`;
    ub.className = `upd-btn ${cls}`;
    ub.disabled = cls !== 'ready';
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let playing = false;
  const ready = () => setUpd('Khởi động lại để cập nhật', 'Bản mới đã sẵn sàng. Bấm nút để thử.', 1, 'ready');
  async function download() {
    if (still) return ready();
    setUpd('Đang kiểm tra', 'Đang hỏi GitHub xem có bản mới không', 0, 'busy');
    await wait(1100);
    for (let p = 0; p <= 100; p += 10) { setUpd(`Đang tải ${p}%`, 'Tải ở chế độ nền, bạn vẫn dùng app bình thường', p / 100, 'busy'); await wait(170); }
    ready();
  }
  ub.addEventListener('click', async () => {
    setUpd('Đang khởi động lại', 'App đóng, cài bản mới rồi tự mở lại', 1, 'busy');
    await wait(1900);
    setUpd('Đã cập nhật', 'Xong. Cài đặt và lịch sử của bạn vẫn còn nguyên.', 1, '');
    await wait(3200);
    download();
  });
  new IntersectionObserver((es) => { if (es[0].isIntersecting && !playing) { playing = true; download(); } }, { threshold: 0.4 }).observe($('#upd'));

  /* ---- copy ---- */
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); toast('Đã sao chép lệnh'); }
    catch (e) { toast('Không sao chép được, hãy chọn và chép thủ công'); }
  }));

  /* ---- particles: a page icon that reshapes between DOCX, PDF and XLSX ---- */
  const canvas = $('#particles');
  const ctx = canvas.getContext('2d');
  const hero = canvas.parentElement;
  const picks = $$('[data-shape]');
  const VARS = ['--docx', '--pdf', '--xlsx'];
  let w = 0, h = 0, pts = [], shapes = [], shape = 0, raf = 0, visible = true, held = false, colors = [];
  const mouse = { x: -9999, y: -9999 };

  // Draw each icon off screen and keep the filled pixels as targets
  function sample(kind, count) {
    const W = 300, H = 380;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.lineWidth = 7; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(12, 12); g.lineTo(200, 12); g.lineTo(288, 100); g.lineTo(288, 368); g.lineTo(12, 368); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(200, 12); g.lineTo(200, 100); g.lineTo(288, 100); g.stroke();
    g.font = '700 62px "Be Vietnam Pro", "Segoe UI", sans-serif'; g.textAlign = 'center';
    g.fillText(['DOCX', 'PDF', 'XLSX'][kind], 150, 340);
    g.lineWidth = 6;
    const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    if (kind === 0) [130, 162, 194, 226].forEach((y, i) => line(48, y, i === 3 ? 170 : 252, y));
    if (kind === 1) { g.strokeRect(48, 126, 92, 100); line(164, 130, 252, 130); line(164, 162, 252, 162); line(164, 194, 252, 194); line(164, 226, 220, 226); g.beginPath(); g.moveTo(52, 214); g.lineTo(84, 172); g.lineTo(106, 198); g.lineTo(136, 164); g.stroke(); }
    if (kind === 2) { g.strokeRect(48, 126, 204, 116); [165, 203].forEach((y) => line(48, y, 252, y)); [116, 184].forEach((x) => line(x, 126, x, 242)); }
    const d = g.getImageData(0, 0, W, H).data;
    const on = [];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 128) on.push([x / W - 0.5, y / H - 0.5]);
    for (let i = on.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [on[i], on[j]] = [on[j], on[i]]; }
    return Array.from({ length: count }, (_, i) => on[i % on.length]);
  }
  const readColors = () => { const cs = getComputedStyle(root); colors = VARS.map((v) => cs.getPropertyValue(v).trim()); };

  function place() {
    const narrow = w <= 800;
    const size = narrow ? Math.min(250, w * 0.62) : Math.min(430, h * 0.7, w * 0.32);
    const wrap = $('.hero-in').getBoundingClientRect();
    const hr = hero.getBoundingClientRect();
    const pick = $('.shape-pick').getBoundingClientRect();
    const cx = narrow ? w / 2 : pick.left - hr.left + pick.width / 2;
    const cy = narrow ? pick.top - hr.top - size / 2 - 26 : (pick.top - hr.top - 20 + (wrap.top - hr.top)) / 2 + 14;
    pts.forEach((p, i) => {
      if (p.free) return;
      const [x, y] = shapes[shape][i];
      p.tx = cx + x * size * 0.79;
      p.ty = cy + y * size;
    });
  }
  function resize() {
    const r = hero.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = w <= 800 ? 1300 : 2600, dust = w <= 800 ? 24 : 70;
    if (pts.length !== n + dust) {
      shapes = [0, 1, 2].map((k) => sample(k, n));
      pts = Array.from({ length: n + dust }, (_, i) => ({
        x: Math.random() * w, y: Math.random() * h, vx: 0, vy: 0, tx: 0, ty: 0, free: i >= n,
        dx: (Math.random() - 0.5) * 0.35, dy: (Math.random() - 0.5) * 0.35, s: i >= n ? 1.6 + Math.random() : 1.1 + Math.random() * 1.1, k: 0.02 + Math.random() * 0.035
      }));
    }
    place();
    if (still) { pts.forEach((p) => { if (!p.free) { p.x = p.tx; p.y = p.ty; } }); draw(); }
  }
  function step() {
    const R = 86;
    for (const p of pts) {
      if (p.free) {
        p.vx += (p.dx - p.vx) * 0.04; p.vy += (p.dy - p.vy) * 0.04;
        if (p.x < 0) p.x = w; else if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; else if (p.y > h) p.y = 0;
      } else {
        p.vx = (p.vx + (p.tx - p.x) * p.k) * 0.84;
        p.vy = (p.vy + (p.ty - p.y) * p.k) * 0.84;
      }
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < R * R && d2 > 0.01) { const d = Math.sqrt(d2), f = (1 - d / R) * 3.2; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
      p.x += p.vx; p.y += p.vy;
    }
  }
  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = colors[shape];
    for (const p of pts) if (!p.free) ctx.fillRect(p.x, p.y, p.s, p.s);
    pts.filter((p) => p.free).forEach((p, i) => { ctx.fillStyle = colors[i % 3]; ctx.globalAlpha = 0.5; ctx.fillRect(p.x, p.y, p.s, p.s); });
    ctx.globalAlpha = 1;
  }
  // Fixed 60 Hz steps, so slow and fast screens show the same motion
  let last = 0;
  const loop = (t) => {
    const n = Math.max(1, Math.min(12, Math.round((t - last) / 16.7)));
    last = t;
    for (let i = 0; i < n; i++) step();
    draw();
    raf = requestAnimationFrame(loop);
  };
  const sync = () => {
    const run = visible && !document.hidden && !still;
    if (run && !raf) raf = requestAnimationFrame(loop);
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  function setShape(i) {
    shape = i;
    picks.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    place();
    if (still) resize();
  }
  picks.forEach((b, i) => b.addEventListener('click', () => { held = true; setShape(i); }));
  hero.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  hero.addEventListener('pointerdown', (e) => {
    if (still || e.target.closest('a, button')) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (const p of pts) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1; if (d < 240) { const f = (1 - d / 240) * 20; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } }
  });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  onTheme.push(() => { readColors(); if (still) draw(); });
  readColors();
  resize();
  sync();
  document.fonts?.ready.then(() => { pts = []; resize(); });
  if (!still) setInterval(() => { if (!held && visible && !document.hidden) setShape((shape + 1) % 3); }, 4200);

  /* ---- latest release ---- */
  const href = (id, url) => document.getElementById(id)?.setAttribute('href', url);
  const text = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  const mb = (b) => `${Math.round(b / 1048576)} MB`;
  if (!/Windows/i.test(navigator.userAgent)) text('meta-os', 'App chỉ chạy trên Windows 10 và 11, 64-bit. Hãy mở trang này trên máy Windows để cài.');
  fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => {
      const find = (re) => (d.assets || []).find((a) => re.test(a.name));
      const setup = find(/setup.*\.exe$/i), zip = find(/portable.*\.zip$/i), sha = find(/sha256/i);
      if (setup) {
        href('btn-download-installer', setup.browser_download_url);
        href('card-installer-link', setup.browser_download_url);
        text('hero-size', mb(setup.size));
        text('installer-size', mb(setup.size));
        text('installer-filename', setup.name);
      }
      if (zip) {
        href('btn-download-portable', zip.browser_download_url);
        href('card-portable-link', zip.browser_download_url);
        text('portable-size', mb(zip.size));
        text('portable-filename', zip.name);
      }
      if (sha) href('btn-sha256', sha.browser_download_url);
      if (d.tag_name) text('repo-config-note', `Phiên bản ${d.tag_name.replace(/^v/, '')}, phát hành ngày ${new Date(d.published_at).toLocaleDateString('vi-VN')}. Miễn phí, mã nguồn mở.`);
    })
    .catch(() => ['btn-download-installer', 'btn-download-portable', 'card-installer-link', 'card-portable-link', 'btn-sha256'].forEach((id) => href(id, releasesUrl)));
})();
