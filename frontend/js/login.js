(function () {
  const form = document.getElementById('login-form');
  const password = document.getElementById('password');
  const toggle = document.getElementById('password-toggle');
  const message = document.getElementById('login-message');
  const submit = document.getElementById('login-submit');

  toggle.addEventListener('click', () => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.textContent = '';
    message.classList.remove('success');
    const username = form.elements.username.value.trim();
    const passwordValue = form.elements.password.value;
    if (!username || !passwordValue) {
      message.textContent = 'Enter your username and password.';
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Signing in...';
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: passwordValue })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to sign in. Please try again.');
      window.location.assign('/dashboard.html');
    } catch (error) {
      message.textContent = error.message || 'Unable to connect. Check the server and try again.';
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Sign in <span aria-hidden="true">&rarr;</span>';
    }
  });

  fetch('/api/auth/status', { credentials: 'same-origin' }).then(response => response.json()).then(session => {
    if (session.authenticated) window.location.replace('/dashboard.html');
  }).catch(() => {});
})();
