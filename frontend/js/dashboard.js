(async function () {
  const app = window.StudyMate;
  const statsNode = document.getElementById('dashboard-stats');
  const statItems = [
    { key: 'total', label: 'Total tasks', icon: 'T', color: '' },
    { key: 'completed', label: 'Completed', icon: 'C', color: 'teal' },
    { key: 'pending', label: 'Pending', icon: 'P', color: 'gold' },
    { key: 'today', label: "Due today", icon: 'D', color: 'rose' }
  ];
  try {
    const data = await app.api('/api/dashboard');
    document.getElementById('welcome-copy').textContent = `Welcome back, ${data.username}. Here's what your week looks like.`;
    statsNode.innerHTML = statItems.map(item => `<article class="stat-card"><div><p class="stat-label">${item.label}</p><strong class="stat-value">${data.stats[item.key]}</strong></div><span class="stat-icon ${item.color}">${item.icon}</span></article>`).join('');
    const percent = data.stats.progress;
    document.getElementById('dashboard-percent').textContent = `${percent}%`;
    document.getElementById('dashboard-ring').style.background = `conic-gradient(#a99bc2 ${percent * 3.6}deg, #303b55 ${percent * 3.6}deg)`;
    document.getElementById('progress-caption').textContent = `${data.stats.completed} of ${data.stats.total} tasks complete. Keep your momentum going.`;
    app.renderChart(document.getElementById('weekly-chart'), data.weeklyActivity);
    const today = document.getElementById('today-list');
    today.innerHTML = data.todayTasks.length ? data.todayTasks.map(task => `<div class="compact-row"><div class="compact-main"><span class="compact-title">${app.escapeHtml(task.title)}</span><span class="compact-subtitle">${app.escapeHtml(task.subject)} &middot; ${app.formatDate(task.dueDate, { hour: 'numeric', minute: '2-digit' })}</span></div><span class="pill ${task.status}">${app.escapeHtml(task.status)}</span></div>`).join('') : '<p class="empty-state">No study tasks scheduled for today.</p>';
    const upcoming = document.getElementById('upcoming-list');
    upcoming.innerHTML = data.upcoming.length ? data.upcoming.map(task => `<div class="compact-row"><div class="compact-main"><span class="compact-title">${app.escapeHtml(task.title)}</span><span class="compact-subtitle">${app.escapeHtml(task.subject)} &middot; ${app.formatDate(task.dueDate, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></div><span class="pill ${task.priority}">${app.escapeHtml(task.priority)}</span></div>`).join('') : '<p class="empty-state">No upcoming deadlines. Enjoy the breathing room.</p>';
    const recent = document.getElementById('recent-list');
    recent.innerHTML = data.recent.length ? data.recent.map(task => `<div class="compact-row"><div class="compact-main"><span class="compact-title">${app.escapeHtml(task.title)}</span><span class="compact-subtitle">${app.escapeHtml(task.subject)}</span></div><span class="pill ${task.status}">${app.escapeHtml(task.status)}</span></div>`).join('') : '<p class="empty-state">Your recent tasks will appear here.</p>';
  } catch (error) {
    if (error.message) app.showToast(error.message, 'error');
  }
})();
