(async function () {
  const app = window.StudyMate;
  const statsNode = document.getElementById('progress-stats');
  try {
    const data = await app.api('/api/progress');
    const items = [
      { key: 'total', label: 'Total tasks', icon: 'T', color: '' },
      { key: 'completed', label: 'Completed', icon: 'C', color: 'teal' },
      { key: 'pending', label: 'Pending', icon: 'P', color: 'gold' },
      { key: 'progress', label: 'Completion rate', icon: '%', color: 'rose', suffix: '%' },
      { key: 'completedToday', label: 'Completed today', icon: 'D', color: 'teal' }
    ];
    statsNode.innerHTML = items.map(item => `<article class="stat-card"><div><p class="stat-label">${item.label}</p><strong class="stat-value">${data.stats[item.key]}${item.suffix || ''}</strong></div><span class="stat-icon ${item.color}">${item.icon}</span></article>`).join('');
    const subjects = document.getElementById('subject-progress');
    subjects.innerHTML = data.subjectProgress.length ? data.subjectProgress.map(item => `<div><div class="subject-row-heading"><span>${app.escapeHtml(item.subject)}</span><span>${item.completed} of ${item.total} &middot; ${item.progress}%</span></div><div class="progress-track" role="progressbar" aria-valuenow="${item.progress}" aria-valuemin="0" aria-valuemax="100" aria-label="${app.escapeHtml(item.subject)} progress"><div class="progress-fill" style="width:${item.progress}%"></div></div></div>`).join('') : '<p class="empty-state">Add a few tasks to see your progress by subject.</p>';
    app.renderChart(document.getElementById('progress-chart'), data.weeklyActivity);
  } catch (error) {
    app.showToast(error.message, 'error');
  }
})();
