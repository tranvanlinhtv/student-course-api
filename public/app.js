const alertBox = document.getElementById('alert-box');
const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.panel');

let studentPage = 1;
let coursePage = 1;

function showAlert(message, type = 'success') {
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
  setTimeout(() => {
    alertBox.className = 'alert hidden';
  }, 3500);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Có lỗi xảy ra.');
  return data;
}

// Chuyển tab
tabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    tabs.forEach((t) => t.classList.remove('active'));
    panels.forEach((p) => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`panel-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

// 1. Thống kê tổng quan & khóa học
async function loadStats() {
  const [{ overview }, { data }] = await Promise.all([
    api('/api/stats/overview'),
    api('/api/stats/courses'),
  ]);

  document.getElementById('ov-students').textContent = overview.totalStudents;
  document.getElementById('ov-courses').textContent = overview.totalCourses;
  document.getElementById('ov-enrollments').textContent = overview.totalEnrollments;
  document.getElementById('ov-avg').textContent =
    overview.averageGrade !== null ? overview.averageGrade : '--';

  const tbody = document.getElementById('stats-tbody');
  tbody.innerHTML = '';
  for (const c of data) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${c.course_code}</strong></td>
      <td>${c.title}</td>
      <td>${c.instructor}</td>
      <td>${c.credits}</td>
      <td>${c.student_count} / ${c.max_students}</td>
      <td>
        <div class="progress-wrap">
          <div class="progress-bar"><div class="progress-fill" style="width:${c.fill_rate}%"></div></div>
          <span>${c.fill_rate}%</span>
        </div>
      </td>
      <td>${c.avg_grade !== null ? c.avg_grade : 'Chưa có'}</td>
    `;
    tbody.appendChild(tr);
  }
}

// 2. Sinh viên
async function loadStudents() {
  const q = document.getElementById('st-search').value.trim();
  const params = new URLSearchParams({ page: studentPage, limit: 6 });
  if (q) params.set('q', q);

  const { data, pagination } = await api(`/api/students?${params.toString()}`);
  const tbody = document.getElementById('students-tbody');
  tbody.innerHTML = '';

  for (const s of data) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${s.student_code}</strong></td>
      <td>${s.full_name}</td>
      <td>${s.email}</td>
      <td>${s.major}</td>
      <td>${s.enrollment_year}</td>
      <td>${s.enrolled_courses}</td>
      <td><button class="btn btn-danger" data-del-student="${s.id}">Xóa</button></td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('[data-del-student]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/students/${btn.dataset.delStudent}`, { method: 'DELETE' });
        showAlert('Đã xóa sinh viên.');
        await refreshAll();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
  });

  renderPagination('students-pagination', pagination, (p) => {
    studentPage = p;
    loadStudents();
  });
}

document.getElementById('st-search').addEventListener('input', () => {
  studentPage = 1;
  loadStudents();
});

document.getElementById('student-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        studentCode: document.getElementById('st-code').value,
        fullName: document.getElementById('st-name').value,
        email: document.getElementById('st-email').value,
        major: document.getElementById('st-major').value,
        enrollmentYear: document.getElementById('st-year').value,
      }),
    });
    e.target.reset();
    document.getElementById('st-major').value = 'Công nghệ Thông tin';
    document.getElementById('st-year').value = '2024';
    showAlert('Thêm sinh viên thành công!');
    await refreshAll();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

// 3. Khóa học
async function loadCourses() {
  const q = document.getElementById('cr-search').value.trim();
  const params = new URLSearchParams({ page: coursePage, limit: 6 });
  if (q) params.set('q', q);

  const { data, pagination } = await api(`/api/courses?${params.toString()}`);
  const tbody = document.getElementById('courses-tbody');
  tbody.innerHTML = '';

  for (const c of data) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${c.course_code}</strong></td>
      <td>${c.title}</td>
      <td>${c.instructor}</td>
      <td>${c.credits}</td>
      <td>${c.enrolled_count} / ${c.max_students}</td>
      <td><button class="btn btn-danger" data-del-course="${c.id}">Xóa</button></td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('[data-del-course]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/courses/${btn.dataset.delCourse}`, { method: 'DELETE' });
        showAlert('Đã xóa khóa học.');
        await refreshAll();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
  });

  renderPagination('courses-pagination', pagination, (p) => {
    coursePage = p;
    loadCourses();
  });
}

