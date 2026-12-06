
// URL ของ Google Apps Script Web App
const API_URL = "https://script.google.com/macros/s/AKfycbyv34hufw2n72HG_zIH3v9ILKI0Wv_inmnqshk_YIyiDy_PsdvMunJsK7pSUQy3dmlzOg/exec";

const STATUSES = ["มาปกติ", "ลาป่วย", "ลากิจ", "เข้าสาย", "ไปราชการ", "ไม่ทราบสาเหตุ"];

const COLORS = {
  "มาปกติ": "#16834a",
  "ลาป่วย": "#3978bd",
  "ลากิจ": "#3978bd",
  "เข้าสาย": "#b77908",
  "ไปราชการ": "#7654a6",
  "ไม่ทราบสาเหตุ": "#c0443d"
};

let people = [];
let records = {};
let currentView = "attendance";
let sessionToken = sessionStorage.getItem("chiangyai_admin_session") || "";

const $ = id => document.getElementById(id);
const today = new Date().toLocaleDateString("en-CA");

$("workDate").value = today;

// เชื่อมต่อ Google Apps Script API
async function api(action, payload = {}) {
  if (API_URL.startsWith("PASTE_")) {
    throw new Error("ยังไม่ได้ตั้งค่า URL ของ Google Apps Script ใน app.js");
  }

  const response = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify({
      action,
      token: sessionToken,
      ...payload
    })
  });

  const data = await response.json();

  if (!data.ok) {
    throw new Error(data.error || "เกิดข้อผิดพลาด");
  }

  return data;
}

// แสดงหน้าระบบ
function showApp() {
  $("loginScreen").classList.add("hidden");
  $("appMain").classList.remove("hidden");
}

// แสดงหน้าเข้าสู่ระบบ
function showLogin() {
  $("appMain").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
}

// เข้าสู่ระบบผู้ดูแล
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  $("loginError").textContent = "";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "login",
        username: $("loginUser").value,
        password: $("loginPass").value
      })
    });

    const data = await response.json();

    if (!data.ok) {
      throw new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
    }

    sessionToken = data.token;

    sessionStorage.setItem("chiangyai_admin_session", sessionToken);

    $("loginPass").value = "";

    // แก้ไขคำสั่งที่ผิดจากโค้ดเดิม
    showApp();
    await loadAll();

  } catch (err) {
    $("loginError").textContent = err.message;
  }
});

// ออกจากระบบ
$("logoutButton").addEventListener("click", async () => {
  try {
    await api("logout");
  } catch (e) {
    // ออกจากระบบในหน้าเว็บแม้ API จะมีปัญหา
  }

  sessionToken = "";
  sessionStorage.removeItem("chiangyai_admin_session");

  people = [];
  records = {};

  showLogin();
});

// โหลดข้อมูลทั้งหมด
async function loadAll() {
  try {
    const data = await api("getAll");

    people = data.people || [];
    records = data.records || {};

  } catch (e) {
    $("saveMessage").textContent = e.message;
    people = people.length ? people : [];
  }

  render();
}

// ตรวจสอบสถานะของบุคลากร
function selectedStatus(personId) {
  return (records[$("workDate").value] || {})[personId] || "";
}

