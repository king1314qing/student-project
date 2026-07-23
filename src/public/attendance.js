const attendanceStatusLabel = { signedIn: '已签到', cancelled: '已取消' };
const weekdayLabel = ['日', '一', '二', '三', '四', '五', '六'];

async function loadAttendance() {
  const month = $('#attendance-month').value || state.attendanceMonth;
  state.attendanceMonth = month;
  $('#attendance-month').value = month;
  const data = await request(`/attendance/monthly?month=${encodeURIComponent(month)}`);
  renderAttendance(data);
}

function renderAttendance(data) {
  const canEdit = ['admin', 'editor'].includes(state.user?.role);
  const head = $('#attendance-head');
  const body = $('#attendance-table');
  head.replaceChildren();
  body.replaceChildren();
  const headerRow = document.createElement('tr');
  headerRow.append(createAttendanceHeader('学生', 'attendance-student-column'));
  headerRow.append(createAttendanceHeader('学号', 'attendance-number-column'));
  headerRow.append(createAttendanceHeader('本月签到', 'attendance-count-column'));
  data.days.forEach((day) => {
    const header = createAttendanceHeader(`${day.day}日`, 'attendance-day-column');
    header.title = `${day.date} 星期${weekdayLabel[day.weekday]}`;
    header.classList.toggle('attendance-weekend', day.weekday === 0 || day.weekday === 6);
    headerRow.append(header);
  });
  head.append(headerRow);
  const totalSigned = data.students.reduce((total, student) => total + student.signedCount, 0);
  $('#attendance-count').textContent = `${data.month} · 共 ${totalSigned} 次签到 · ${data.students.length} 名学生`;

  if (!data.students.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = data.days.length + 3;
    cell.textContent = '暂无可签到的学生';
    cell.className = 'attendance-empty-row';
    row.append(cell);
    body.append(row);
    return;
  }

  data.students.forEach((student) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    nameCell.innerHTML = '<span class="student-name"></span><span class="student-contact"></span>';
    nameCell.querySelector('.student-name').textContent = student.fullName;
    nameCell.querySelector('.student-contact').textContent = student.className || '未填写班级';
    row.append(nameCell);
    const numberCell = document.createElement('td');
    numberCell.textContent = student.studentNumber;
    row.append(numberCell);
    const countCell = document.createElement('td');
    countCell.className = 'attendance-count-cell';
    countCell.textContent = `${student.signedCount} 次`;
    row.append(countCell);

    data.days.forEach((day) => {
      const cell = document.createElement('td');
      cell.className = 'attendance-cell';
      const status = student.attendance[day.date];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `attendance-toggle attendance-${status || 'empty'}`;
      button.textContent = attendanceStatusLabel[status] || '签到';
      button.title = `${student.fullName} · ${day.date} · ${attendanceStatusLabel[status] || '点击签到'}`;
      button.disabled = !canEdit;
      if (canEdit) button.addEventListener('click', () => toggleAttendance(student, day.date));
      cell.append(button);
      row.append(cell);
    });
    body.append(row);
  });
}

function createAttendanceHeader(text, className) {
  const header = document.createElement('th');
  header.textContent = text;
  header.className = className;
  return header;
}

async function toggleAttendance(student, date) {
  try {
    const result = await request(`/attendance/${student.id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
    showToast(result.status === 'signedIn' ? `${student.fullName} 已签到` : `${student.fullName} 已取消签到`);
    await loadAttendance();
  } catch (error) {
    showToast(error.message);
  }
}

function shiftAttendanceMonth(offset) {
  const [year, month] = state.attendanceMonth.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1 + offset, 1));
  state.attendanceMonth = next.toISOString().slice(0, 7);
  $('#attendance-month').value = state.attendanceMonth;
  loadAttendance().catch((error) => showToast(error.message));
}

document.addEventListener('DOMContentLoaded', () => {
  $('#attendance-month').addEventListener('change', () => {
    state.attendanceMonth = $('#attendance-month').value;
    loadAttendance().catch((error) => showToast(error.message));
  });
  $('#attendance-prev').addEventListener('click', () => shiftAttendanceMonth(-1));
  $('#attendance-next').addEventListener('click', () => shiftAttendanceMonth(1));
  $('#refresh-attendance').addEventListener('click', () => loadAttendance().catch((error) => showToast(error.message)));
});
