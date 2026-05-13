const API = 'http://localhost:8000';

// ── Router ──────────────────────────────────────────────────────────────────
const routes = {
  '#dashboard':    renderDashboard,
  '#patients':     renderPatients,
  '#appointments': renderAppointments,
  '#vitals':       renderVitals,
};

function navigate(hash) {
  if (!hash || !routes[hash]) hash = '#dashboard';
  window.location.hash = hash;

  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.route === hash);
  });

  const titles = {
    '#dashboard':    'Dashboard',
    '#patients':     'Patients',
    '#appointments': 'Appointments',
    '#vitals':       'Vital Signs',
  };
  document.getElementById('page-title').textContent = titles[hash] || 'Dashboard';
  routes[hash]();
}

window.addEventListener('hashchange', () => navigate(window.location.hash));

// ── API helpers ──────────────────────────────────────────────────────────────
async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ── Toast ────────────────────────────────────────────────────────────────────
function toast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Content helpers ──────────────────────────────────────────────────────────
function setContent(html) {
  document.getElementById('content').innerHTML = html;
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

function shortDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { dateStyle: 'medium' });
}

function statusBadge(s) {
  return `<span class="badge badge-${s}">${s.replace('_', ' ')}</span>`;
}

// ── Dashboard ────────────────────────────────────────────────────────────────
async function renderDashboard() {
  setContent('<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading dashboard…</p></div>');
  try {
    const data = await api('/dashboard');
    const { stats, recent_patients, upcoming_appointments } = data;

    setContent(`
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon blue">👥</div>
          <div><div class="stat-label">Total Patients</div><div class="stat-value">${stats.total_patients}</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">📅</div>
          <div><div class="stat-label">Total Appointments</div><div class="stat-value">${stats.total_appointments}</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon amber">🕐</div>
          <div><div class="stat-label">Today's Appointments</div><div class="stat-value">${stats.appointments_today}</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon purple">📆</div>
          <div><div class="stat-label">This Week</div><div class="stat-value">${stats.appointments_this_week}</div></div>
        </div>
      </div>

      <div class="two-col">
        <div class="card">
          <div class="card-header">
            <span class="card-title">Recently Registered Patients</span>
            <button class="btn btn-sm btn-outline" onclick="navigate('#patients')">View all</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Blood Type</th><th>Registered</th></tr></thead>
              <tbody>
                ${recent_patients.length ? recent_patients.map(p => `
                  <tr>
                    <td><strong>${p.name}</strong><br><small style="color:var(--text-muted)">${p.email || '—'}</small></td>
                    <td>${p.blood_type || '—'}</td>
                    <td>${shortDate(p.created_at)}</td>
                  </tr>`).join('') : '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No patients yet</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <span class="card-title">Upcoming Appointments</span>
            <button class="btn btn-sm btn-outline" onclick="navigate('#appointments')">View all</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Doctor</th><th>Department</th><th>Date</th></tr></thead>
              <tbody>
                ${upcoming_appointments.length ? upcoming_appointments.map(a => `
                  <tr>
                    <td><strong>${a.doctor}</strong></td>
                    <td>${a.department || '—'}</td>
                    <td>${formatDate(a.date)}</td>
                  </tr>`).join('') : '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No upcoming appointments</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-body" style="text-align:center;">
          <p style="color:var(--text-muted);margin-bottom:12px;">No data loaded yet? Seed the database with demo patients.</p>
          <button class="btn btn-primary" onclick="seedData()">Load Demo Data</button>
        </div>
      </div>
    `);
  } catch (e) {
    setContent(`<div class="empty-state"><div class="empty-icon">⚠️</div><p>Could not reach API — is the backend running?<br><code>uvicorn main:app --reload</code></p></div>`);
  }
}

