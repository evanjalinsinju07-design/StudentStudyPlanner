(function () {
  const app = window.StudyMate;
  const page = document.body.dataset.page;

  function formValues(form) {
    const data = new FormData(form);
    return {
      title: String(data.get('title') || '').trim(),
      subject: String(data.get('subject') || '').trim(),
      description: String(data.get('description') || '').trim(),
      dueDate: data.get('dueDate') ? new Date(data.get('dueDate')).toISOString() : '',
      priority: data.get('priority'),
      status: data.get('status')
    };
  }

  function validateTask(task) {
    if (!task.title) return 'Add a title for this task.';
    if (task.title.length > 120) return 'Task title must be 120 characters or fewer.';
    if (!task.subject) return 'Add a subject for this task.';
    if (task.subject.length > 60) return 'Subject must be 60 characters or fewer.';
    if (!task.dueDate) return 'Choose a due date.';
    return '';
  }

  if (page === 'add-task') {
    const form = document.getElementById('add-task-form');
    const dueDate = form.elements.dueDate;
    const dateTimeLocal = date => {
      const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
      return local.toISOString().slice(0, 16);
    };
    dueDate.min = dateTimeLocal(new Date());
    app.api('/api/subjects').then(data => {
      form.elements.subject.innerHTML = '<option value="">Choose a subject</option>' +
        data.subjects.map(subject => `<option value="${app.escapeHtml(subject.name)}">${app.escapeHtml(subject.name)}</option>`).join('');
    }).catch(error => {
      document.getElementById('task-form-message').textContent = error.message;
    });
    form.addEventListener('reset', () => {
      const message = document.getElementById('task-form-message');
      message.textContent = '';
      message.classList.remove('success');
      setTimeout(() => { form.elements.priority.value = 'medium'; form.elements.status.value = 'pending'; }, 0);
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const message = document.getElementById('task-form-message');
      message.textContent = '';
      message.classList.remove('success');
      const task = formValues(form);
      const validation = validateTask(task);
      if (validation) { message.textContent = validation; return; }
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await app.api('/api/tasks', { method: 'POST', body: JSON.stringify(task) });
        form.reset();
        message.textContent = 'Task saved to your study plan.';
        message.classList.add('success');
      } catch (error) {
        message.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    return;
  }

  if (page !== 'my-tasks') return;

  const list = document.getElementById('task-list');
  const search = document.getElementById('task-search');
  const subjectFilter = document.getElementById('filter-subject');
  const priorityFilter = document.getElementById('filter-priority');
  const statusFilter = document.getElementById('filter-status');
  const sortSelect = document.getElementById('sort-tasks');
  const dialog = document.getElementById('edit-dialog');
  const editForm = document.getElementById('edit-task-form');
  let allTasks = [];
  let subjects = [];
  let debounceId;

  function renderTasks() {
    const query = search.value.trim().toLowerCase();
    const subject = subjectFilter.value;
    const priority = priorityFilter.value;
    const status = statusFilter.value;
    let tasks = allTasks.filter(task =>
      (!query || `${task.title} ${task.subject}`.toLowerCase().includes(query)) &&
      (!subject || task.subject === subject) &&
      (!priority || task.priority === priority) &&
      (!status || task.status === status)
    );
    if (sortSelect.value === 'priority') {
      const ranks = { high: 0, medium: 1, low: 2 };
      tasks.sort((a, b) => ranks[a.priority] - ranks[b.priority] || new Date(a.dueDate) - new Date(b.dueDate));
    } else if (sortSelect.value === 'title') {
      tasks.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      tasks.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    }

    document.getElementById('tasks-summary').textContent = `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} shown - ${allTasks.filter(task => task.status === 'completed').length} completed`;
    if (!tasks.length) {
      list.innerHTML = '<div class="panel empty-state">No tasks match your filters. Try adjusting your search or add a new task.</div>';
      return;
    }
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    list.innerHTML = tasks.map(task => {
      const dueDate = new Date(task.dueDate);
      const localDueKey = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, '0')}-${String(dueDate.getDate()).padStart(2, '0')}`;
      const overdue = task.status === 'pending' && localDueKey < todayKey;
      return `<article class="task-card${task.status === 'completed' ? ' completed' : ''}" data-id="${task._id}">
        <div class="task-main"><div class="task-title-row"><h2 class="task-title">${app.escapeHtml(task.title)}</h2><span class="pill ${task.priority}">${app.escapeHtml(task.priority)} priority</span><span class="pill ${task.status}">${app.escapeHtml(task.status)}</span></div>
        <p class="task-subtitle">${app.escapeHtml(task.subject)}</p>${task.description ? `<p class="task-description">${app.escapeHtml(task.description)}</p>` : ''}
        <div class="task-meta"><span class="due-label${overdue ? ' overdue' : ''}">${overdue ? 'Overdue - ' : 'Due '}${app.formatDate(task.dueDate, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></div></div>
        <div class="task-actions"><button class="small-button complete-task" type="button" data-action="toggle">${task.status === 'completed' ? 'Reopen' : 'Complete'}</button><button class="small-button edit-task" type="button" data-action="edit">Edit</button><button class="small-button danger delete-task" type="button" data-action="delete">Delete</button></div>
      </article>`;
    }).join('');
  }

  async function loadTasks() {
    try {
      const data = await app.api('/api/tasks');
      allTasks = data.tasks;
      const selectedSubject = subjectFilter.value;
      const availableSubjects = [...new Set([...subjects.map(item => item.name), ...allTasks.map(task => task.subject)])].sort((a, b) => a.localeCompare(b));
      subjectFilter.innerHTML = '<option value="">All subjects</option>' + availableSubjects.map(value => `<option value="${app.escapeHtml(value)}">${app.escapeHtml(value)}</option>`).join('');
      subjectFilter.value = availableSubjects.includes(selectedSubject) ? selectedSubject : '';
      renderTasks();
    } catch (error) {
      list.innerHTML = `<div class="panel empty-state">${app.escapeHtml(error.message)}</div>`;
    }
  }

  function openEditor(task) {
    editForm.elements.id.value = task._id;
    editForm.elements.title.value = task.title;
    editForm.elements.subject.value = task.subject;
    editForm.elements.description.value = task.description || '';
    const dueDate = new Date(task.dueDate);
    const localDueDate = new Date(dueDate.getTime() - dueDate.getTimezoneOffset() * 60000);
    editForm.elements.dueDate.value = localDueDate.toISOString().slice(0, 16);
    const subjectNames = [...new Set([...subjects.map(item => item.name), task.subject])].sort((a, b) => a.localeCompare(b));
    editForm.elements.subject.innerHTML = subjectNames.map(name => `<option value="${app.escapeHtml(name)}">${app.escapeHtml(name)}</option>`).join('');
    editForm.elements.priority.value = task.priority;
    editForm.elements.status.value = task.status;
    document.getElementById('edit-message').textContent = '';
    dialog.showModal();
  }

  list.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('.task-card');
    const task = allTasks.find(item => item._id === card.dataset.id);
    if (!task) return;
    if (button.dataset.action === 'edit') return openEditor(task);
    if (button.dataset.action === 'delete') {
      if (!window.confirm(`Delete "${task.title}" from your study plan?`)) return;
      try {
        await app.api(`/api/tasks/${task._id}`, { method: 'DELETE' });
        app.showToast('Task deleted.');
        await loadTasks();
      } catch (error) { app.showToast(error.message, 'error'); }
    }
    if (button.dataset.action === 'toggle') {
      const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
      try {
        await app.api(`/api/tasks/${task._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
        app.showToast(nextStatus === 'completed' ? 'Nice work - task completed.' : 'Task moved back to pending.');
        await loadTasks();
      } catch (error) { app.showToast(error.message, 'error'); }
    }
  });

  editForm.addEventListener('submit', async event => {
    event.preventDefault();
    const task = formValues(editForm);
    const validation = validateTask(task);
    const message = document.getElementById('edit-message');
    message.textContent = validation;
    if (validation) return;
    try {
      await app.api(`/api/tasks/${encodeURIComponent(editForm.elements.id.value)}`, { method: 'PUT', body: JSON.stringify(task) });
      dialog.close();
      app.showToast('Task updated.');
      await loadTasks();
    } catch (error) { message.textContent = error.message; }
  });
  document.getElementById('close-edit').addEventListener('click', () => dialog.close());
  document.getElementById('cancel-edit').addEventListener('click', () => dialog.close());
  [subjectFilter, priorityFilter, statusFilter, sortSelect].forEach(control => control.addEventListener('change', renderTasks));
  search.addEventListener('input', () => {
    clearTimeout(debounceId);
    debounceId = setTimeout(renderTasks, 120);
  });
  app.api('/api/subjects').then(data => {
    subjects = data.subjects;
    return loadTasks();
  }).catch(error => {
    list.innerHTML = `<div class="panel empty-state">${app.escapeHtml(error.message)}</div>`;
  });
})();
