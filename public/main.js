const statusEl = document.getElementById('status');
const guessesEl = document.getElementById('guesses');
const adminPanel = document.getElementById('admin-panel');

let token = localStorage.getItem('token');
let role = localStorage.getItem('role');
let attempts = 0;
const maxAttempts = 6;

function setStatus(message, type = 'info') {
  statusEl.textContent = message;
  statusEl.style.color = type === 'error' ? '#ef4444' : '#9ca3af';
}

function updateAdminVisibility() {
  adminPanel.hidden = role !== 'admin';
}

async function fetchDaily() {
  const res = await fetch('/api/daily');
  if (!res.ok) return setStatus('Unable to load daily sample', 'error');
  const data = await res.json();
  document.getElementById('script').textContent = data.script_sample;
  document.getElementById('romanization').textContent = data.romanization;
  document.getElementById('ipa').textContent = data.ipa;
}

function renderGuess(result) {
  const row = document.createElement('div');
  row.className = 'guess-row';
  ['project', 'creator', 'family', 'conlang'].forEach((key) => {
    const badge = document.createElement('div');
    badge.className = `badge ${result[key] ? 'ok' : 'off'}`;
    badge.textContent = result[key] ? '✓' : '✗';
    row.appendChild(badge);
  });
  guessesEl.appendChild(row);
}

async function handleSignup(event) {
  event.preventDefault();
  const username = document.getElementById('signup-username').value;
  const password = document.getElementById('signup-password').value;
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) return setStatus(data.error || 'Signup failed', 'error');
  token = data.token;
  role = data.role;
  localStorage.setItem('token', token);
  localStorage.setItem('role', role);
  updateAdminVisibility();
  setStatus('Signed up successfully');
}

async function handleLogin(event) {
  event.preventDefault();
  const username = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) return setStatus(data.error || 'Login failed', 'error');
  token = data.token;
  role = data.role;
  localStorage.setItem('token', token);
  localStorage.setItem('role', role);
  updateAdminVisibility();
  setStatus('Logged in successfully');
}

async function handleGuess(event) {
  event.preventDefault();
  if (!token) return setStatus('Please log in to submit guesses', 'error');
  if (attempts >= maxAttempts) return setStatus('No attempts remaining', 'error');
  const payload = {
    project: document.getElementById('guess-project').value,
    creator: document.getElementById('guess-creator').value,
    family: document.getElementById('guess-family').value,
    conlang: document.getElementById('guess-conlang').value,
  };
  const res = await fetch('/api/guess', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return setStatus(data.error || 'Guess failed', 'error');
  attempts += 1;
  renderGuess(data);
  const solved = Object.values(data).every(Boolean);
  if (solved) {
    setStatus('You guessed correctly!');
  } else if (attempts >= maxAttempts) {
    setStatus('Out of attempts. Try again tomorrow.');
  } else {
    setStatus(`Attempt ${attempts} of ${maxAttempts}`);
  }
}

async function handleEntry(event) {
  event.preventDefault();
  const payload = {
    project: document.getElementById('entry-project').value,
    creator: document.getElementById('entry-creator').value,
    family: document.getElementById('entry-family').value,
    conlang_name: document.getElementById('entry-conlang').value,
    script_sample: document.getElementById('entry-script').value,
    romanization: document.getElementById('entry-romanization').value,
    ipa: document.getElementById('entry-ipa').value,
  };
  const res = await fetch('/api/admin/entries', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) return setStatus(data.error || 'Failed to add entry', 'error');
  setStatus(`Entry ${data.id} added`);
  event.target.reset();
}

document.getElementById('signup-form').addEventListener('submit', handleSignup);
document.getElementById('login-form').addEventListener('submit', handleLogin);
document.getElementById('guess-form').addEventListener('submit', handleGuess);
document.getElementById('entry-form').addEventListener('submit', handleEntry);

updateAdminVisibility();
fetchDaily();
