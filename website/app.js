// Cấu hình tên tài khoản và repository GitHub của bạn tại đây khi phát hành:
const GITHUB_OWNER = 'hphuc193';
const GITHUB_REPO = 'hpx-labs';
const FALLBACK_VERSION = 'v1.4.1';

const repoUrl = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
const releasesUrl = `${repoUrl}/releases`;
const latestReleasePage = `${repoUrl}/releases/latest`;

// Theme switcher
const rootEl = document.documentElement;
const themeBtn = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');

function applyTheme(theme) {
  rootEl.setAttribute('data-theme', theme);
  localStorage.setItem('hpx_web_theme', theme);
  if (themeIcon) themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
}

applyTheme(localStorage.getItem('hpx_web_theme') || 'dark');

if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const cur = rootEl.getAttribute('data-theme') || 'dark';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });
}

function setHref(id, url) {
  const el = document.getElementById(id);
  if (el) el.setAttribute('href', url);
}

function setText(id, txt) {
  const el = document.getElementById(id);
  if (el) el.textContent = txt;
}

// Populate default fallback URLs immediately
setHref('btn-github-repo', repoUrl);
setHref('btn-download-installer', latestReleasePage);
setHref('btn-download-portable', latestReleasePage);
setHref('card-installer-link', latestReleasePage);
setHref('card-portable-link', latestReleasePage);
setHref('btn-sha256', latestReleasePage);

function formatMB(bytes) {
  if (!bytes) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function hydrateLatestRelease() {
  if (!GITHUB_OWNER || GITHUB_OWNER === 'YOUR_GITHUB_USERNAME') {
    setText('repo-config-note', `Cập nhật GITHUB_OWNER trong website/app.js để tự động lấy link tải từ GitHub Releases`);
    return;
  }

  try {
    const resp = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();

    const tag = data.tag_name || FALLBACK_VERSION;
    const assets = Array.isArray(data.assets) ? data.assets : [];

    const installer = assets.find((a) => /nsis.*\.exe$/i.test(a.name) || /setup.*\.exe$/i.test(a.name) || /\.exe$/i.test(a.name));
    const portable = assets.find((a) => /portable.*\.zip$/i.test(a.name) || /\.zip$/i.test(a.name));
    const shaFile = assets.find((a) => /sha256/i.test(a.name));

    setText('release-version-label', `Phiên bản ${tag} • Windows 10 / 11 (x64)`);

    if (installer) {
      setHref('btn-download-installer', installer.browser_download_url);
      setHref('card-installer-link', installer.browser_download_url);
      setText('installer-filename', installer.name);
      setText('meta-size', `Installer: ${formatMB(installer.size)}${portable ? ` • Portable: ${formatMB(portable.size)}` : ''}`);
    } else {
      setHref('btn-download-installer', data.html_url || releasesUrl);
      setHref('card-installer-link', data.html_url || releasesUrl);
    }

    if (portable) {
      setHref('btn-download-portable', portable.browser_download_url);
      setHref('card-portable-link', portable.browser_download_url);
      setText('portable-filename', portable.name);
    }

    if (shaFile) {
      setHref('btn-sha256', shaFile.browser_download_url);
    }

    setText('repo-config-note', `Phát hành chính thức: ${tag}`);
  } catch (err) {
    setHref('btn-download-installer', releasesUrl);
    setHref('btn-download-portable', releasesUrl);
  }
}

hydrateLatestRelease();
