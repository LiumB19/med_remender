let currentPatientIndex = null;
const socket = io("http://localhost:3000");
const SCHEDULE_LABELS = ['Pagi','Siang','Malam'];
const SCHEDULE_DEFAULTS = ['08:00','13:00','20:00'];
const COLORS = [
  {bg:'#dbeafe',fg:'#1d4ed8'},{bg:'#dcfce7',fg:'#15803d'},
  {bg:'#fce7f3',fg:'#be185d'},{bg:'#fef3c7',fg:'#b45309'},
  {bg:'#e0f2fe',fg:'#0369a1'},{bg:'#f0fdf4',fg:'#16a34a'},
  {bg:'#fdf4ff',fg:'#9333ea'},{bg:'#fff7ed',fg:'#c2410c'}
];
const API = "http://localhost:3000/api";
let isUpdating = false;
let patients = [];
console.log("CLICK SAVE JADWAL");
socket.on('patient:new', () => {
  console.log("Pasien baru masuk 🔥");
  fetchPatients();
});

socket.on('patient:update', () => {
  if (!isUpdating) { // 🔥 FILTER
    fetchPatients();
  }
});
function getInitials(name) {
  return name.split(' ').slice(0,2).map(n=>n[0]).join('').toUpperCase();
}
function getColor(idx) { return COLORS[idx % COLORS.length]; }

function statusBadge(s) {
  if (s === 'done') return '<span class="badge ok">Sudah Minum</span>';
  if (s === 'late') return '<span class="badge pending">Menunggu</span>';
  if (s === 'miss') return '<span class="badge critical">Tidak Minum</span>';
  return '<span class="badge pending">Belum Waktu</span>';
}

function getStatus(p) {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (!p.schedule) return 'pending';

  const times = p.schedule.split(',').map(t => {
    const [h, m] = t.trim().split(':').map(Number);
    return h * 60 + m;
  });

  const isTimeNow = times.some(t => Math.abs(nowMinutes - t) <= 30);

  // 🔥 BELUM WAKTU
  if (!isTimeNow) return 'pending';

  // 🔥 SUDAH RESPON
  if (p.status === 'ok') return 'done';

  // 🔥 BELUM RESPON
  if (p.status === 'pending') return 'late';

  // 🔥 TIDAK RESPON
  if (p.status === 'miss') return 'miss';

  return 'pending';
}
function progBar(val) {
  const cls = val>=80?'g':val>=60?'a':'r';
  return `<div class="prog-wrap"><div class="prog-track"><div class="prog-fill ${cls}" style="width:${val}%"></div></div><span class="prog-pct">${val}%</span></div>`;
}

function renderTable(tbodyId, data) {
  const tbody = document.getElementById(tbodyId);
  if(!tbody) return;
  tbody.innerHTML = data.map((p,i)=>{
    const c = getColor(i);
    return `<tr onclick="openDetail(${i})">
      <td>
        <div class="patient-info">
          <div class="p-avatar" style="background:${c.bg};color:${c.fg}">${getInitials(p.name)}</div>
          <div><div class="p-name">${p.name}</div><div class="p-id">${p.id}</div></div>
        </div>
      </td>
      <td><span style="background:#eef2ff; color:#4338ca; padding:4px 8px;border-radius:6px; font-size:12px;">${p.diagnosa}</span></td>
      <td style="font-size:12px;color:var(--text2);font-family:var(--mono)">${p.drug}</td>
      <td style="font-size:12px;font-family:var(--mono)">${p.schedule}</td>
      <td>${statusBadge(p.status)}</td>
      <td>
        <div class="action-btns">
          <div class="act-btn view" data-tip="Detail" onclick="event.stopPropagation();openDetail(${i})">👁</div>
          <div class="act-btn msg" data-tip="Kirim Pesan" onclick="event.stopPropagation();showToast('Pesan dikirim ke ${p.name}','💬')">💬</div>
          <div class="act-btn warn" data-tip="Tandai Berisiko" onclick="event.stopPropagation();showToast('${p.name} ditandai berisiko','⚠️')">⚠️</div>
        </div>
      </td>
    </tr>`;
  }).join('');
}

