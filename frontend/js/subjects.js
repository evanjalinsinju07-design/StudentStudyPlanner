(function () {
  const app = window.StudyMate;
  const form = document.getElementById('subject-form');
  const list = document.getElementById('subjects-list');
  const dialog = document.getElementById('subject-dialog');
  const editForm = document.getElementById('edit-subject-form');
  const message = document.getElementById('subject-message');
  let subjects = [];

  function renderSubjects() {
    document.getElementById('subject-count').textContent = `${subjects.length} ${subjects.length === 1 ? 'subject' : 'subjects'}`;
    list.innerHTML = subjects.length ? subjects.map(subject => `
      <article class="subject-row" data-id="${subject._id}">
        <div><strong>${app.escapeHtml(subject.name)}</strong><span>Study subject</span></div>
        <div class="task-actions">
          <button class="small-button" type="button" data-action="edit">Edit</button>
          <button class="small-button danger" type="button" data-action="delete">Delete</button>
        </div>
      </article>`).join('') : '<p class="empty-state">No subjects yet. Add one above to get started.</p>';
  }

  async function loadSubjects() {
    const data = await app.api('/api/subjects');
    subjects = data.subjects;
    renderSubjects();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.textContent = '';
    const name = form.elements.name.value.trim();
    if (!name || name.length > 60) {
      message.textContent = 'Subject name is required and must be 60 characters or fewer.';
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      await app.api('/api/subjects', { method: 'POST', body: JSON.stringify({ name }) });
      form.reset();
      await loadSubjects();
      app.showToast('Subject added.');
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  list.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const row = button.closest('[data-id]');
    const subject = subjects.find(item => item._id === row.dataset.id);
    if (!subject) return;
    if (button.dataset.action === 'edit') {
      editForm.elements.id.value = subject._id;
      editForm.elements.name.value = subject.name;
      document.getElementById('edit-subject-message').textContent = '';
      dialog.showModal();
      return;
    }
    if (button.dataset.action === 'delete' && window.confirm(`Delete "${subject.name}" from your subjects? Existing tasks keep their saved subject name.`)) {
      try {
        await app.api(`/api/subjects/${encodeURIComponent(subject._id)}`, { method: 'DELETE' });
        await loadSubjects();
        app.showToast('Subject deleted.');
      } catch (error) {
        app.showToast(error.message, 'error');
      }
    }
  });

  editForm.addEventListener('submit', async event => {
    event.preventDefault();
    const name = editForm.elements.name.value.trim();
    const editMessage = document.getElementById('edit-subject-message');
    if (!name || name.length > 60) {
      editMessage.textContent = 'Subject name is required and must be 60 characters or fewer.';
      return;
    }
    try {
      await app.api(`/api/subjects/${encodeURIComponent(editForm.elements.id.value)}`, {
        method: 'PUT',
        body: JSON.stringify({ name })
      });
      dialog.close();
      await loadSubjects();
      app.showToast('Subject updated.');
    } catch (error) {
      editMessage.textContent = error.message;
    }
  });

  document.getElementById('close-subject-edit').addEventListener('click', () => dialog.close());
  document.getElementById('cancel-subject-edit').addEventListener('click', () => dialog.close());
  loadSubjects().catch(error => {
    list.innerHTML = `<p class="empty-state">${app.escapeHtml(error.message)}</p>`;
  });
})();
