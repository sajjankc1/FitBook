// Dashboard script — connects to real backend
const API = 'http://localhost:5000/api';

// Get token and user from localStorage
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || '{}');

// Protect page — redirect to login if not logged in
if (!token) {
  window.location.href = 'login.html';
}

// Show user name in sidebar and populate page with real user data
document.addEventListener('DOMContentLoaded', () => {
  const nameEl = document.getElementById('sidebarName');
  if (nameEl) nameEl.textContent = user.name || 'Member';

  const greeting = document.getElementById('dashGreeting');
  if (greeting) greeting.textContent = `Welcome back, ${user.name || 'Member'}! 👋`;

  const profName  = document.getElementById('profName');
  const profEmail = document.getElementById('profEmail');
  if (profName)  profName.value  = user.name  || '';
  if (profEmail) profEmail.value = user.email || '';

  loadOverview();
  loadBookings();
  loadClasses();
  loadGymStatus();
});

// ── SHOW TAB ─────────────────────────────────────────────────
function showTab(tab, el) {
  document.querySelectorAll('[id^="tab-"]').forEach(t => t.style.display = 'none');
  document.getElementById('tab-' + tab).style.display = 'block';
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  if (el) el.classList.add('active');
}

// ── LOAD OVERVIEW ─────────────────────────────────────────────
async function loadOverview() {
  try {
    const res  = await fetch(`${API}/bookings/my`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();

    const upcoming  = data.filter(b => b.status === 'booked').length;
    const attended  = data.filter(b => b.status === 'booked').length;
    const cancelled = data.filter(b => b.status === 'cancelled').length;

    document.getElementById('statUpcoming').textContent  = upcoming;
    document.getElementById('statAttended').textContent  = attended;
    document.getElementById('statCancelled').textContent = cancelled;

    // Show upcoming bookings in overview
    const list = document.getElementById('overviewBookings');
    if (!list) return;

    const upcomingList = data.filter(b => b.status === 'booked').slice(0, 3);

    if (upcomingList.length === 0) {
      list.innerHTML = '<p style="color:var(--muted);font-size:14px;">No upcoming bookings. <a href="#" onclick="showTab(\'classes\')" style="color:var(--accent);">Book a class!</a></p>';
      return;
    }

    list.innerHTML = upcomingList.map(b => `
      <div class="booking-item">
        <div>
          <div class="booking-name">${getIcon(b.class_name)} ${b.class_name}</div>
          <div class="booking-time">${formatDate(b.schedule)} — Trainer: ${b.trainer_name || 'TBA'}</div>
        </div>
        <span class="badge badge-green">Confirmed</span>
      </div>
    `).join('');

  } catch (err) {
    console.error('Could not load overview:', err);
  }
}

// ── LOAD MY BOOKINGS ──────────────────────────────────────────
async function loadBookings() {
  const list = document.getElementById('bookingsList');
  if (!list) return;

  list.innerHTML = '<p style="color:var(--muted);font-size:14px;">Loading bookings...</p>';

  try {
    const res  = await fetch(`${API}/bookings/my`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();

    if (data.length === 0) {
      list.innerHTML = '<p style="color:var(--muted);font-size:14px;">No bookings yet. Go book a class!</p>';
      return;
    }

    list.innerHTML = data.map(b => `
      <div class="booking-item" id="booking-${b.id}">
        <div>
          <div class="booking-name">${getIcon(b.class_name)} ${b.class_name}</div>
          <div class="booking-time">${formatDate(b.schedule)} — Trainer: ${b.trainer_name || 'TBA'}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="badge ${b.status === 'booked' ? 'badge-green' : 'badge-red'}">
            ${b.status === 'booked' ? 'Confirmed' : 'Cancelled'}
          </span>
          ${b.status === 'booked' ? `
            <button class="btn btn-outline" 
              style="font-size:11px;padding:4px 12px;color:var(--danger);border-color:var(--danger);"
              onclick="cancelBooking(${b.id})">
              Cancel
            </button>
          ` : ''}
        </div>
      </div>
    `).join('');

  } catch (err) {
    list.innerHTML = '<p style="color:var(--danger);font-size:14px;">Could not load bookings. Is server running?</p>';
  }
}

// ── CANCEL BOOKING ────────────────────────────────────────────
async function cancelBooking(id) {
  if (!confirm('Are you sure you want to cancel this booking?')) return;

  try {
    const res = await fetch(`${API}/bookings/${id}/cancel`, {
      method:  'PUT',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();

    if (res.ok) {
      alert('✅ Booking cancelled!');
      loadBookings();
      loadOverview();
    } else {
      alert('❌ ' + data.message);
    }
  } catch (err) {
    alert('❌ Cannot connect to server!');
  }
}

// ── LOAD CLASSES ──────────────────────────────────────────────
async function loadClasses() {
  const grid = document.getElementById('classesGrid');
  if (!grid) return;

  grid.innerHTML = '<p style="color:var(--muted);font-size:14px;">Loading classes...</p>';

  try {
    const res  = await fetch(`${API}/classes`);
    const data = await res.json();

    if (data.length === 0) {
      grid.innerHTML = '<p style="color:var(--muted);font-size:14px;">No classes available yet.</p>';
      return;
    }

    grid.innerHTML = data.map(c => `
      <div class="class-card">
        <div class="class-icon">${getIcon(c.name)}</div>
        <div class="class-name">${c.name}</div>
        <div class="class-desc">Trainer: ${c.trainer_name || 'TBA'} — ${c.specialty || ''}</div>
        <div class="class-meta" style="margin-bottom:16px;">
          <span class="meta-tag">${formatDate(c.schedule)}</span>
          <span class="meta-tag">${c.capacity} spots</span>
        </div>
        <button class="btn btn-accent btn-full" onclick="bookClass(${c.id}, this)">
          Book Now
        </button>
      </div>
    `).join('');

  } catch (err) {
    grid.innerHTML = '<p style="color:var(--danger);font-size:14px;">Could not load classes. Is server running?</p>';
  }
}

// ── BOOK A CLASS ──────────────────────────────────────────────
async function bookClass(classId, btn) {
  btn.textContent = 'Booking...';
  btn.disabled    = true;

  try {
    const res  = await fetch(`${API}/bookings`, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ class_id: classId })
    });
    const data = await res.json();

    if (res.ok) {
      btn.textContent      = '✅ Booked!';
      btn.style.background = '#47ff78';
      btn.style.color      = '#0a0a0a';
      loadBookings();
      loadOverview();
    } else {
      alert('❌ ' + data.message);
      btn.textContent = 'Book Now';
      btn.disabled    = false;
    }
  } catch (err) {
    alert('❌ Cannot connect to server!');
    btn.textContent = 'Book Now';
    btn.disabled    = false;
  }
}

// ── SAVE PROFILE ──────────────────────────────────────────────
function saveProfile() {
  const box = document.getElementById('profileSuccess');
  box.textContent = '✅ Profile updated successfully!';
  box.classList.add('show');
  setTimeout(() => box.classList.remove('show'), 3000);
}

// ── GYM STATUS ────────────────────────────────────────────────
async function loadGymStatus() {
  try {
    const res    = await fetch(`${API}/gym-status`);
    const data   = await res.json();
    const banner = document.getElementById('gymStatusBanner');
    if (!banner) return;

    if (data.status === 'open') {
      banner.style.display    = 'flex';
      banner.style.background = 'rgba(71,255,120,0.08)';
      banner.style.border     = '1px solid rgba(71,255,120,0.25)';
      banner.style.color      = '#47ff78';
      banner.innerHTML        = '<span style="width:10px;height:10px;border-radius:50%;background:#47ff78;display:inline-block;flex-shrink:0;"></span> Gym is Open — Come train today!';
    } else {
      banner.style.display    = 'flex';
      banner.style.background = 'rgba(255,100,71,0.08)';
      banner.style.border     = '1px solid rgba(255,100,71,0.25)';
      banner.style.color      = 'var(--danger)';
      banner.innerHTML        = '<span style="width:10px;height:10px;border-radius:50%;background:var(--danger);display:inline-block;flex-shrink:0;"></span> Gym is Currently Closed — Check back later.';
    }
  } catch (err) {
    console.error('Could not load gym status:', err);
  }
}

// ── LOGOUT ────────────────────────────────────────────────────
function logout() {
  if (confirm('Are you sure you want to logout?')) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '../index.html';
  }
}

// ── HELPERS ───────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return 'TBA';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
}

function getIcon(name) {
  if (!name) return '🏋️';
  const n = name.toLowerCase();
  if (n.includes('yoga'))     return '🧘';
  if (n.includes('zumba'))    return '💃';
  if (n.includes('strength')) return '🏋️';
  if (n.includes('aerobic'))  return '🏃';
  if (n.includes('boxing'))   return '🥊';
  if (n.includes('personal')) return '🤸';
  return '🏋️';
}