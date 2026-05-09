// Register script — connects to real backend
const API = 'http://localhost:5000/api';

let currentStep = 1;
const labels = [
  '',
  '<span>Step 1 of 3</span> — Personal info',
  '<span>Step 2 of 3</span> — Account setup',
  '<span>Step 3 of 3</span> — Fitness profile'
];

function goStep(next) {
  if (next > currentStep && !validateStep(currentStep)) return;
  document.getElementById('p' + currentStep).classList.remove('active');
  document.getElementById('p' + currentStep).classList.add('done');
  document.getElementById('step' + currentStep).classList.remove('active');
  currentStep = next;
  document.getElementById('p' + currentStep).classList.add('active');
  document.getElementById('step' + currentStep).classList.add('active');
  document.getElementById('stepLabel').innerHTML = labels[currentStep];
  document.getElementById('alertBox').classList.remove('show');
}

function validateStep(step) {
  clearErrors();
  let valid = true;
  if (step === 1) {
    if (!val('firstName')) { showErr('firstName','firstNameErr'); valid=false; }
    if (!val('lastName'))  { showErr('lastName','lastNameErr');   valid=false; }
    const email = document.getElementById('email').value.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showErr('email','emailErr'); valid=false; }
    if (!val('phone')) { showErr('phone','phoneErr'); valid=false; }
  }
  if (step === 2) {
    if (!val('username')) { showErr('username','usernameErr'); valid=false; }
    const pw = document.getElementById('password').value;
    if (!pw || pw.length < 6) { showErr('password','passErr'); valid=false; }
    if (pw !== document.getElementById('confirmPass').value) { showErr('confirmPass','confirmErr'); valid=false; }
  }
  if (step === 3) {
    if (!val('goal'))  { showErr('goal','goalErr');   valid=false; }
    if (!val('level')) { showErr('level','levelErr'); valid=false; }
    if (!val('dob'))   { showErr('dob','dobErr');     valid=false; }
    if (!document.getElementById('terms').checked) {
      document.getElementById('termsErr').classList.add('show'); valid=false;
    }
  }
  return valid;
}

function val(id) { return document.getElementById(id).value.trim() !== ''; }

function showErr(fieldId, errId) {
  document.getElementById(fieldId).classList.add('error');
  document.getElementById(errId).classList.add('show');
}

function clearErrors() {
  document.querySelectorAll('input,select').forEach(i => i.classList.remove('error'));
  document.querySelectorAll('.err-msg').forEach(e => e.classList.remove('show'));
}

function togglePass(id) {
  const input = document.getElementById(id);
  input.type = input.type === 'password' ? 'text' : 'password';
}

function checkStrength(pw) {
  const colors = ['#ff6447','#ffaa47','#e8ff47','#47ff78'];
  const names  = ['Weak','Fair','Good','Strong'];
  let score = 0;
  if (pw.length >= 6) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) && pw.length >= 8) score++;
  ['s1','s2','s3','s4'].forEach((id,i) => {
    document.getElementById(id).style.background = i < score ? colors[score-1] : '#222';
  });
  const lbl = document.getElementById('strengthLabel');
  lbl.textContent = pw.length === 0 ? 'Enter a password' : (names[score-1] || 'Weak');
  lbl.style.color = pw.length === 0 ? 'var(--muted)' : colors[score-1];
}

async function handleRegister() {
  if (!validateStep(3)) return;

  const btn = document.getElementById('submitBtn');
  btn.textContent = 'Creating account...';
  btn.disabled    = true;

  const name  = document.getElementById('firstName').value.trim() + ' ' + document.getElementById('lastName').value.trim();
  const email = document.getElementById('email').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const password = document.getElementById('password').value;

  try {
    const response = await fetch(`${API}/register`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ name, email, password, phone, role: 'member' })
    });

    const data = await response.json();

    if (!response.ok) {
      const alertBox = document.getElementById('alertBox');
      alertBox.textContent = data.message || 'Registration failed.';
      alertBox.classList.add('show');
      btn.textContent = 'Create Account';
      btn.disabled    = false;
      return;
    }

    const box = document.getElementById('successBox');
    box.textContent = '🎉 Account created! Redirecting to login...';
    box.classList.add('show');

    setTimeout(() => { window.location.href = 'login.html'; }, 2000);

  } catch (err) {
    const alertBox = document.getElementById('alertBox');
    alertBox.textContent = '❌ Cannot connect to server. Make sure backend is running!';
    alertBox.classList.add('show');
    btn.textContent = 'Create Account';
    btn.disabled    = false;
  }
}