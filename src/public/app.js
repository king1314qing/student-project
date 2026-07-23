const state = { accessToken: sessionStorage.getItem('accessToken'), refreshToken: sessionStorage.getItem('refreshToken'), user: null, page: 1, totalPages: 1, students: [], attendanceMonth: new Date().toISOString().slice(0, 7), visitLevel: 'middleSchool' };
const statusLabel = { active: '在读', prospective: '意向报名', graduated: '已结业', withdrawn: '已退学' };

const $ = (selector) => document.querySelector(selector);
const loginView = $('#login-view');
const appView = $('#app-view');
const modal = $('#student-modal');
const accountModal = $('#account-modal');

function setVisible(element, visible) { element.classList.toggle('hidden', !visible); }
function showToast(message) { const toast = $('#toast'); toast.textContent = message; setVisible(toast, true); window.setTimeout(() => setVisible(toast, false), 2800); }
function readError(payload) { return payload?.error?.message || '请求未能完成，请稍后再试。'; }

async function request(path, options = {}, retry = true) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = { ...(!isFormData && options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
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
const visitLevelLabel = { middleSchool: '初中生', highSchool: '高中生' };
const learningProfileConfig = {
  middleSchool: {
    scoreTitle: '目前分数',
    scores: ['语文', '英语', '数学', '科学', '政治'],
    questions: [
      ['学习困难', '在学业中最大的问题和困难是', ['学习没有动力', '学习缺乏方法', '学习不能坚持，没有毅力']],
      ['成绩持续时间', '目前成绩不理想的状况持续多久了', ['半学期之内', '一学期之内', '超过一学期以上']],
      ['语文弱项', '语文的弱项包括以下', ['基础题丢分', '阅读题丢分', '文言文、古诗丢分', '作文丢分']],
      ['数学弱项', '数学的弱项包括以下', ['选填丢分', '几何题丢分', '计算失误/粗心', '压轴题丢分', '举一反三能力不强']],
      ['英语弱项', '英语的弱项包括以下', ['听力丢分', '语法题丢分', '阅读题丢分', '完形填空丢分', '写作丢分', '单词记不住']],
      ['物化弱项', '物、化的弱项包括以下', ['选填丢分', '计算失误/粗心', '公式记不住', '举一反三能力不强']],
      ['考试时间紧张科目', '以下哪门科目考试时间分配紧张', ['语文', '数学', '英语', '科学', '政治']],
      ['课外辅导科目', '现有课外辅导科目安排', ['语文', '数学', '英语', '科学', '政治']],
      ['课外辅导形式', '现有课外辅导形式安排', ['1对1', '小班', '大班', '网课', '其他形式']],
      ['可学习时间', '在周中及周末可学习课程时间', ['周一至周五晚上', '周六上午', '周六下午', '周日上午', '周日下午']],
    ],
  },
  highSchool: {
    scoreTitle: '目前分数',
    scores: ['语文', '数学', '英语', '物理/历史', '化学/生物', '政治/地理'],
    questions: [
      ['学习困难', '在学业中最大的问题和困难是', ['学习没有动力', '学习缺乏方法', '学习不能坚持，没有毅力']],
      ['成绩持续时间', '目前成绩不理想的状况持续多久了', ['半学期之内', '一学期之内', '超过一学期以上']],
      ['语文弱项', '语文的弱项包括以下', ['基础题丢分', '阅读题丢分', '文言文、古诗丢分', '作文丢分']],
      ['数学弱项', '数学的弱项包括以下', ['选填丢分', '几何题丢分', '计算失误/粗心', '压轴题丢分', '举一反三能力不强']],
      ['英语弱项', '英语的弱项包括以下', ['听力丢分', '语法题丢分', '阅读题丢分', '完形填空丢分', '写作丢分', '单词记不住']],
      ['理科弱项', '物理/化学/生物的弱项包括以下', ['选填丢分', '审题不仔细', '计算失误/粗心', '公式记不住', '知识考点难以理解']],
      ['文科弱项', '政治/历史/地理的弱项包括以下', ['选择题丢分', '简答题答题不完整', '知识点琐碎记不住', '题目灵活，没有答题技巧']],
      ['考试时间紧张科目', '以下哪门科目考试时间分配紧张', ['语文', '数学', '英语', '物理', '化学', '生物', '政治', '历史', '地理']],
      ['课外辅导科目', '现有课外辅导科目安排', ['语文', '数学', '英语', '物理', '化学', '生物', '政治', '历史', '地理']],
      ['课外辅导形式', '现有课外辅导形式安排', ['1对1', '小班', '大班', '网课', '其他形式']],
      ['可学习时间', '在周中及周末可学习课程时间', ['周一至周五晚上', '周六上午', '周六下午', '周日上午', '周日下午']],
    ],
  },
};
function renderVisitLearningProfile() {
  const container = $('#visit-learning-profile'); const config = learningProfileConfig[state.visitLevel]; const canManage = ['admin', 'editor'].includes(state.user?.role); container.replaceChildren();
  const heading = document.createElement('h3'); heading.textContent = '学生学情信息'; container.append(heading);
  const scoreGroup = document.createElement('div'); scoreGroup.className = 'visit-score-group'; const scoreTitle = document.createElement('strong'); scoreTitle.textContent = config.scoreTitle; scoreGroup.append(scoreTitle);
  config.scores.forEach((subject) => { const label = document.createElement('label'); label.textContent = subject; const input = document.createElement('input'); input.type = 'text'; input.inputMode = 'decimal'; input.maxLength = 12; input.disabled = !canManage; input.dataset.learningScore = `${config.scoreTitle}-${subject}`; label.append(input); scoreGroup.append(label); }); container.append(scoreGroup);
  config.questions.forEach(([key, labelText, options], index) => { const group = document.createElement('fieldset'); group.className = 'visit-goals'; group.dataset.learningQuestion = key; const legend = document.createElement('legend'); legend.textContent = `${index + 1}. ${labelText}`; group.append(legend); options.forEach((option) => { const label = document.createElement('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.value = option; input.disabled = !canManage; label.append(input, document.createTextNode(option)); group.append(label); }); container.append(group); });
}
function collectLearningProfile() {
  const profile = {}; document.querySelectorAll('[data-learning-score]').forEach((input) => { if (input.value.trim()) profile[input.dataset.learningScore] = input.value.trim(); }); document.querySelectorAll('[data-learning-question]').forEach((group) => { const values = Array.from(group.querySelectorAll('input:checked')).map((input) => input.value); if (values.length) profile[group.dataset.learningQuestion] = values; }); return profile;
}
function learningProfileSummary(profile) {
  const entries = Object.entries(profile || {}); const scores = entries.filter(([key]) => key.includes('-')).map(([key, value]) => `${key.replace(/^.*-/, '')}:${value}`); const checked = entries.filter(([, value]) => Array.isArray(value)).reduce((total, [, value]) => total + value.length, 0); return [scores.join(' '), checked ? `已勾选 ${checked} 项` : '未填写'].filter(Boolean).join(' · ');
}
function updateVisitGoals() {
  const level = $('#visit-student-level').value;
  state.visitLevel = level;
  const middleGoals = $('#middle-school-goals'); const highGoals = $('#high-school-goals');
  setVisible(middleGoals, level === 'middleSchool'); setVisible(highGoals, level === 'highSchool');
  const canManage = ['admin', 'editor'].includes(state.user?.role);
  [middleGoals, highGoals].forEach((group) => group.querySelectorAll('input').forEach((input) => { input.disabled = !canManage || group.classList.contains('hidden'); }));
  renderVisitLearningProfile();
}
async function loadVisits() {
  const params = new URLSearchParams({ studentLevel: state.visitLevel });
  const search = $('#visit-search-input').value.trim(); if (search) params.set('search', search);
  const records = await request(`/student-visits?${params}`); $('#visit-count').textContent = `已登记 ${records.length} 条`; renderVisits(records);
}
function renderVisits(records) {
  const tbody = $('#visits-table'); tbody.replaceChildren();
  if (!records.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 8; cell.className = 'attendance-empty-row'; cell.textContent = '暂无已登记的来访学生'; row.append(cell); tbody.append(row); return; }
  records.forEach((record) => { const row = document.createElement('tr'); row.innerHTML = '<td></td><td></td><td><span class="student-name"></span></td><td></td><td></td><td></td><td></td><td></td>'; const cells = row.querySelectorAll('td'); cells[0].textContent = formatDate(record.createdAt); cells[1].textContent = visitLevelLabel[record.studentLevel]; cells[2].querySelector('.student-name').textContent = record.studentName; cells[3].textContent = record.schoolName || '—'; cells[4].textContent = record.guardianPhone || '—'; cells[5].textContent = (record.admissionGoals || []).join('、'); cells[6].textContent = record.targetSchoolName || '—'; cells[7].textContent = learningProfileSummary(record.learningProfile); tbody.append(row); });
}
async function loadAccounts() {
  const accounts = await request('/users');
  const tbody = $('#accounts-table'); tbody.replaceChildren();
  const roleLabel = { admin: '管理员', editor: '可修改', viewer: '可查阅', manager: '旧管理角色', user: '未分配' };
  accounts.forEach((account) => {
    const row = document.createElement('tr');
    row.innerHTML = '<td></td><td></td><td></td><td></td>';
    const cells = row.querySelectorAll('td');
    cells[0].textContent = account.username || '—';
    cells[1].textContent = account.email;
    cells[2].textContent = roleLabel[account.role] || account.role;
    cells[3].textContent = formatDate(account.createdAt);
    tbody.append(row);
  });
}
function openAccountModal() { $('#account-form').reset(); $('#account-form-error').textContent = ''; setVisible(accountModal, true); $('#account-form').elements.email.focus(); }
function closeAccountModal() { setVisible(accountModal, false); }
function renderAuditLogs(logs) {
  const tbody = $('#audit-table'); tbody.replaceChildren();
  if (!logs.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 6; cell.textContent = '暂无学生变更记录'; cell.style.textAlign = 'center'; cell.style.padding = '34px'; cell.style.color = '#6b7280'; row.append(cell); tbody.append(row); return; }
  logs.forEach((log) => { const row = document.createElement('tr'); const changedFields = Object.keys(log.changedFields || {}).map((field) => auditFieldLabel[field] || field).join('、') || '—'; const actor = log.actor?.username || log.actor?.email || '—'; row.innerHTML = '<td></td><td></td><td><span class="student-name"></span><span class="student-contact"></span></td><td></td><td></td><td><button class="small-action revert-action" type="button">还原本次修改</button></td>'; const cells = row.querySelectorAll('td'); cells[0].textContent = formatDate(log.createdAt); cells[1].textContent = auditActionLabel[log.action] || log.action; cells[2].querySelector('.student-name').textContent = log.student?.fullName || '—'; cells[2].querySelector('.student-contact').textContent = log.student?.studentNumber || '—'; cells[3].textContent = actor; cells[4].textContent = changedFields; row.querySelector('.revert-action').addEventListener('click', () => revertAuditLog(log)); tbody.append(row); });
}
async function revertAuditLog(log) { if (!window.confirm(`确认还原 ${log.student?.fullName || '该学生'} 的这次${auditActionLabel[log.action] || ''}操作吗？`)) return; try { await request(`/audit-logs/${log.id}/revert`, { method: 'POST' }); showToast('已还原本次修改，并生成新的回滚记录'); await Promise.all([loadAuditLogs(), loadStudents(), loadDashboard()]); } catch (error) { showToast(error.message); } }
function switchWorkspaceView(view) { const target = ['dashboard', 'visits', 'students', 'attendance', 'audit', 'accounts'].includes(view) ? view : 'dashboard'; setVisible($('#dashboard'), target !== 'visits' && target !== 'audit' && target !== 'attendance' && target !== 'accounts'); setVisible($('#visits'), target === 'visits'); setVisible($('#students'), target === 'students'); setVisible($('#attendance'), target === 'attendance'); setVisible($('#audit'), target === 'audit'); setVisible($('#accounts'), target === 'accounts'); document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.getAttribute('href') === `#${target}`)); if (target === 'visits') loadVisits().catch((error) => showToast(error.message)); if (target === 'audit') loadAuditLogs().catch((error) => showToast(error.message)); if (target === 'attendance') loadAttendance().catch((error) => showToast(error.message)); if (target === 'accounts') loadAccounts().catch((error) => showToast(error.message)); }
function renderStudents(students) {
  const tbody = $('#students-table'); tbody.replaceChildren();
  if (!students.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 7; cell.textContent = '暂无匹配的学生档案'; cell.style.textAlign = 'center'; cell.style.padding = '34px'; cell.style.color = '#6b7280'; row.append(cell); tbody.append(row); return; }
  students.forEach((student) => { const row = document.createElement('tr');
    const isArchived = Boolean(student.deletedAt); const canEdit = ['admin', 'editor'].includes(state.user?.role); const actions = canEdit ? `<button class="small-action" type="button">${isArchived ? '查看' : '编辑'}</button><button class="small-action ${isArchived ? 'restore' : 'danger'}" type="button">${isArchived ? '恢复' : '归档'}</button>` : '<button class="small-action" type="button">查看</button>'; row.innerHTML = `<td><span class="student-name"></span><span class="student-contact"></span></td><td></td><td></td><td></td><td></td><td><span class="status"></span></td><td><div class="row-actions">${actions}</div></td>`;
    const cells = row.querySelectorAll('td'); cells[0].querySelector('.student-name').textContent = student.fullName; cells[0].querySelector('.student-contact').textContent = student.email || student.phone || '未填写联系方式'; cells[1].textContent = student.studentNumber; cells[2].textContent = [student.program, student.schoolName, student.gradeLevel, student.className, student.courseHours ? `${student.courseHours} 课时` : ''].filter(Boolean).join(' · ') || '—'; cells[3].textContent = [student.guardianName, student.guardianPhone].filter(Boolean).join(' · ') || '—'; cells[4].textContent = formatDate(student.enrollmentDate); const badge = cells[5].querySelector('.status'); badge.textContent = isArchived ? '已归档' : statusLabel[student.status]; badge.classList.add(isArchived ? 'status-archived' : `status-${student.status}`);
    row.querySelector('.small-action').addEventListener('click', () => openStudentModal(student)); if (canEdit && isArchived) row.querySelector('.restore').addEventListener('click', () => restoreStudent(student)); else if (canEdit) row.querySelector('.danger').addEventListener('click', () => archiveStudent(student)); tbody.append(row);
  });
}
function openStudentModal(student) {
  const form = $('#student-form'); const canEdit = ['admin', 'editor'].includes(state.user?.role); form.reset(); Array.from(form.elements).forEach((element) => { element.disabled = !canEdit; }); $('#student-form-error').textContent = ''; $('#study-report-status').textContent = ''; $('#student-id').value = student?.id || ''; $('#student-form-title').textContent = student ? `${canEdit ? '编辑' : '查看'}：${student.fullName}` : '新建学生档案'; setVisible($('#study-report-upload'), Boolean(student) && canEdit); setVisible(form.querySelector('button[type="submit"]'), canEdit); $('#cancel-modal').textContent = canEdit ? '取消' : '关闭';
  if (student?.schoolName && !Array.from(form.elements.schoolName.options).some((option) => option.value === student.schoolName)) { const option = document.createElement('option'); option.value = student.schoolName; option.textContent = `${student.schoolName}（历史档案）`; form.elements.schoolName.append(option); }
  if (student?.gradeLevel && !Array.from(form.elements.gradeLevel.options).some((option) => option.value === student.gradeLevel)) { const option = document.createElement('option'); option.value = student.gradeLevel; option.textContent = `${student.gradeLevel}（历史档案）`; form.elements.gradeLevel.append(option); }
  const fields = ['fullName','gender','email','phone','address','guardianName','guardianPhone','guardianRelation','emergencyName','emergencyPhone','emergencyRelation','program','courseHours','className','schoolName','gradeLevel','enrollmentSource','advisorName','learningGoals','status','notes']; fields.forEach((name) => { form.elements[name].value = student?.[name] ?? ''; }); form.elements.dateOfBirth.value = dateInput(student?.dateOfBirth); form.elements.enrollmentDate.value = dateInput(student?.enrollmentDate) || new Date().toISOString().slice(0, 10); form.elements.followUpAt.value = dateInput(student?.followUpAt); setVisible(modal, true); form.elements.fullName.focus();
}
function closeStudentModal() { setVisible(modal, false); }
async function uploadStudyReport() {
  const id = $('#student-id').value; const file = $('#study-report-file').files[0]; const status = $('#study-report-status');
  if (!id) { status.textContent = '请先保存学生档案'; return; }
  if (!file) { status.textContent = '请先选择报告文件'; return; }
  const formData = new FormData(); formData.append('file', file); status.textContent = '正在上传…'; $('#upload-study-report').disabled = true;
  try { const report = await request(`/students/${id}/study-reports`, { method: 'POST', body: formData }); status.textContent = `已上传并加入知识库（${report.reportDate}）`; $('#study-report-file').value = ''; showToast('当日学习报告已加入学生知识库'); } catch (error) { status.textContent = error.message; } finally { $('#upload-study-report').disabled = false; }
}
async function archiveStudent(student) { if (!window.confirm(`确认归档 ${student.fullName} 的学生档案吗？`)) return; try { await request(`/students/${student.id}`, { method: 'DELETE' }); showToast('学生档案已归档'); await Promise.all([loadStudents(), loadDashboard()]); } catch (error) { showToast(error.message); } }
async function restoreStudent(student) { if (!window.confirm(`确认恢复 ${student.fullName} 的学生档案吗？`)) return; try { await request(`/students/${student.id}/restore`, { method: 'POST' }); showToast('学生档案已恢复'); await loadStudents(); } catch (error) { showToast(error.message); } }
async function bootWorkspace() { const me = await request('/auth/me'); state.user = me; const canManage = ['admin', 'editor'].includes(me.role); const canAudit = me.role === 'admin' && me.email === '301061948@qq.com'; const isAdmin = me.role === 'admin'; const roleLabel = { admin: '管理员', editor: '可修改', viewer: '可查阅', manager: '旧管理角色', user: '成员' }; $('#current-user').textContent = `${me.username || me.email} · ${roleLabel[me.role] || me.role}`; setVisible($('#audit-nav'), canAudit); setVisible($('#accounts-nav'), isAdmin); setVisible($('#new-student-button'), canManage); const visitForm = $('#visit-form'); Array.from(visitForm.elements).forEach((element) => { element.disabled = !canManage && element.name !== 'studentLevel'; }); setVisible(visitForm.querySelector('button[type="submit"]'), canManage); updateVisitGoals(); setVisible(loginView, false); setVisible(appView, true); const loadResults = await Promise.all([loadDashboard().then(() => null).catch((error) => error), loadStudents().then(() => null).catch((error) => error)]); loadResults.filter(Boolean).forEach((error) => showToast(error.message || '部分数据加载失败，请刷新重试')); const requestedView = location.hash.slice(1) || 'dashboard'; switchWorkspaceView((requestedView === 'audit' && !canAudit) || (requestedView === 'accounts' && !isAdmin) ? 'dashboard' : requestedView); }

$('#login-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const error = $('#login-error'); error.textContent = ''; try { const result = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) }); applyTokens(result); await bootWorkspace(); } catch (err) { error.textContent = err.message; } });
$('#logout-button').addEventListener('click', () => signOut()); $('#new-student-button').addEventListener('click', () => openStudentModal()); $('#close-modal').addEventListener('click', closeStudentModal); $('#cancel-modal').addEventListener('click', closeStudentModal); $('#new-account-button').addEventListener('click', openAccountModal); $('#close-account-modal').addEventListener('click', closeAccountModal); $('#cancel-account-modal').addEventListener('click', closeAccountModal);
$('#upload-study-report').addEventListener('click', uploadStudyReport);
document.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', (event) => { event.preventDefault(); const view = item.getAttribute('href').slice(1); window.history.replaceState(null, '', `#${view}`); switchWorkspaceView(view); })); $('#refresh-audit').addEventListener('click', () => loadAuditLogs().catch((error) => showToast(error.message)));
modal.addEventListener('click', (event) => { if (event.target === modal) closeStudentModal(); });
accountModal.addEventListener('click', (event) => { if (event.target === accountModal) closeAccountModal(); });
$('#student-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; const id = $('#student-id').value; const data = Object.fromEntries(new FormData(form).entries()); Object.keys(data).forEach((key) => { data[key] = emptyToUndefined(data[key]); }); if (data.courseHours) data.courseHours = Number(data.courseHours); const error = $('#student-form-error'); error.textContent = ''; try { await request(id ? `/students/${id}` : '/students', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(data) }); closeStudentModal(); showToast(id ? '学生档案已更新' : '学生档案已创建'); await Promise.all([loadStudents(), loadDashboard()]); } catch (err) { error.textContent = err.message; } });
$('#visit-student-level').addEventListener('change', () => { updateVisitGoals(); loadVisits().catch((error) => showToast(error.message)); });
$('#visit-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const admissionGoals = form.getAll('admissionGoals'); const error = $('#visit-form-error'); error.textContent = ''; if (!admissionGoals.length) { error.textContent = '请至少勾选一项升学目标'; return; } try { await request('/student-visits', { method: 'POST', body: JSON.stringify({ studentLevel: form.get('studentLevel'), studentName: form.get('studentName'), schoolName: form.get('schoolName'), guardianPhone: form.get('guardianPhone'), admissionGoals, targetSchoolName: form.get('targetSchoolName'), learningProfile: collectLearningProfile() }) }); event.currentTarget.reset(); updateVisitGoals(); showToast('学生来访信息已登记'); await loadVisits(); } catch (err) { error.textContent = err.message; } });
let visitSearchTimer; $('#visit-search-input').addEventListener('input', () => { window.clearTimeout(visitSearchTimer); visitSearchTimer = window.setTimeout(() => loadVisits().catch((error) => showToast(error.message)), 260); });
$('#account-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const error = $('#account-form-error'); error.textContent = ''; try { await request('/users', { method: 'POST', body: JSON.stringify({ username: form.get('username'), email: form.get('email'), password: form.get('password'), role: form.get('role') }) }); closeAccountModal(); showToast('账号已创建'); await loadAccounts(); } catch (err) { error.textContent = err.message; } });
let searchTimer; $('#search-input').addEventListener('input', () => { window.clearTimeout(searchTimer); searchTimer = window.setTimeout(() => { state.page = 1; loadStudents().catch((error) => showToast(error.message)); }, 260); }); $('#status-filter').addEventListener('change', () => { state.page = 1; loadStudents().catch((error) => showToast(error.message)); }); $('#archive-filter').addEventListener('change', () => { state.page = 1; loadStudents().catch((error) => showToast(error.message)); }); $('#prev-page').addEventListener('click', () => { if (state.page > 1) { state.page -= 1; loadStudents().catch((error) => showToast(error.message)); } }); $('#next-page').addEventListener('click', () => { if (state.page < state.totalPages) { state.page += 1; loadStudents().catch((error) => showToast(error.message)); } });

if (state.accessToken) bootWorkspace().catch(() => signOut(false));