let filteredPatients = [...patients];
async function fetchPatients() {
  try {
    const res = await fetch(API + "/patients");
    const data = await res.json();

    patients = data.map(p => ({
    id: 'RS-' + p.id,
    real_id: p.id,
    name: p.nama,
    diagnosa: p.diagnosa || '-',
    drug: p.obat,
    schedule: p.jadwal,
    telegram_id: p.telegram_id,
    compliance: 80,
    status: p.status || 'pending',

    // 🔥 FIX DI SINI
    doctor: p.dokter || '-',
    note: p.catatan || '-',
    gender: p.jenis_kelamin || '-',
    tanggal_lahir: p.tanggal_lahir || '-'
    }));

    filteredPatients = [...patients];

    // ✅ render di sini (BENAR)
    renderTable('patientTableBody', filteredPatients);
    renderTable('patientTableBody2', filteredPatients);
  } catch (err) {
    console.error("Gagal fetch:", err);
  }
}

function renderReportList() {
  const el = document.getElementById('reportList');

  el.innerHTML = patients.map((p, i) => {
    return `
      <div class="report-item">
        <div class="report-left">
          <div class="report-name">${p.name}</div>
          <div class="report-drug">${p.drug}</div>
        </div>

        <div class="report-right">
          <div class="report-bar">
            <div class="report-fill" style="width:${p.compliance}%"></div>
          </div>
          <span>${p.compliance}%</span>
        </div>
      </div>
    `;
  }).join('');
}
// ===== FILTER & SEARCH =====
function filterTable(type, el) {
  document.querySelectorAll('.filter-tab').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  if(type==='semua') filteredPatients = [...patients];
  else if(type==='kritis') filteredPatients = patients.filter(p=>p.status==='miss');
  else if(type==='ok') filteredPatients = patients.filter(p=>p.status==='ok');
  else filteredPatients = patients.filter(p=>p.status==='pending');
}
function sortTable(val) {
  if(val.includes('Nama')) filteredPatients.sort((a,b)=>a.name.localeCompare(b.name));
  else if(val.includes('Kepatuhan')) filteredPatients.sort((a,b)=>a.compliance-b.compliance);
  else filteredPatients.sort((a,b)=>a.status.localeCompare(b.status));
}
function searchPatients(q) {
  if (!q) {
    filteredPatients = [...patients];
  } else {
    filteredPatients = patients.filter(p =>
      p.name.toLowerCase().includes(q.toLowerCase()) ||
      p.id.toLowerCase().includes(q.toLowerCase()) ||
      p.drug.toLowerCase().includes(q.toLowerCase())
    );
  }

  // 🔥 WAJIB: render ulang
  renderTable('patientTableBody', filteredPatients);
}

async function fetchReport() {
  try {
    const res = await fetch(API + "/dashboard/report"); // ✅ FIX
    const data = await res.json();

    document.getElementById('total-patients').textContent = data.total;
    document.getElementById('total-done').textContent = data.done;
    document.getElementById('total-pending').textContent = data.pending;

  } catch (err) {
    console.error("Error report:", err);
  }
}

// ===== DETAIL MODAL =====
const LOG_DATA = [
  [{type:'ok',text:'Sudah minum Amlodipine — respons pasien','time':'08:03'},
   {type:'bot',text:'Reminder dikirim bot pagi','time':'08:00'},
   {type:'miss',text:'Tidak merespons reminder malam','time':'20:30'},
   {type:'bot',text:'Follow-up otomatis dikirim','time':'20:31'},
   {type:'ok',text:'Respons: sudah diminum setelah follow-up','time':'20:45'}],
  [{type:'bot',text:'Reminder pagi dikirim','time':'07:00'},
   {type:'miss',text:'Belum merespons','time':'07:30'},
   {type:'bot',text:'Follow-up dikirim','time':'07:31'},
   {type:'ok',text:'Respons diterima','time':'08:10'}],
  [{type:'bot',text:'Reminder pagi dikirim','time':'09:00'},
   {type:'miss',text:'Tidak ada respons','time':'09:30'},
   {type:'bot',text:'Follow-up ke-1 dikirim','time':'09:31'},
   {type:'miss',text:'Masih tidak merespons — tandai berisiko','time':'10:00'}],
];

