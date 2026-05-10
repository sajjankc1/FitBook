const API   = 'http://localhost:5000/api';
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || '{}');

if (!token || user.role !== 'admin') {
  window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', () => {
  const nameEl = document.getElementById('adminName');
  if (nameEl) nameEl.textContent = user.name || 'Admin';

  loadStats();
  loadAdminClasses();
  loadAdminTrainers();
  loadAdminMembers();
  loadAdminBookings();
  loadGymStatus();
});

// ── STATS ─────────────────────────────────────────────────────
async function loadStats() {
  try {
    const res  = await fetch(`${API}/stats`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();

    setText('statMembers',      data.members);
    setText('statClasses',      data.classes);
    setText('statTrainers',     data.trainers);
    setText('statBookingsToday',data.todayBookings);
    setText('repMembers',       data.members);
    setText('repTotalBookings', data.totalBookings);
    setText('repClasses',       data.classes);
    setText('repTrainers',      data.trainers);
    setText('repBookingsToday', data.todayBookings);
  } catch (err) {
    console.error('Could not load stats:', err);
  }
}

// ── CLASSES ───────────────────────────────────────────────────
async function loadAdminClasses() {
  const tbody = document.getElementById('classesTable');
  if (!tbody) return;
  tbody.innerHTML = loadingRow(6);

  try {
    const res  = await fetch(`${API}/classes`);
    const data = await res.json();

    if (data.length === 0) {
      tbody.innerHTML = emptyRow(6, 'No classes yet. Add one above.');
      return;
    }

    tbody.innerHTML = data.map(c => `
      <tr>
        <td>${getIcon(c.name)} ${c.name}</td>
        <td>${c.trainer_name || 'Unassigned'}</td>
        <td>${c.schedule || 'TBA'}</td>
        <td>${c.capacity}</td>
        <td><span class="badge badge-green">Active</span></td>
        <td><button class="action-btn btn-delete" onclick="deleteClass(${c.id})">Delete</button></td>
      </tr>
    `).join('');

    populateTrainerSelect();
  } catch {
    tbody.innerHTML = errorRow(6);
  }
}

// ── TRAINERS ──────────────────────────────────────────────────
async function loadAdminTrainers() {
  const tbody = document.getElementById('trainersTable');
  if (!tbody) return;
  tbody.innerHTML = loadingRow(5);

  try {
    const res  = await fetch(`${API}/trainers`);
    const data = await res.json();

    if (data.length === 0) {
      tbody.innerHTML = emptyRow(5, 'No trainers yet. Add one above.');
      return;
    }

    tbody.innerHTML = data.map(t => `
      <tr>
        <td>${t.name}</td>
        <td>${t.specialty}</td>
        <td>${t.phone || '—'}</td>
        <td>—</td>
        <td><button class="action-btn btn-delete" onclick="deleteTrainer(${t.id})">Delete</button></td>
      </tr>
    `).join('');
  } catch {
    tbody.innerHTML = errorRow(5);
  }
}

// ── MEMBERS ───────────────────────────────────────────────────
async function loadAdminMembers() {
  const tbody = document.getElementById('membersTable');
  if (!tbody) return;
  tbody.innerHTML = loadingRow(6);

  try {
    const res  = await fetch(`${API}/members`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();

    if (data.length === 0) {
      tbody.innerHTML = emptyRow(6, 'No members registered yet.');
      return;
    }

    tbody.innerHTML = data.map(m => `
      <tr>
        <td>${m.name}</td>
        <td>${m.email}</td>
        <td>—</td>
        <td>${new Date(m.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</td>
        <td><span class="badge badge-green">Active</span></td>
        <td><button class="action-btn btn-edit">View</button></td>
      </tr>
    `).join('');
  } catch {
    tbody.innerHTML = errorRow(6);
  }
}

// ── ALL BOOKINGS ──────────────────────────────────────────────
async function loadAdminBookings() {
  const tbody         = document.getElementById('bookingsTable');
  const overviewTbody = document.getElementById('overviewBookingsTable');
  if (tbody) tbody.innerHTML = loadingRow(7);

  try {
    const res  = await fetch(`${API}/bookings`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();

    if (tbody) {
      if (data.length === 0) {
        tbody.innerHTML = emptyRow(7, 'No bookings yet.');
      } else {
        tbody.innerHTML = data.map((b, i) => `
          <tr>
            <td>${String(i + 1).padStart(3, '0')}</td>
            <td>${b.member_name}</td>
            <td>${b.class_name}</td>
            <td>${b.trainer_name || 'TBA'}</td>
            <td>${b.schedule || 'TBA'}</td>
            <td><span class="badge ${b.status === 'booked' ? 'badge-green' : 'badge-red'}">${b.status === 'booked' ? 'Confirmed' : 'Cancelled'}</span></td>
            <td>${b.status === 'booked' ? `<button class="action-btn btn-delete" onclick="cancelAdminBooking(${b.id}, this)">Cancel</button>` : '—'}</td>
          </tr>
        `).join('');
      }
    }

    if (overviewTbody) {
      const recent = data.slice(0, 5);
      if (recent.length === 0) {
        overviewTbody.innerHTML = emptyRow(4, 'No bookings yet.');
      } else {
        overviewTbody.innerHTML = recent.map(b => `
          <tr>
            <td>${b.member_name}</td>
            <td>${b.class_name}</td>
            <td>${b.schedule || 'TBA'}</td>
            <td><span class="badge ${b.status === 'booked' ? 'badge-green' : 'badge-red'}">${b.status === 'booked' ? 'Confirmed' : 'Cancelled'}</span></td>
          </tr>
        `).join('');
      }
    }
  } catch {
    if (tbody) tbody.innerHTML = errorRow(7);
  }
}

// ── ADD CLASS ─────────────────────────────────────────────────
async function saveClass() {
  const name       = document.getElementById('className').value.trim();
  const trainer_id = document.getElementById('classTrainerSelect').value;
  const schedule   = document.getElementById('classSchedule').value.trim();
  const capacity   = document.getElementById('classCapacity').value;

  if (!name || !schedule || !capacity) {
    alert('Please fill in Class Name, Schedule, and Capacity.');
    return;
  }

  try {
    const res  = await fetch(`${API}/classes`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ name, trainer_id: trainer_id || null, schedule, capacity: parseInt(capacity) }),
    });
    const data = await res.json();
    if (res.ok) {
      closeModal('classModal');
      clearModal('classModal');
      loadAdminClasses();
      loadStats();
    } else {
      alert('Error: ' + data.message);
    }
  } catch {
    alert('Cannot connect to server.');
  }
}

