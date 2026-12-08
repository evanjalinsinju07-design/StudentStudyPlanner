(async function () {
  const app = window.StudyMate;
  const grid = document.getElementById('calendar-days');
  const monthHeading = document.getElementById('calendar-month');
  const selectedHeading = document.getElementById('selected-date-heading');
  const selectedCaption = document.getElementById('selected-date-caption');
  const taskList = document.getElementById('calendar-task-list');
  let tasks = [];
  const now = new Date();
  let month = new Date(now.getFullYear(), now.getMonth(), 1);
  let selectedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function taskDateKey(task) {
    return dateKey(new Date(task.dueDate));
  }

  function showSelectedDate() {
    const key = dateKey(selectedDate);
    const items = tasks.filter(task => taskDateKey(task) === key);
    selectedHeading.textContent = selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    selectedCaption.textContent = items.length ? `${items.length} ${items.length === 1 ? 'task' : 'tasks'} due` : 'No deadlines on this day.';
    taskList.innerHTML = items.length ? items.map(task => `<div class="compact-row"><div class="compact-main"><span class="compact-title">${app.escapeHtml(task.title)}</span><span class="compact-subtitle">${app.escapeHtml(task.subject)} &middot; ${app.formatDate(task.dueDate, { hour: 'numeric', minute: '2-digit' })}</span></div><span class="pill ${task.status}">${app.escapeHtml(task.status)}</span></div>`).join('') : '<p class="empty-state">Nothing scheduled. Add a task whenever you are ready.</p>';
  }

  function renderMonth() {
    monthHeading.textContent = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - offset);
    const count = Math.ceil((offset + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7;
    const todayKey = dateKey(now);
    const selectedKey = dateKey(selectedDate);
    let markup = '';
    for (let index = 0; index < count; index += 1) {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      const key = dateKey(date);
      const dayTasks = tasks.filter(task => taskDateKey(task) === key);
      const classes = ['calendar-day'];
      if (date.getMonth() !== month.getMonth()) classes.push('outside-month');
      if (key === todayKey) classes.push('today');
      if (key === selectedKey) classes.push('selected');
      const dots = dayTasks.slice(0, 4).map(task => `<span class="calendar-dot ${task.status === 'completed' ? 'completed' : task.priority === 'high' ? 'high' : ''}"></span>`).join('');
      markup += `<button class="${classes.join(' ')}" type="button" data-date="${key}" aria-label="${date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}${dayTasks.length ? `, ${dayTasks.length} tasks due` : ''}"><span class="day-number">${date.getDate()}</span>${dots ? `<span class="calendar-dots">${dots}</span>` : ''}</button>`;
    }
    grid.innerHTML = markup;
    showSelectedDate();
  }

  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-date]');
    if (!button) return;
    const [year, monthNumber, day] = button.dataset.date.split('-').map(Number);
    selectedDate = new Date(year, monthNumber - 1, day);
    if (selectedDate.getMonth() !== month.getMonth()) month = new Date(year, monthNumber - 1, 1);
    renderMonth();
  });
  document.getElementById('month-prev').addEventListener('click', () => {
    month = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    selectedDate = new Date(month.getFullYear(), month.getMonth(), 1);
    renderMonth();
  });
  document.getElementById('month-next').addEventListener('click', () => {
    month = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    selectedDate = new Date(month.getFullYear(), month.getMonth(), 1);
    renderMonth();
  });

  try {
    const data = await app.api('/api/tasks');
    tasks = data.tasks;
    renderMonth();
  } catch (error) {
    app.showToast(error.message, 'error');
    renderMonth();
  }
})();