function openDetail(idx) {
  currentPatientIndex = idx;
  const p = patients[idx];
  const c = getColor(idx);

  document.getElementById('modalAvatar').style.cssText =
    `background:${c.bg};color:${c.fg};width:46px;height:46px;border-radius:50%;
     display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;`;

  document.getElementById('modalAvatar').textContent = getInitials(p.name);
  document.getElementById('modalName').textContent = p.name;
  document.getElementById('modalId').textContent = p.id;

  const logs = LOG_DATA[Math.min(idx, LOG_DATA.length - 1)];

  document.getElementById('modalBody').innerHTML = `
  <div class="info-grid">

    <div class="info-box">
      <div class="info-box-label">Diagnosa</div>
      <div class="info-box-val">${p.diagnosa || '-'}</div>
    </div>

    <div class="info-box">
      <div class="info-box-label">Obat</div>
      <div class="info-box-val">${p.drug}</div>
    </div>

    <div class="info-box">
      <div class="info-box-label">Jadwal</div>
      <div class="info-box-val">${p.schedule}</div>
    </div>

    <div class="info-box">
      <div class="info-box-label">Telegram ID</div>
      <div class="info-box-val">${p.telegram_id || '-'}</div>
    </div>

    <div class="info-box">
      <div class="info-box-label">Jenis Kelamin</div>
      <div class="info-box-val">${p.gender || '-'}</div>
    </div>

    <div class="info-box">
      <div class="info-box-label">Dokter</div>
      <div class="info-box-val">${p.doctor || '-'}</div>
    </div>

    <div class="info-box" style="grid-column: span 2;">
      <div class="info-box-label">Catatan</div>
      <div class="info-box-val">${p.note || '-'}</div>
    </div>
  </div>
`;

  document.getElementById('detailModal').classList.add('show');
}
function closeModal(e) {
  if (e.target.id === 'detailModal') {
    document.getElementById('detailModal').classList.remove('show');
  }
}
function closeAddModal(e) {
  if(e.target===document.getElementById('addModal')) document.getElementById('addModal').classList.remove('show');
}
function openAddModal() {
  document.getElementById('addModal').classList.add('show');

  const doseSelect = document.getElementById('f-dose');

  if (doseSelect) {
    updateScheduleFields(doseSelect.value);
  }
}

function enableEditSchedule(idx) {
  document.getElementById('modalBody').innerHTML += `
    <div class="edit-schedule-box">
      <h4>Edit Jadwal</h4>

      <div class="form-group">
        <label>Frekuensi</label>
        <select id="edit-dose" onchange="updateEditScheduleFields(this.value)">
          <option value="1">1x sehari</option>
          <option value="2">2x sehari</option>
          <option value="3">3x sehari</option>
        </select>
      </div>

      <div id="edit-schedule-fields"></div>

      <button class="btn-save-schedule" onclick="event.stopPropagation(); saveSchedule(${idx})">Simpan Jadwal</button> 
      </button>
    </div>
  `;

  // 🔥 langsung tampilkan default 1x
  updateEditScheduleFields(1);
}
function updateEditScheduleFields(count) {
  const n = parseInt(count);
  const container = document.getElementById('edit-schedule-fields');

  let html = '';

  if (n === 1) {
    html = `
      <div class="form-group">
        <label>Pagi</label>
        <input type="time" value="08:00">
      </div>
    `;
  }

  // 🔥 FIX DI SINI (2x = PAGI + MALAM)
  else if (n === 2) {
    html = `
      <div class="form-group">
        <label>Pagi</label>
        <input type="time" value="08:00">
      </div>

      <div class="form-group">
        <label>Malam</label>
        <input type="time" value="20:00">
      </div>
    `;
  }

  else {
    html = `
      <div class="form-group">
        <label>Pagi</label>
        <input type="time" value="08:00">
      </div>

      <div class="form-group">
        <label>Siang</label>
        <input type="time" value="13:00">
      </div>

      <div class="form-group">
        <label>Malam</label>
        <input type="time" value="20:00">
      </div>
    `;
  }

  container.innerHTML = html;
}
// ✅ FIX saveSchedule() — perbaiki catch + hapus setTimeout nyasar
async function saveSchedule(idx) {
  const p = patients[idx];

  const inputs = document.querySelectorAll('#edit-schedule-fields input');
  const times = [];
  inputs.forEach(i => { if (i.value) times.push(i.value); });
  const jadwal = times.join(', ');

  if (!jadwal) {
    showToast("Jadwal kosong!", "❌");
    return;
  }

  try {
    isUpdating = true; // 🔥 LOCK

    await fetch(API + "/patients/" + p.real_id, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jadwal })
    });

    showToast("Jadwal berhasil diupdate", "✅");

    // 🔥 TUTUP MODAL
    document.getElementById('detailModal').classList.remove('show');

    fetchPatients();

    setTimeout(() => {
      isUpdating = false; // 🔓 unlock
    }, 1000);

  } catch (err) {
    console.error(err);
    showToast("Gagal update", "❌");
    isUpdating = false;
  }
}