document.getElementById('cr-search').addEventListener('input', () => {
  coursePage = 1;
  loadCourses();
});

document.getElementById('course-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/courses', {
      method: 'POST',
      body: JSON.stringify({
        courseCode: document.getElementById('cr-code').value,
        title: document.getElementById('cr-title').value,
        instructor: document.getElementById('cr-instructor').value,
        credits: document.getElementById('cr-credits').value,
        maxStudents: document.getElementById('cr-max').value,
      }),
    });
    e.target.reset();
    document.getElementById('cr-credits').value = '3';
    document.getElementById('cr-max').value = '40';
    showAlert('Tạo khóa học thành công!');
    await refreshAll();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

// 4. Đăng ký môn học (N-N)
async function loadEnrollments() {
  const [studentsRes, coursesRes, enrollRes] = await Promise.all([
    api('/api/students?limit=50'),
    api('/api/courses?limit=50'),
    api('/api/enrollments'),
  ]);

  const stSelect = document.getElementById('en-student');
  stSelect.innerHTML = studentsRes.data
    .map((s) => `<option value="${s.id}">${s.student_code} - ${s.full_name}</option>`)
    .join('');

  const crSelect = document.getElementById('en-course');
  crSelect.innerHTML = coursesRes.data
    .map(
      (c) =>
        `<option value="${c.id}">${c.course_code} - ${c.title} (${c.enrolled_count}/${c.max_students})</option>`
    )
    .join('');

  const tbody = document.getElementById('enrollments-tbody');
  tbody.innerHTML = '';
  for (const en of enrollRes.data) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${en.student_code}</strong> - ${en.student_name}</td>
      <td><strong>${en.course_code}</strong> - ${en.course_title}</td>
      <td>
        <input class="grade-input" type="number" step="0.1" min="0" max="10"
               value="${en.grade !== null ? en.grade : ''}" data-grade="${en.id}" placeholder="--" />
      </td>
      <td>
        <select data-status="${en.id}">
          <option value="enrolled" ${en.status === 'enrolled' ? 'selected' : ''}>Đang học</option>
          <option value="completed" ${en.status === 'completed' ? 'selected' : ''}>Hoàn thành</option>
          <option value="dropped" ${en.status === 'dropped' ? 'selected' : ''}>Đã hủy</option>
        </select>
      </td>
      <td>
        <button class="btn btn-sm" data-save-en="${en.id}">Lưu</button>
        <button class="btn btn-danger" data-del-en="${en.id}">Xóa</button>
      </td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('[data-save-en]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.saveEn;
      const gradeVal = tbody.querySelector(`[data-grade="${id}"]`).value;
      const statusVal = tbody.querySelector(`[data-status="${id}"]`).value;
      try {
        await api(`/api/enrollments/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            grade: gradeVal === '' ? null : Number(gradeVal),
            status: statusVal,
          }),
        });
        showAlert('Đã cập nhật điểm / trạng thái!');
        await refreshAll();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-del-en]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/enrollments/${btn.dataset.delEn}`, { method: 'DELETE' });
        showAlert('Đã hủy đăng ký môn học.');
        await refreshAll();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });
  });
}

document.getElementById('enrollment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/enrollments', {
      method: 'POST',
      body: JSON.stringify({
        studentId: document.getElementById('en-student').value,
        courseId: document.getElementById('en-course').value,
      }),
    });
    showAlert('Đăng ký môn học thành công!');
    await refreshAll();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

function renderPagination(containerId, pagination, onChange) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  if (pagination.totalPages <= 1) return;
  for (let p = 1; p <= pagination.totalPages; p++) {
    const btn = document.createElement('button');
    btn.textContent = p;
    if (p === pagination.page) btn.classList.add('active');
    btn.addEventListener('click', () => onChange(p));
    el.appendChild(btn);
  }
}

async function refreshAll() {
  await Promise.all([loadStats(), loadStudents(), loadCourses(), loadEnrollments()]);
}

refreshAll().catch((err) => showAlert(err.message, 'error'));