// ── ADD TRAINER ───────────────────────────────────────────────
async function saveTrainer() {
  const name      = document.getElementById('trainerName').value.trim();
  const specialty = document.getElementById('trainerSpecialty').value.trim();
  const phone     = document.getElementById('trainerPhone').value.trim();

  if (!name || !specialty) {
    alert('Please fill in Name and Specialty.');
    return;
  }

  try {
    const res  = await fetch(`${API}/trainers`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ name, specialty, phone }),
    });
    const data = await res.json();
    if (res.ok) {
      closeModal('trainerModal');
      clearModal('trainerModal');
      loadAdminTrainers();
      loadStats();
    } else {
      alert('Error: ' + data.message);
    }
  } catch {
    alert('Cannot connect to server.');
  }
}

// ── DELETE CLASS ──────────────────────────────────────────────
async function deleteClass(id) {
  if (!confirm('Delete this class? This cannot be undone.')) return;
  try {
    const res  = await fetch(`${API}/classes/${id}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) { loadAdminClasses(); loadStats(); }
    else alert('Error: ' + data.message);
  } catch {
    alert('Cannot connect to server.');
  }
}

// ── DELETE TRAINER ────────────────────────────────────────────
async function deleteTrainer(id) {
  if (!confirm('Delete this trainer?')) return;
  try {
    const res  = await fetch(`${API}/trainers/${id}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) { loadAdminTrainers(); loadStats(); }
    else alert('Error: ' + data.message);
  } catch {
    alert('Cannot connect to server.');
  }
}

