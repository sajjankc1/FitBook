// Login script — connects to real backend
const API = 'http://localhost:5000/api';

let selectedRole = 'member';

function setRole(role, btn) {
  selectedRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function togglePass(id) {
  const input = document.getElementById(id);
  input.type = input.type === 'password' ? 'text' : 'password';
}

function clearErrors() {
  document.querySelectorAll('input').forEach(i => i.classList.remove('error'));
  document.querySelectorAll('.err-msg').forEach(e => e.classList.remove('show'));
  document.getElementById('alertBox').classList.remove('show');
  document.getElementById('successBox').classList.remove('show');
}

async function handleLogin(e) {
  e.preventDefault();
  clearErrors();

  const email    = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const btn      = document.getElementById('submitBtn');
  let valid      = true;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('email').classList.add('error');
    document.getElementById('emailErr').classList.add('show');
    valid = false;
  }

  if (!password || password.length < 6) {
    document.getElementById('password').classList.add('error');
    document.getElementById('passErr').classList.add('show');
    valid = false;
  }

  if (!valid) return;

  // Show loading
  btn.textContent = 'Signing in...';
  btn.disabled    = true;

  try {
    const response = await fetch(`${API}/login`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      // Show error
      const alertBox = document.getElementById('alertBox');
      alertBox.textContent = data.message || 'Login failed. Please try again.';
      alertBox.classList.add('show');
      btn.textContent = 'Sign In';
      btn.disabled    = false;
      return;
    }

    // Save token and user info to browser
    localStorage.setItem('token', data.token);
    localStorage.setItem('user',  JSON.stringify(data.user));

    // Show success
    const successBox = document.getElementById('successBox');
    successBox.textContent = `Welcome back ${data.user.name}! Redirecting...`;
    successBox.classList.add('show');

    // Redirect based on role
    setTimeout(() => {
      if (data.user.role === 'admin') {
        window.location.href = 'admin.html';
      } else {
        window.location.href = 'dashboard.html';
      }
    }, 1500);

  } catch (err) {
    const alertBox = document.getElementById('alertBox');
    alertBox.textContent = '❌ Cannot connect to server. Make sure backend is running!';
    alertBox.classList.add('show');
    btn.textContent = 'Sign In';
    btn.disabled    = false;
  }
}