function updateScheduleFields(count) {
  console.log("Schedule update:", count);

  const n = parseInt(count);
  const container = document.getElementById('schedule-fields');

  let html = '';
  // If 1 or 2: one form-row; if 3: one row of 2 + one row of 1 full
  if(n === 1) {
    html = `<div class="form-row">
      <div class="form-group">
        <label class="form-label">Jadwal Minum — ${SCHEDULE_LABELS[0]}</label>
        <input type="time" class="form-input schedule-time" id="f-t1" value="${SCHEDULE_DEFAULTS[0]}">
      </div>
      <div class="form-group"></div>
    </div>`;
  } else if(n === 2) {
    html = `<div class="form-row">
      <div class="form-group">
        <label class="form-label">Jadwal Minum — ${SCHEDULE_LABELS[0]}</label>
        <input type="time" class="form-input schedule-time" id="f-t1" value="${SCHEDULE_DEFAULTS[0]}">
      </div>
      <div class="form-group">
        <label class="form-label">Jadwal Minum — ${SCHEDULE_LABELS[2]}</label>
        <input type="time" class="form-input schedule-time" id="f-t2" value="${SCHEDULE_DEFAULTS[2]}">
      </div>
    </div>`;
  } else {
    html = `<div class="form-row">
      <div class="form-group">
        <label class="form-label">Jadwal Minum — ${SCHEDULE_LABELS[0]}</label>
        <input type="time" class="form-input schedule-time" id="f-t1" value="${SCHEDULE_DEFAULTS[0]}">
      </div>
      <div class="form-group">
        <label class="form-label">Jadwal Minum — ${SCHEDULE_LABELS[1]}</label>
        <input type="time" class="form-input schedule-time" id="f-t2" value="${SCHEDULE_DEFAULTS[1]}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Jadwal Minum — ${SCHEDULE_LABELS[2]}</label>
        <input type="time" class="form-input schedule-time" id="f-t3" value="${SCHEDULE_DEFAULTS[2]}">
      </div>
      <div class="form-group"></div>
    </div>`;
  }
  container.innerHTML = html;
}

async function saveNewPatient() {
  const name = document.getElementById('f-name').value;
  const drug = document.getElementById('f-drug').value;
  const diagnosa = document.getElementById('f-diagnosa').value;
  const telegramId = document.getElementById('f-telegram').value;

  // 🔥 FIX DI SINI
  const tanggal_lahir = document.getElementById('f-dob').value;
  const jenis_kelamin = document.getElementById('f-gender').value;
  const dokter = document.getElementById('f-doctor').value;
  const catatan = document.getElementById('f-note').value;

  const times = Array.from(document.querySelectorAll('.schedule-time'))
    .map(i => i.value)
    .filter(Boolean);

  const schedule = times.join(', ');

  // 🔥 DEBUG WAJIB
  console.log({
    name,
    drug,
    diagnosa,
    telegramId,
    tanggal_lahir,
    jenis_kelamin,
    dokter,
    catatan
  });

  if (!name || !drug || !schedule) {
    showToast('Isi data wajib!', '❌');
    return;
  }

  try {
    const res = await fetch(API + "/patients", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        nama: name,
        obat: drug,
        jadwal: schedule,
        diagnosa: diagnosa,
        telegram_id: telegramId,
        tanggal_lahir: tanggal_lahir,
        jenis_kelamin: jenis_kelamin,
        dokter: dokter,
        catatan: catatan,
        user_id: 1
      })
    });

    const data = await res.json();

    showToast("Pasien berhasil ditambahkan", "✅");

    document.getElementById('addModal').classList.remove('show');

    fetchPatients();

  } catch (err) {
    console.error(err);
    showToast("Gagal tambah pasien", "❌");
  }
}