// ── ADMIN CANCEL BOOKING ──────────────────────────────────────
async function cancelAdminBooking(id, btn) {
  if (!confirm('Cancel this booking?')) return;
  btn.disabled = true;
  try {
    const res  = await fetch(`${API}/bookings/${id}/cancel-admin`, {
      method: 'PUT', headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) { loadAdminBookings(); loadStats(); }
    else { alert('Error: ' + data.message); btn.disabled = false; }
  } catch {
    alert('Cannot connect to server.');
    btn.disabled = false;
  }
}

// ── TRAINER SELECT (for Add Class modal) ──────────────────────
async function populateTrainerSelect() {
  try {
    const res  = await fetch(`${API}/trainers`);
    const data = await res.json();
    const sel  = document.getElementById('classTrainerSelect');
    if (!sel) return;
    sel.innerHTML = '<option value="">— Select Trainer (optional) —</option>' +
      data.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  } catch {}
}

// ── SEARCH MEMBERS ────────────────────────────────────────────
function searchMembers(query) {
  document.querySelectorAll('#membersTable tr').forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(query.toLowerCase()) ? '' : 'none';
  });
}

// ── GYM STATUS ────────────────────────────────────────────────
async function loadGymStatus() {
  try {
    const res  = await fetch(`${API}/gym-status`);
    const data = await res.json();
    updateGymStatusUI(data.status);
  } catch (err) {
    console.error('Could not load gym status:', err);
  }
}

function updateGymStatusUI(status) {
  const dot  = document.getElementById('gymStatusDot');
  const text = document.getElementById('gymStatusText');
  const btn  = document.getElementById('gymStatusBtn');
  if (!dot || !text || !btn) return;

  if (status === 'open') {
    dot.style.background  = '#47ff78';
    text.textContent      = 'Open for Training';
    btn.textContent       = 'Mark as Closed';
    btn.style.background  = 'rgba(255,100,71,0.1)';
    btn.style.color       = 'var(--danger)';
    btn.style.borderColor = 'rgba(255,100,71,0.4)';
  } else {
    dot.style.background  = 'var(--danger)';
    text.textContent      = 'Closed';
    btn.textContent       = 'Mark as Open';
    btn.style.background  = 'rgba(71,255,120,0.1)';
    btn.style.color       = '#47ff78';
    btn.style.borderColor = 'rgba(71,255,120,0.4)';
  }
}

async function toggleGymStatus() {
  const text      = document.getElementById('gymStatusText');
  const isOpen    = text?.textContent.includes('Open');
  const newStatus = isOpen ? 'closed' : 'open';

  try {
    const res  = await fetch(`${API}/gym-status`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ status: newStatus }),
    });
    const data = await res.json();
    if (res.ok) {
      updateGymStatusUI(newStatus);
    } else {
      alert('Error: ' + data.message);
    }
  } catch {
    alert('Cannot connect to server.');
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

// ── MODAL HELPERS ─────────────────────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('show'); }
function closeModal(id) { document.getElementById(id).classList.remove('show'); }

function clearModal(id) {
  document.querySelectorAll(`#${id} input, #${id} select`).forEach(el => el.value = '');
}

// ── TAB SWITCHER ──────────────────────────────────────────────
function showTab(tab, el) {
  document.querySelectorAll('[id^="tab-"]').forEach(t => t.style.display = 'none');
  document.getElementById('tab-' + tab).style.display = 'block';
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  if (el) el.classList.add('active');
}

// ── UTILS ─────────────────────────────────────────────────────
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? '—';
}

function loadingRow(cols) {
  return `<tr><td colspan="${cols}" style="color:var(--muted);text-align:center;padding:20px;">Loading...</td></tr>`;
}

function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}" style="color:var(--muted);text-align:center;padding:20px;">${msg}</td></tr>`;
}

function errorRow(cols) {
  return `<tr><td colspan="${cols}" style="color:var(--danger);text-align:center;padding:20px;">Could not load data. Is the server running?</td></tr>`;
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