async function seedData() {
  try {
    const res = await api('/seed', { method: 'POST' });
    toast(res.message, 'success');
    renderDashboard();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ── Patients ─────────────────────────────────────────────────────────────────
async function renderPatients(search = '') {
  setContent('<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading patients…</p></div>');
  try {
    const url = search ? `/patients/?search=${encodeURIComponent(search)}` : '/patients/';
    const patients = await api(url);

    setContent(`
      <div class="section-header">
        <h2>Patients</h2>
        <button class="btn btn-primary" onclick="openAddPatientModal()">+ Add Patient</button>
      </div>
      <div class="search-bar">
        <input class="search-input" id="patient-search" placeholder="Search by name or email…" value="${search}" />
        <button class="btn btn-outline" onclick="renderPatients(document.getElementById('patient-search').value)">Search</button>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>DOB</th><th>Gender</th><th>Blood Type</th><th>Phone</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${patients.length ? patients.map(p => `
                <tr>
                  <td>
                    <strong>${p.first_name} ${p.last_name}</strong>
                    <br><small style="color:var(--text-muted)">${p.email || '—'}</small>
                  </td>
                  <td>${p.date_of_birth}</td>
                  <td>${p.gender || '—'}</td>
                  <td>${p.blood_type || '—'}</td>
                  <td>${p.phone || '—'}</td>
                  <td>
                    <button class="btn btn-sm btn-outline" onclick="openPatientDetail(${p.id})">View</button>
                    <button class="btn btn-sm btn-danger" onclick="deletePatient(${p.id})">Delete</button>
                  </td>
                </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:32px">No patients found</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `);

    document.getElementById('patient-search').addEventListener('keydown', e => {
      if (e.key === 'Enter') renderPatients(e.target.value);
    });
  } catch (e) {
    toast(e.message, 'error');
  }
}

function openAddPatientModal() {
  document.getElementById('modal-title').textContent = 'Add New Patient';
  document.getElementById('modal-body').innerHTML = `
    <form id="patient-form">
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">First Name *</label>
          <input class="form-control" name="first_name" required />
        </div>
        <div class="form-group">
          <label class="form-label">Last Name *</label>
          <input class="form-control" name="last_name" required />
        </div>
        <div class="form-group">
          <label class="form-label">Date of Birth *</label>
          <input class="form-control" type="date" name="date_of_birth" required />
        </div>
        <div class="form-group">
          <label class="form-label">Gender</label>
          <select class="form-control" name="gender">
            <option value="">Select…</option>
            <option>Male</option><option>Female</option><option>Other</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-control" type="email" name="email" />
        </div>
        <div class="form-group">
          <label class="form-label">Phone</label>
          <input class="form-control" name="phone" />
        </div>
        <div class="form-group">
          <label class="form-label">Blood Type</label>
          <select class="form-control" name="blood_type">
            <option value="">Select…</option>
            ${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b => `<option>${b}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Allergies</label>
          <input class="form-control" name="allergies" placeholder="e.g. Penicillin, Latex" />
        </div>
        <div class="form-group form-full">
          <label class="form-label">Address</label>
          <input class="form-control" name="address" />
        </div>
        <div class="form-group form-full">
          <label class="form-label">Medical History</label>
          <textarea class="form-control" name="medical_history"></textarea>
        </div>
      </div>
    </form>
  `;
  document.getElementById('modal-confirm').onclick = submitAddPatient;
  document.getElementById('modal-confirm').textContent = 'Add Patient';
  openModal();
}

async function submitAddPatient() {
  const form = document.getElementById('patient-form');
  const data = Object.fromEntries(new FormData(form));
  Object.keys(data).forEach(k => { if (!data[k]) delete data[k]; });
  try {
    await api('/patients/', { method: 'POST', body: JSON.stringify(data) });
    toast('Patient added successfully', 'success');
    closeModal();
    renderPatients();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function openPatientDetail(id) {
  try {
    const [patient, vitals, risk] = await Promise.all([
      api(`/patients/${id}`),
      api(`/vitals/patient/${id}?limit=1`),
      api(`/vitals/assess/${id}`),
    ]);

    const latest = vitals[0];
    const riskColor = { low: '#16a34a', moderate: '#d97706', high: '#dc2626' }[risk.risk_level] || '#64748b';

    document.getElementById('modal-title').textContent = `${patient.first_name} ${patient.last_name}`;
    document.getElementById('modal-body').innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px">
        ${[
          ['Date of Birth', patient.date_of_birth],
          ['Gender', patient.gender || '—'],
          ['Blood Type', patient.blood_type || '—'],
          ['Phone', patient.phone || '—'],
          ['Email', patient.email || '—'],
          ['Allergies', patient.allergies || 'None'],
        ].map(([l, v]) => `<div><div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em">${l}</div><div style="font-weight:600;margin-top:2px">${v}</div></div>`).join('')}
      </div>
      ${patient.medical_history ? `<div style="background:#f8fafc;border-radius:8px;padding:14px;margin-bottom:16px"><div style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;margin-bottom:6px">Medical History</div><p style="font-size:13.5px">${patient.medical_history}</p></div>` : ''}

      ${latest ? `
        <div style="margin-bottom:6px;font-weight:600;font-size:13.5px">Latest Vitals <small style="color:var(--text-muted);font-weight:400">(${formatDate(latest.recorded_at)})</small></div>
        <div class="vital-grid">
          ${latest.heart_rate ? `<div class="vital-tile"><div class="vital-tile-label">Heart Rate</div><div class="vital-tile-value">${latest.heart_rate}</div><div class="vital-tile-unit">bpm</div></div>` : ''}
          ${latest.systolic_bp ? `<div class="vital-tile"><div class="vital-tile-label">Blood Pressure</div><div class="vital-tile-value">${latest.systolic_bp}/${latest.diastolic_bp}</div><div class="vital-tile-unit">mmHg</div></div>` : ''}
          ${latest.oxygen_saturation ? `<div class="vital-tile"><div class="vital-tile-label">SpO₂</div><div class="vital-tile-value">${latest.oxygen_saturation}</div><div class="vital-tile-unit">%</div></div>` : ''}
          ${latest.glucose_level ? `<div class="vital-tile"><div class="vital-tile-label">Glucose</div><div class="vital-tile-value">${latest.glucose_level}</div><div class="vital-tile-unit">mg/dL</div></div>` : ''}
          ${latest.weight ? `<div class="vital-tile"><div class="vital-tile-label">Weight</div><div class="vital-tile-value">${latest.weight}</div><div class="vital-tile-unit">kg</div></div>` : ''}
          ${risk.bmi ? `<div class="vital-tile"><div class="vital-tile-label">BMI</div><div class="vital-tile-value">${risk.bmi}</div><div class="vital-tile-unit">${risk.bmi_category}</div></div>` : ''}
        </div>` : '<p style="color:var(--text-muted);font-size:13px">No vital signs recorded yet.</p>'}

      <div class="risk-panel ${risk.risk_level}">
        <div class="risk-header">
          <span style="font-size:20px">${{ low: '✅', moderate: '⚠️', high: '🔴' }[risk.risk_level]}</span>
          <span class="risk-title" style="color:${riskColor}">Risk Level: ${risk.risk_level.toUpperCase()}</span>
        </div>
        ${risk.risk_factors.length ? `<div style="margin-bottom:10px"><div style="font-size:12px;font-weight:600;margin-bottom:6px;color:var(--text-muted)">RISK FACTORS</div><ul class="risk-list">${risk.risk_factors.map(f => `<li>${f}</li>`).join('')}</ul></div>` : ''}
        <div><div style="font-size:12px;font-weight:600;margin-bottom:6px;color:var(--text-muted)">RECOMMENDATIONS</div><ul class="risk-list">${risk.recommendations.map(r => `<li>${r}</li>`).join('')}</ul></div>
      </div>
    `;
    document.getElementById('modal-confirm').textContent = 'Record Vitals';
    document.getElementById('modal-confirm').onclick = () => { closeModal(); openRecordVitalsModal(id); };
    openModal();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function deletePatient(id) {
  if (!confirm('Delete this patient? This will also remove all their appointments and vital records.')) return;
  try {
    await api(`/patients/${id}`, { method: 'DELETE' });
    toast('Patient deleted', 'success');
    renderPatients();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ── Appointments ─────────────────────────────────────────────────────────────
async function renderAppointments() {
  setContent('<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading appointments…</p></div>');
  try {
    const appts = await api('/appointments/');
    const patients = await api('/patients/');
    const patientMap = Object.fromEntries(patients.map(p => [p.id, `${p.first_name} ${p.last_name}`]));

    setContent(`
      <div class="section-header">
        <h2>Appointments</h2>
        <button class="btn btn-primary" onclick="openAddAppointmentModal(${JSON.stringify(patients).replace(/"/g, '&quot;')})">+ Schedule Appointment</button>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Patient</th><th>Doctor</th><th>Department</th><th>Date & Time</th><th>Reason</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${appts.length ? appts.map(a => `
                <tr>
                  <td><strong>${patientMap[a.patient_id] || `#${a.patient_id}`}</strong></td>
                  <td>${a.doctor_name}</td>
                  <td>${a.department || '—'}</td>
                  <td>${formatDate(a.appointment_date)}</td>
                  <td>${a.reason || '—'}</td>
                  <td>${statusBadge(a.status)}</td>
                  <td>
                    <button class="btn btn-sm btn-outline" onclick="updateApptStatus(${a.id}, '${a.status}')">Status</button>
                    <button class="btn btn-sm btn-danger" onclick="deleteAppt(${a.id})">Delete</button>
                  </td>
                </tr>`).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:32px">No appointments found</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `);
  } catch (e) {
    toast(e.message, 'error');
  }
}

