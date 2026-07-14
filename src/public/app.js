const state = { accessToken: sessionStorage.getItem('accessToken'), refreshToken: sessionStorage.getItem('refreshToken'), user: null, page: 1, totalPages: 1, students: [] };
const statusLabel = { active: '在读', prospective: '意向报名', graduated: '已结业', withdrawn: '已退学' };

const $ = (selector) => document.querySelector(selector);
const loginView = $('#login-view');
const appView = $('#app-view');
const modal = $('#student-modal');

function setVisible(element, visible) { element.classList.toggle('hidden', !visible); }
function showToast(message) { const toast = $('#toast'); toast.textContent = message; setVisible(toast, true); window.setTimeout(() => setVisible(toast, false), 2800); }
function readError(payload) { return payload?.error?.message || '请求未能完成，请稍后再试。'; }

async function request(path, options = {}, retry = true) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  if (state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;
  const response = await fetch(path, { ...options, headers });
  if (response.status === 401 && retry && state.refreshToken && path !== '/auth/refresh') {
    const refreshed = await refreshSession();
    if (refreshed) return request(path, options, false);
  }
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) throw new Error(readError(payload));
  return payload.data;
}

async function refreshSession() {
  try {
    const response = await fetch('/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: state.refreshToken }) });
    const payload = await response.json();
    if (!response.ok || !payload.success) throw new Error();
    applyTokens(payload.data);
    return true;
  } catch { signOut(false); return false; }
}

function applyTokens(data) { state.accessToken = data.accessToken; state.refreshToken = data.refreshToken; state.user = data.user; sessionStorage.setItem('accessToken', state.accessToken); sessionStorage.setItem('refreshToken', state.refreshToken); }
function signOut(shouldRevoke = true) { const token = state.refreshToken; state.accessToken = null; state.refreshToken = null; state.user = null; sessionStorage.removeItem('accessToken'); sessionStorage.removeItem('refreshToken'); setVisible(appView, false); setVisible(loginView, true); if (shouldRevoke && token) fetch('/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: token }) }); }

function formatDate(value) { if (!value) return '—'; const date = new Date(value); try { return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(date); } catch { return date.toLocaleDateString('zh-CN'); } }
function dateInput(value) { return value ? new Date(value).toISOString().slice(0, 10) : ''; }
function emptyToUndefined(value) { const trimmed = typeof value === 'string' ? value.trim() : value; return trimmed === '' ? undefined : trimmed; }
const auditActionLabel = { create: '新增', update: '修改', archive: '归档', restore: '恢复', revert: '回滚' };
const auditFieldLabel = { fullName: '姓名', gender: '性别', dateOfBirth: '出生日期', email: '邮箱', phone: '电话', address: '地址', guardianName: '监护人', guardianPhone: '监护人电话', guardianRelation: '监护人关系', enrollmentDate: '入学日期', program: '项目', courseHours: '课时', className: '班级', schoolName: '学校', gradeLevel: '年级', enrollmentSource: '报名来源', advisorName: '顾问', followUpAt: '跟进日期', learningGoals: '学习目标', emergencyName: '紧急联系人', emergencyPhone: '紧急电话', emergencyRelation: '紧急联系人关系', status: '状态', notes: '备注', deletedAt: '归档状态' };

async function loadDashboard() { const data = await request('/students/dashboard'); $('#metric-total').textContent = data.total; $('#metric-active').textContent = data.byStatus.active; $('#metric-prospective').textContent = data.byStatus.prospective; $('#metric-graduated').textContent = data.byStatus.graduated; }
async function loadStudents() {
  const params = new URLSearchParams({ page: String(state.page), pageSize: '10' });
  const search = $('#search-input').value.trim(); const status = $('#status-filter').value;
  if (search) params.set('search', search); if (status) params.set('status', status); if ($('#archive-filter').value === 'archived') params.set('includeArchived', 'true');
  const data = await request(`/students?${params}`); state.students = data.items; state.totalPages = data.pagination.totalPages;
  $('#student-count').textContent = `${data.pagination.total} 条记录`; $('#page-info').textContent = `第 ${data.pagination.page} / ${data.pagination.totalPages} 页`; $('#prev-page').disabled = state.page <= 1; $('#next-page').disabled = state.page >= state.totalPages;
  renderStudents(data.items);
}
async function loadAuditLogs() {
  const data = await request('/audit-logs/students?page=1&pageSize=50');
  renderAuditLogs(data.items);
}
function renderAuditLogs(logs) {
  const tbody = $('#audit-table'); tbody.replaceChildren();
  if (!logs.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 6; cell.textContent = '暂无学生变更记录'; cell.style.textAlign = 'center'; cell.style.padding = '34px'; cell.style.color = '#6b7280'; row.append(cell); tbody.append(row); return; }
  logs.forEach((log) => { const row = document.createElement('tr'); const changedFields = Object.keys(log.changedFields || {}).map((field) => auditFieldLabel[field] || field).join('、') || '—'; const actor = log.actor?.username || log.actor?.email || '—'; row.innerHTML = '<td></td><td></td><td><span class="student-name"></span><span class="student-contact"></span></td><td></td><td></td><td><button class="small-action revert-action" type="button">还原本次修改</button></td>'; const cells = row.querySelectorAll('td'); cells[0].textContent = formatDate(log.createdAt); cells[1].textContent = auditActionLabel[log.action] || log.action; cells[2].querySelector('.student-name').textContent = log.student?.fullName || '—'; cells[2].querySelector('.student-contact').textContent = log.student?.studentNumber || '—'; cells[3].textContent = actor; cells[4].textContent = changedFields; row.querySelector('.revert-action').addEventListener('click', () => revertAuditLog(log)); tbody.append(row); });
}
async function revertAuditLog(log) { if (!window.confirm(`确认还原 ${log.student?.fullName || '该学生'} 的这次${auditActionLabel[log.action] || ''}操作吗？`)) return; try { await request(`/audit-logs/${log.id}/revert`, { method: 'POST' }); showToast('已还原本次修改，并生成新的回滚记录'); await Promise.all([loadAuditLogs(), loadStudents(), loadDashboard()]); } catch (error) { showToast(error.message); } }
function switchWorkspaceView(view) { const target = ['dashboard', 'students', 'audit'].includes(view) ? view : 'dashboard'; setVisible($('#dashboard'), target !== 'audit'); setVisible($('#students'), target === 'students'); setVisible($('#audit'), target === 'audit'); document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.getAttribute('href') === `#${target}`)); if (target === 'audit') loadAuditLogs().catch((error) => showToast(error.message)); }
function renderStudents(students) {
  const tbody = $('#students-table'); tbody.replaceChildren();
  if (!students.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 7; cell.textContent = '暂无匹配的学生档案'; cell.style.textAlign = 'center'; cell.style.padding = '34px'; cell.style.color = '#6b7280'; row.append(cell); tbody.append(row); return; }
  students.forEach((student) => { const row = document.createElement('tr');
    const isArchived = Boolean(student.deletedAt); row.innerHTML = `<td><span class="student-name"></span><span class="student-contact"></span></td><td></td><td></td><td></td><td></td><td><span class="status"></span></td><td><div class="row-actions"><button class="small-action" type="button">${isArchived ? '查看' : '编辑'}</button><button class="small-action ${isArchived ? 'restore' : 'danger'}" type="button">${isArchived ? '恢复' : '归档'}</button></div></td>`;
    const cells = row.querySelectorAll('td'); cells[0].querySelector('.student-name').textContent = student.fullName; cells[0].querySelector('.student-contact').textContent = student.email || student.phone || '未填写联系方式'; cells[1].textContent = student.studentNumber; cells[2].textContent = [student.program, student.schoolName, student.gradeLevel, student.className, student.courseHours ? `${student.courseHours} 课时` : ''].filter(Boolean).join(' · ') || '—'; cells[3].textContent = [student.guardianName, student.guardianPhone].filter(Boolean).join(' · ') || '—'; cells[4].textContent = formatDate(student.enrollmentDate); const badge = cells[5].querySelector('.status'); badge.textContent = isArchived ? '已归档' : statusLabel[student.status]; badge.classList.add(isArchived ? 'status-archived' : `status-${student.status}`);
    row.querySelector('.small-action').addEventListener('click', () => openStudentModal(student)); if (isArchived) row.querySelector('.restore').addEventListener('click', () => restoreStudent(student)); else row.querySelector('.danger').addEventListener('click', () => archiveStudent(student)); tbody.append(row);
  });
}
function openStudentModal(student) {
  const form = $('#student-form'); form.reset(); $('#student-form-error').textContent = ''; $('#student-id').value = student?.id || ''; $('#student-form-title').textContent = student ? `编辑：${student.fullName}` : '新建学生档案';
  if (student?.schoolName && !Array.from(form.elements.schoolName.options).some((option) => option.value === student.schoolName)) { const option = document.createElement('option'); option.value = student.schoolName; option.textContent = `${student.schoolName}（历史档案）`; form.elements.schoolName.append(option); }
  if (student?.gradeLevel && !Array.from(form.elements.gradeLevel.options).some((option) => option.value === student.gradeLevel)) { const option = document.createElement('option'); option.value = student.gradeLevel; option.textContent = `${student.gradeLevel}（历史档案）`; form.elements.gradeLevel.append(option); }
  const fields = ['fullName','gender','email','phone','address','guardianName','guardianPhone','guardianRelation','emergencyName','emergencyPhone','emergencyRelation','program','courseHours','className','schoolName','gradeLevel','enrollmentSource','advisorName','learningGoals','status','notes']; fields.forEach((name) => { form.elements[name].value = student?.[name] ?? ''; }); form.elements.dateOfBirth.value = dateInput(student?.dateOfBirth); form.elements.enrollmentDate.value = dateInput(student?.enrollmentDate) || new Date().toISOString().slice(0, 10); form.elements.followUpAt.value = dateInput(student?.followUpAt); setVisible(modal, true); form.elements.fullName.focus();
}
function closeStudentModal() { setVisible(modal, false); }
async function archiveStudent(student) { if (!window.confirm(`确认归档 ${student.fullName} 的学生档案吗？`)) return; try { await request(`/students/${student.id}`, { method: 'DELETE' }); showToast('学生档案已归档'); await Promise.all([loadStudents(), loadDashboard()]); } catch (error) { showToast(error.message); } }
async function restoreStudent(student) { if (!window.confirm(`确认恢复 ${student.fullName} 的学生档案吗？`)) return; try { await request(`/students/${student.id}/restore`, { method: 'POST' }); showToast('学生档案已恢复'); await loadStudents(); } catch (error) { showToast(error.message); } }
async function bootWorkspace() { const me = await request('/auth/me'); state.user = me; const canManage = me.role === 'admin' || me.role === 'manager'; const canAudit = me.role === 'manager' && me.email === 'manager@example.com'; $('#current-user').textContent = `${me.username || me.email} · ${me.role === 'admin' ? '管理员' : me.role === 'manager' ? '教务管理员' : '成员'}`; setVisible($('#audit-nav'), canAudit); setVisible($('#new-student-button'), canManage); setVisible(loginView, false); setVisible(appView, true); const loadResults = await Promise.all([loadDashboard().then(() => null).catch((error) => error), loadStudents().then(() => null).catch((error) => error)]); loadResults.filter(Boolean).forEach((error) => showToast(error.message || '部分数据加载失败，请刷新重试')); switchWorkspaceView(canAudit ? location.hash.slice(1) || 'dashboard' : location.hash.slice(1) === 'audit' ? 'dashboard' : location.hash.slice(1) || 'dashboard'); }

$('#login-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const error = $('#login-error'); error.textContent = ''; try { const result = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) }); applyTokens(result); await bootWorkspace(); } catch (err) { error.textContent = err.message; } });
$('#logout-button').addEventListener('click', () => signOut()); $('#new-student-button').addEventListener('click', () => openStudentModal()); $('#close-modal').addEventListener('click', closeStudentModal); $('#cancel-modal').addEventListener('click', closeStudentModal);
document.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', (event) => { event.preventDefault(); const view = item.getAttribute('href').slice(1); window.history.replaceState(null, '', `#${view}`); switchWorkspaceView(view); })); $('#refresh-audit').addEventListener('click', () => loadAuditLogs().catch((error) => showToast(error.message)));
modal.addEventListener('click', (event) => { if (event.target === modal) closeStudentModal(); });
$('#student-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; const id = $('#student-id').value; const data = Object.fromEntries(new FormData(form).entries()); Object.keys(data).forEach((key) => { data[key] = emptyToUndefined(data[key]); }); if (data.courseHours) data.courseHours = Number(data.courseHours); const error = $('#student-form-error'); error.textContent = ''; try { await request(id ? `/students/${id}` : '/students', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(data) }); closeStudentModal(); showToast(id ? '学生档案已更新' : '学生档案已创建'); await Promise.all([loadStudents(), loadDashboard()]); } catch (err) { error.textContent = err.message; } });
let searchTimer; $('#search-input').addEventListener('input', () => { window.clearTimeout(searchTimer); searchTimer = window.setTimeout(() => { state.page = 1; loadStudents().catch((error) => showToast(error.message)); }, 260); }); $('#status-filter').addEventListener('change', () => { state.page = 1; loadStudents().catch((error) => showToast(error.message)); }); $('#archive-filter').addEventListener('change', () => { state.page = 1; loadStudents().catch((error) => showToast(error.message)); }); $('#prev-page').addEventListener('click', () => { if (state.page > 1) { state.page -= 1; loadStudents().catch((error) => showToast(error.message)); } }); $('#next-page').addEventListener('click', () => { if (state.page < state.totalPages) { state.page += 1; loadStudents().catch((error) => showToast(error.message)); } });

if (state.accessToken) bootWorkspace().catch(() => signOut(false));