// ===== REMINDER DATA =====

function renderReminders() {
  function html(items, noRespMode) {
    return items.map(r=>`
      <div class="rem-item">
        <span class="rem-time">${r.time}</span>
        <div class="rem-info">
          <div class="rem-name">${r.name}</div>
          <div class="rem-drug">${r.drug}</div>
        </div>
        <div class="rem-status">
          ${noRespMode
            ? `<button class="send-btn unsent" onclick="showToast('Follow-up dikirim ke ${r.name}','📩')">Follow-up</button>`
            : r.sent
              ? `<span class="send-btn sent">✓ Terkirim</span>`
              : `<button class="send-btn unsent" onclick="sendReminder(this,'${r.name}')">Kirim</button>`
          }
        </div>
      </div>`).join('');
  }
  document.getElementById('remMorning').innerHTML = html(remData.morning, false);
  document.getElementById('remAfternoon').innerHTML = html(remData.afternoon, false);
  document.getElementById('remEvening').innerHTML = html(remData.evening, false);
}

async function fetchReminders() {
  const res = await fetch(API + "/patients/reminders");
  const data = await res.json();

  const list = data.flatMap(p => 
    p.jam.split(',').map(j => ({
      nama: p.nama,
      obat: p.obat,
      jam: j.trim(),
      sent: false
    }))
  );

  const morning = list.filter(r => r.jam < "12:00");
  const afternoon = list.filter(r => r.jam >= "12:00" && r.jam < "17:00");
  const evening = list.filter(r => r.jam >= "17:00");

  function render(items) {
  return items.map(r => `
    <div class="rem-item">
      <span class="rem-time">${r.jam}</span>
      <div class="rem-info">
        <div class="rem-name">${r.nama}</div>
        <div class="rem-drug">${r.obat}</div>
      </div>

      <!-- TANPA TOMBOL -->
      <div class="rem-status"></div>

    </div>
  `).join('');
  }

  document.getElementById('remMorning').innerHTML = render(morning);
  document.getElementById('remAfternoon').innerHTML = render(afternoon);
  document.getElementById('remEvening').innerHTML = render(evening);
}
fetchReminders();

function enableEdit(idx) {
  const p = patients[idx];

  document.getElementById('modalBody').innerHTML = `
    <div class="form-group">
      <label>Nama</label>
      <input id="edit-name" value="${p.name}">
    </div>

    <div class="form-group">
      <label>Obat</label>
      <input id="edit-drug" value="${p.drug}">
    </div>

    <div class="form-group">
      <label>Jadwal</label>
      <input id="edit-schedule" value="${p.schedule}">
    </div>

    <div class="form-group">
      <label>Telegram ID</label>
      <input id="edit-telegram" value="${p.telegram_id || ''}">
    </div>

    <div style="margin-top:20px; display:flex; gap:10px;">
      <button onclick="saveEdit(${idx})">💾 Simpan</button>
    </div>
  `;
}

async function saveEdit(idx) {
  const p = patients[idx];

  const nama = document.getElementById('edit-name').value;
  const obat = document.getElementById('edit-drug').value;
  const jadwal = document.getElementById('edit-schedule').value;
  const telegram_id = document.getElementById('edit-telegram').value;

  try {
    await fetch(API + "/patients/" + p.id.replace('RS-',''), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        nama,
        obat,
        jadwal,
        telegram_id
      })
    });

    showToast("Data berhasil diupdate", "✅");

    document.getElementById('detailModal').classList.remove('show');

    fetchPatients();

  } catch (err) {
    console.error(err);
    showToast("Gagal update", "❌");
  }
}

async function sendReminder(btn, id) {
  await fetch(API + "/patients/send/" + id, {
    method: "POST"
  });

  btn.classList.replace('unsent','sent');
  btn.textContent = '✓ Terkirim';
}

// ===== REPORT =====
const weekDays = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
const weekData = [76,82,79,88,84,91,84];

function renderWeekChart() {
  const el = document.getElementById('weekChart');
  if(!el) return;
  const max = Math.max(...weekData);
  el.innerHTML = weekData.map((v,i)=>`
    <div class="bar-wrap">
      <div class="bar teal" style="height:${(v/max)*100}%"></div>
      <span class="bar-lbl">${weekDays[i]}</span>
    </div>`).join('');
}
renderWeekChart();

