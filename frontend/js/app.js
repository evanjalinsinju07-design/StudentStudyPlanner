(function () {
  const navItems = [
    { page: 'dashboard', label: 'Dashboard', href: '/dashboard.html', icon: '<path d="M3 3h7v7H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 14h7v7H3z"/>' },
    { page: 'add-task', label: 'Add task', href: '/add-task.html', icon: '<path d="M12 5v14M5 12h14"/>' },
    { page: 'my-tasks', label: 'My tasks', href: '/my-tasks.html', icon: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>' },
    { page: 'calendar', label: 'Calendar', href: '/calendar.html', icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>' },
    { page: 'progress', label: 'Study progress', href: '/progress.html', icon: '<path d="M4 19V5M4 19h17M8 15l4-5 3 2 5-7"/>' },
    { page: 'subjects', label: 'Subjects', href: '/subjects.html', icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 6h13M8 8v7"/>' },
    { page: 'settings', label: 'Settings', href: '/settings.html', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.8.1 1.7 1.7 0 0 0-.8 1.5v.2h-3.2v-.2a1.7 1.7 0 0 0-2.6-1.4 1.7 1.7 0 0 0-.2.1l-1.6-2.8.1-.1a1.7 1.7 0 0 0-.8-2.8H7v-3.2h.2a1.7 1.7 0 0 0 1.4-2.6l-.1-.2 1.6-2.8.2.1a1.7 1.7 0 0 0 2.6-1.4V4h3.2v.2a1.7 1.7 0 0 0 2.6 1.4l.2-.1 1.6 2.8-.1.2a1.7 1.7 0 0 0 1.4 2.6h.2v3.2h-.2a1.7 1.7 0 0 0-1.4.7z"/>' }
  ];

  async function api(url, options) {
    const requestOptions = Object.assign({ credentials: 'same-origin' }, options || {});
    requestOptions.headers = Object.assign({ 'Content-Type': 'application/json' }, requestOptions.headers || {});
    const response = await fetch(url, requestOptions);
    let payload = {};
    try { payload = await response.json(); } catch {}
    if (response.status === 401) {
      window.location.replace('/');
      throw new Error(payload.error || 'Please sign in to continue.');
    }
    if (!response.ok) throw new Error(payload.error || 'Something went wrong. Please try again.');
    return payload;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function showToast(message, type) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.toggle('error', type === 'error');
    toast.classList.add('visible');
    clearTimeout(showToast.timeoutId);
    showToast.timeoutId = setTimeout(() => toast.classList.remove('visible'), 3200);
  }

  function formatDate(value, options) {
    if (!value) return 'No date';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'No date';
    const formatOptions = Object.assign({ month: 'short', day: 'numeric', year: 'numeric' }, options || {});
    return date.toLocaleDateString(undefined, formatOptions);
  }

  function renderChart(element, rows) {
    if (!element) return;
    const values = rows.map(row => row.count);
    const max = Math.max(...values, 1);
    element.innerHTML = rows.map(row => {
      const height = Math.max(row.count ? Math.round(row.count / max * 100) : 0, row.count ? 8 : 3);
      return `<div class="chart-column" title="${escapeHtml(row.count)} task updates"><span class="chart-value">${row.count}</span><div class="chart-bar-track"><div class="chart-bar" style="height:${height}%"></div></div><span class="chart-label">${escapeHtml(row.label)}</span></div>`;
    }).join('');
  }

  function renderShell() {
    const page = document.body.dataset.page;
    const sidebar = document.getElementById('sidebar');
    const topbar = document.getElementById('topbar');
    if (!sidebar || !topbar) return;
    sidebar.innerHTML = `
      <a class="brand" href="/dashboard.html"><span class="brand-mark">S</span><span>StudyMate</span></a>
      <p class="nav-caption">WORKSPACE</p>
      <ul class="nav-list">${navItems.map(item => `<li><a class="nav-link${item.page === page ? ' active' : ''}" href="${item.href}" aria-label="${item.label}"${item.page === page ? ' aria-current="page"' : ''}><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg><span class="nav-label">${item.label}</span></a></li>`).join('')}</ul>
      <div class="sidebar-bottom"><a class="nav-link logout-link" href="/" aria-label="Logout"><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg><span class="nav-label">Logout</span></a><p class="sidebar-note">A little structure goes a long way.</p></div>`;
    topbar.innerHTML = '<span class="topbar-label">Signed in as</span><div class="user-chip"><span class="avatar" id="user-avatar">S</span><span id="topbar-username">Student</span></div>';
    sidebar.addEventListener('click', async event => {
      const link = event.target.closest('.logout-link');
      if (!link) return;
      event.preventDefault();
      try { await api('/api/auth/logout', { method: 'POST' }); }
      finally { window.location.replace('/'); }
    });
  }

  window.StudyMate = { api, escapeHtml, showToast, formatDate, renderChart };
  renderShell();
  api('/api/auth/profile').then(profile => {
    const label = document.getElementById('topbar-username');
    const avatar = document.getElementById('user-avatar');
    if (label) label.textContent = profile.username;
    if (avatar) avatar.textContent = profile.username.slice(0, 1);
  }).catch(() => {});
})();