function openAddAppointmentModal(patients) {
  document.getElementById('modal-title').textContent = 'Schedule Appointment';
  document.getElementById('modal-body').innerHTML = `
    <form id="appt-form">
      <div class="form-grid">
        <div class="form-group form-full">
          <label class="form-label">Patient *</label>
          <select class="form-control" name="patient_id" required>
            <option value="">Select patient…</option>
            ${patients.map(p => `<option value="${p.id}">${p.first_name} ${p.last_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Doctor Name *</label>
          <input class="form-control" name="doctor_name" placeholder="Dr. …" required />
        </div>
        <div class="form-group">
          <label class="form-label">Department</label>
          <select class="form-control" name="department">
            <option value="">Select…</option>
            ${['General Practice','Cardiology','Neurology','Endocrinology','Pulmonology','Orthopedics','Oncology','Pediatrics','Psychiatry','Radiology'].map(d => `<option>${d}</option>`).join('')}
          </select>
        </div>
        <div class="form-group form-full">
          <label class="form-label">Date & Time *</label>
          <input class="form-control" type="datetime-local" name="appointment_date" required />
        </div>
        <div class="form-group form-full">
          <label class="form-label">Reason for Visit</label>
          <textarea class="form-control" name="reason"></textarea>
        </div>
      </div>
    </form>
  `;
  document.getElementById('modal-confirm').textContent = 'Schedule';
  document.getElementById('modal-confirm').onclick = submitAddAppointment;
  openModal();
}

async function submitAddAppointment() {
  const form = document.getElementById('appt-form');
  const data = Object.fromEntries(new FormData(form));
  Object.keys(data).forEach(k => { if (!data[k]) delete data[k]; });
  data.patient_id = parseInt(data.patient_id);
  if (data.appointment_date) data.appointment_date = new Date(data.appointment_date).toISOString();
  try {
    await api('/appointments/', { method: 'POST', body: JSON.stringify(data) });
    toast('Appointment scheduled', 'success');
    closeModal();
    renderAppointments();
  } catch (e) {
    toast(e.message, 'error');
  }
}

function updateApptStatus(id, current) {
  const statuses = ['scheduled', 'completed', 'cancelled', 'no_show'];
  document.getElementById('modal-title').textContent = 'Update Appointment Status';
  document.getElementById('modal-body').innerHTML = `
    <div class="form-group">
      <label class="form-label">New Status</label>
      <select class="form-control" id="new-status">
        ${statuses.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
      </select>
    </div>
    <div class="form-group" style="margin-top:14px">
      <label class="form-label">Notes</label>
      <textarea class="form-control" id="appt-notes" placeholder="Optional notes…"></textarea>
    </div>
  `;
  document.getElementById('modal-confirm').textContent = 'Update';
  document.getElementById('modal-confirm').onclick = async () => {
    const status = document.getElementById('new-status').value;
    const notes = document.getElementById('appt-notes').value;
    try {
      await api(`/appointments/${id}`, { method: 'PUT', body: JSON.stringify({ status, notes: notes || undefined }) });
      toast('Appointment updated', 'success');
      closeModal();
      renderAppointments();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  openModal();
}

async function deleteAppt(id) {
  if (!confirm('Delete this appointment?')) return;
  try {
    await api(`/appointments/${id}`, { method: 'DELETE' });
    toast('Appointment deleted', 'success');
    renderAppointments();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ── Vitals ───────────────────────────────────────────────────────────────────
async function renderVitals() {
  setContent('<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading vitals…</p></div>');
  try {
    const [vitals, patients] = await Promise.all([api('/vitals/?limit=50'), api('/patients/')]);
    const patientMap = Object.fromEntries(patients.map(p => [p.id, `${p.first_name} ${p.last_name}`]));

    setContent(`
      <div class="section-header">
        <h2>Vital Signs</h2>
        <button class="btn btn-primary" onclick="openRecordVitalsModal(null, ${JSON.stringify(patients).replace(/"/g, '&quot;')})">+ Record Vitals</button>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Patient</th><th>Heart Rate</th><th>BP (mmHg)</th><th>SpO₂</th><th>Temp °C</th><th>Glucose</th><th>BMI</th><th>Recorded</th></tr>
            </thead>
            <tbody>
              ${vitals.length ? vitals.map(v => {
                const bmi = (v.weight && v.height) ? (v.weight / ((v.height / 100) ** 2)).toFixed(1) : '—';
                return `
                <tr>
                  <td><strong>${patientMap[v.patient_id] || `#${v.patient_id}`}</strong></td>
                  <td>${v.heart_rate ? v.heart_rate + ' bpm' : '—'}</td>
                  <td>${(v.systolic_bp && v.diastolic_bp) ? `${v.systolic_bp}/${v.diastolic_bp}` : '—'}</td>
                  <td>${v.oxygen_saturation ? v.oxygen_saturation + '%' : '—'}</td>
                  <td>${v.temperature || '—'}</td>
                  <td>${v.glucose_level ? v.glucose_level + ' mg/dL' : '—'}</td>
                  <td>${bmi}</td>
                  <td>${formatDate(v.recorded_at)}</td>
                </tr>`;
              }).join('') : '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:32px">No vital signs recorded</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `);
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function openRecordVitalsModal(preselectedId, patients) {
  if (!patients) patients = await api('/patients/');
  document.getElementById('modal-title').textContent = 'Record Vital Signs';
  document.getElementById('modal-body').innerHTML = `
    <form id="vitals-form">
      <div class="form-grid">
        <div class="form-group form-full">
          <label class="form-label">Patient *</label>
          <select class="form-control" name="patient_id" required>
            <option value="">Select patient…</option>
            ${patients.map(p => `<option value="${p.id}" ${p.id === preselectedId ? 'selected' : ''}>${p.first_name} ${p.last_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Heart Rate (bpm)</label>
          <input class="form-control" type="number" name="heart_rate" min="0" max="300" />
        </div>
        <div class="form-group">
          <label class="form-label">Systolic BP (mmHg)</label>
          <input class="form-control" type="number" name="systolic_bp" min="0" />
        </div>
        <div class="form-group">
          <label class="form-label">Diastolic BP (mmHg)</label>
          <input class="form-control" type="number" name="diastolic_bp" min="0" />
        </div>
        <div class="form-group">
          <label class="form-label">Temperature (°C)</label>
          <input class="form-control" type="number" name="temperature" step="0.1" min="30" max="45" />
        </div>
        <div class="form-group">
          <label class="form-label">SpO₂ (%)</label>
          <input class="form-control" type="number" name="oxygen_saturation" min="0" max="100" step="0.1" />
        </div>
        <div class="form-group">
          <label class="form-label">Weight (kg)</label>
          <input class="form-control" type="number" name="weight" step="0.1" min="0" />
        </div>
        <div class="form-group">
          <label class="form-label">Height (cm)</label>
          <input class="form-control" type="number" name="height" step="0.1" min="0" />
        </div>
        <div class="form-group">
          <label class="form-label">Fasting Glucose (mg/dL)</label>
          <input class="form-control" type="number" name="glucose_level" min="0" />
        </div>
        <div class="form-group form-full">
          <label class="form-label">Notes</label>
          <textarea class="form-control" name="notes"></textarea>
        </div>
      </div>
    </form>
  `;
  document.getElementById('modal-confirm').textContent = 'Save Vitals';
  document.getElementById('modal-confirm').onclick = submitRecordVitals;
  openModal();
}

async function submitRecordVitals() {
  const form = document.getElementById('vitals-form');
  const raw = Object.fromEntries(new FormData(form));
  const data = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === '') continue;
    data[k] = ['patient_id', 'heart_rate', 'systolic_bp', 'diastolic_bp',
                'weight', 'height', 'glucose_level'].includes(k) ? parseFloat(v) : v;
    if (k === 'temperature' || k === 'oxygen_saturation') data[k] = parseFloat(v);
  }
  try {
    await api('/vitals/', { method: 'POST', body: JSON.stringify(data) });
    toast('Vitals recorded', 'success');
    closeModal();
    renderVitals();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ── Modal helpers ────────────────────────────────────────────────────────────
function openModal() {
  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

// ── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  navigate(window.location.hash || '#dashboard');
});