// controller


function renderReportTable() {
  const el = document.getElementById('reportTableBody');
  if(!el) return;
  el.innerHTML = patients.map((p,i)=>{
    const c = getColor(i);
    const days = dayCompliance[i] || [1,1,1,1,1,1,1];
    const total = days.filter(Boolean).length;
    return `<tr>
      <td><div class="patient-info">
        <div class="p-avatar" style="background:${c.bg};color:${c.fg}">${getInitials(p.name)}</div>
        <div><div class="p-name">${p.name}</div><div class="p-id">${p.diagnosa}</div></div>
      </div></td>
      ${days.map(d=>`<td style="text-align:center">${d?'<span style="color:var(--green)">✓</span>':'<span style="color:var(--red)">✗</span>'}</td>`).join('')}
      <td><span style="font-family:var(--mono);font-weight:700;color:${total>=6?'var(--green)':total>=4?'var(--amber)':'var(--red)'}">${total}/7</span></td>
    </tr>`;
  }).join('');
}
renderReportTable();

async function fetchWeeklyReport() {
  const res = await fetch(API + "/dashboard/weekly");
  const data = await res.json();

  const grouped = {};

  data.forEach(row => {
    if (!grouped[row.id]) {
      grouped[row.id] = {
        name: row.nama,
        days: [0,0,0,0,0,0,0]
      };
    }

    if (row.date) {
      const d = new Date(row.date).getDay(); // 0-6
      grouped[row.id].days[d] = row.status === 'sudah' ? 1 : 0;
    }
  });

  renderWeeklyTable(grouped);
}

function renderWeeklyTable(data) {
  const el = document.getElementById('reportList');

  el.innerHTML = Object.values(data).map(p => {
    const total = p.days.filter(d => d === 1).length;

    return `
      <div class="report-row">
        <div class="report-name">${p.name}</div>

        <div class="report-days">
          ${p.days.map(d => d
            ? '<span class="ok">✓</span>'
            : '<span class="no">✗</span>'
          ).join('')}
        </div>

        <div class="report-total">${total}/7</div>
      </div>
    `;
  }).join('');
}

// ===== PAGE NAVIGATION =====
const pageTitles = {
  dashboard:'Dashboard',
  reminder:'Jadwal Reminder',
  report:'Laporan',
};

function showPage(id, navEl) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+id).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  navEl.classList.add('active');
  document.getElementById('pageTitle').innerHTML = `${pageTitles[id]} <span>${pageSubtitles[id]}</span>`;
  // Animate bars when report page opens
  if(id==='report'){
    setTimeout(()=>{
      document.querySelectorAll('#page-report .prog-fill[data-w]').forEach(b=>{
        b.style.width = b.dataset.w;
      });
    }, 200);
  }
}

async function fetchReport() {
  try {
    const res = await fetch(API + "/dashboard/report");
    const data = await res.json();

    document.getElementById('total-patients').textContent = data.total;
    document.getElementById('total-done').textContent = data.done;
    document.getElementById('total-pending').textContent = data.pending;

  } catch (err) {
    console.error("Error report:", err);
  }
}

// ===== TOAST =====
function showToast(msg, icon='✅') {
  const container = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span class="toast-icon">${icon}</span><span style="flex:1">${msg}</span><span class="toast-close" onclick="this.parentElement.remove()">✕</span>`;
  container.appendChild(t);
  setTimeout(()=>{ t.style.animation='toastIn .3s ease reverse'; setTimeout(()=>t.remove(),300); }, 3500);
}

socket.on('reminder:sent', (data) => {
  showToast(`Reminder dikirim ke ${data.nama} (${data.jam})`, "📩");
  fetchReminders();
});

setInterval(() => {
  renderTable('patientTableBody', filteredPatients);
}, 60000); 

socket.on('patient:new', fetchReport);
socket.on('patient:update', fetchReport);
socket.on('reminder:sent', fetchReport);
// Initial toast
renderTable('patientTableBody', filteredPatients);
renderTable('patientTableBody2', filteredPatients);
fetchPatients();
fetchReport();
fetchWeeklyReport();