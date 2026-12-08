(async function () {
  const app = window.StudyMate;
  const form = document.getElementById('settings-form');
  const message = document.getElementById('settings-message');
  try {
    const profile = await app.api('/api/auth/profile');
    form.elements.username.value = profile.username;
  } catch (error) {
    app.showToast(error.message, 'error');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.textContent = '';
    message.classList.remove('success');
    const username = form.elements.username.value.trim();
    const currentPassword = form.elements.currentPassword.value;
    const newPassword = form.elements.newPassword.value;
    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) {
      message.textContent = 'Username must be 3-24 letters, numbers, underscores, or hyphens.';
      return;
    }
    if (!currentPassword) {
      message.textContent = 'Enter your current password to save account changes.';
      return;
    }
    if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
      message.textContent = 'New password must contain 8-128 characters.';
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const result = await app.api('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ username, currentPassword, newPassword })
      });
      message.textContent = result.message;
      message.classList.add('success');
      form.elements.currentPassword.value = '';
      form.elements.newPassword.value = '';
      const topbarName = document.getElementById('topbar-username');
      const avatar = document.getElementById('user-avatar');
      if (topbarName) topbarName.textContent = result.username;
      if (avatar) avatar.textContent = result.username.slice(0, 1);
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