// แสดงข้อมูลในตาราง
function render() {
  const q = ($("searchPeople").value || "").toLowerCase();

  const shown = people.filter(p =>
    (p.name + " " + p.role + " " + p.dept).toLowerCase().includes(q)
  );

  $("attendanceRows").innerHTML = shown.map((p, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><b>${esc(p.name)}</b></td>
      <td>${esc(p.role || "-")} / ${esc(p.dept || "-")}</td>
      <td>
        <select data-person="${esc(p.id)}">
          <option value="">-- เลือกสถานะ --</option>
          ${STATUSES.map(s => `
            <option ${selectedStatus(p.id) === s ? "selected" : ""}>${s}</option>
          `).join("")}
        </select>
      </td>
    </tr>
  `).join("") || `
    <tr>
      <td colspan="4">ยังไม่มีรายชื่อบุคลากร กรุณาเพิ่มรายชื่อก่อนเริ่มใช้งาน</td>
    </tr>
  `;

  $("peopleRows").innerHTML = people.map(p => `
    <tr>
      <td><b>${esc(p.name)}</b></td>
      <td>${esc(p.role || "-")}</td>
      <td>${esc(p.dept || "-")}</td>
      <td>
        <button class="secondary" data-edit="${esc(p.id)}">แก้ไข</button>
        <button class="danger" data-delete="${esc(p.id)}">ลบ</button>
      </td>
    </tr>
  `).join("");

  renderStats();
}

// สรุปสถิติ
function renderStats() {
  const day = records[$("workDate").value] || {};

  const counts = Object.fromEntries(
    STATUSES.map(s => [s, 0])
  );

  people.forEach(p => {
    const s = day[p.id] || "ไม่ทราบสาเหตุ";
    counts[s] = (counts[s] || 0) + 1;
  });

  $("stats").innerHTML = STATUSES.map(s => `
    <div class="stat">
      <span>${s}</span>
      <b style="color:${COLORS[s]}">${counts[s] || 0}</b>
    </div>
  `).join("");
}

// ป้องกัน HTML ที่ไม่ปลอดภัย
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// เปลี่ยนแท็บ
document.querySelectorAll(".tab").forEach(b => {
  b.addEventListener("click", () => {
    currentView = b.dataset.view;

    document.querySelectorAll(".tab").forEach(x => {
      x.classList.toggle("active", x === b);
    });

    ["attendance", "people", "reports"].forEach(v => {
      $(v + "View").classList.toggle("hidden", v !== currentView);
    });

    if (currentView === "reports") {
      loadReports();
    }
  });
});

// เปลี่ยนวันที่และค้นหารายชื่อ
$("workDate").addEventListener("change", render);
$("searchPeople").addEventListener("input", render);

// บันทึกการเช็คชื่อ
$("saveAttendance").addEventListener("click", async () => {
  const day = {};

  document.querySelectorAll("#attendanceRows select").forEach(s => {
    day[s.dataset.person] = s.value || "ไม่ทราบสาเหตุ";
  });

  $("saveMessage").textContent = "กำลังบันทึก...";

  try {
    await api("saveAttendance", {
      date: $("workDate").value,
      attendance: day
    });

    records[$("workDate").value] = day;

    $("saveMessage").textContent = "บันทึกเรียบร้อยแล้ว";

    renderStats();

  } catch (e) {
    $("saveMessage").textContent = e.message;
  }
});

// เพิ่มบุคลากร
$("addPerson").addEventListener("click", () => openPerson());

// เปิดแบบฟอร์มบุคลากร
function openPerson(p = {}) {
  $("personForm").reset();

  $("personId").value = p.id || "";
  $("personName").value = p.name || "";
  $("personRole").value = p.role || "";
  $("personDept").value = p.dept || "";

  $("dialogTitle").textContent = p.id
    ? "แก้ไขข้อมูลบุคลากร"
    : "เพิ่มบุคลากร";

  $("personDialog").showModal();
}

// บันทึกบุคลากร
$("personForm").addEventListener("submit", async e => {
  e.preventDefault();

  const p = {
    id: $("personId").value || crypto.randomUUID(),
    name: $("personName").value.trim(),
    role: $("personRole").value.trim(),
    dept: $("personDept").value.trim()
  };

  try {
    await api("savePerson", { person: p });

    const i = people.findIndex(x => x.id === p.id);

    if (i < 0) {
      people.push(p);
    } else {
      people[i] = p;
    }

    $("personDialog").close();

    render();

  } catch (err) {
    alert(err.message);
  }
});

// แก้ไขและลบบุคลากร
$("peopleRows").addEventListener("click", async e => {
  const id = e.target.dataset.edit || e.target.dataset.delete;

  if (!id) return;

  const p = people.find(x => x.id === id);

  if (e.target.dataset.edit) {
    openPerson(p);

  } else if (confirm(`ยืนยันลบ ${p.name} ?`)) {
    try {
      await api("deletePerson", { id });

      people = people.filter(x => x.id !== id);

      render();

    } catch (err) {
      alert(err.message);
    }
  }
});

// โหลดรายงาน
$("refreshReport").addEventListener("click", loadReports);

async function loadReports() {
  try {
    const d = await api("getReports");

    $("reportRows").innerHTML = (d.reports || []).map(r => `
      <tr>
        <td>${esc(r.date)}</td>
        ${STATUSES.map(s => `<td>${r.counts[s] || 0}</td>`).join("")}
      </tr>
    `).join("") || `
      <tr><td colspan="7">ยังไม่มีประวัติ</td></tr>
    `;

  } catch (e) {
    $("reportRows").innerHTML = `
      <tr><td colspan="7">${esc(e.message)}</td></tr>
    `;
  }
}

// ตรวจสอบ Session เมื่อเปิดเว็บไซต์
if (sessionToken) {
  showApp();
  loadAll();
} else {
  showLogin();
}
