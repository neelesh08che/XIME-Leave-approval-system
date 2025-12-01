/* updated script with:
   - parentsCalled checkbox only in Warden UI (aligned)
   - approve green, reject red
   - remove clear form button
   - form inputs cleared correctly between uses
   - Warden cannot approve female request unless parentsCalled is checked
*/

document.addEventListener('DOMContentLoaded', () => {

  /* fixed users */
  const fixedUsers = [
    { username: 'Warden123', password: '123', role: 'warden', name: 'Warden' },
    { username: 'BC',        password: '123', role: 'bc',     name: 'Batch Coordinator' }
  ];

  /* element refs */
  const loginSection = id('login-section');
  const registerSection = id('register-section');
  const studentDashboard = id('student-dashboard');
  const approvalDashboard = id('approval-dashboard');

  const loginBtn = id('loginBtn');
  const demoClearBtn = id('demoClearBtn');
  const showRegister = id('showRegister');
  const backToLogin = id('backToLogin');
  const registerBtn = id('registerBtn');
  const submitRequestBtn = id('submitRequestBtn');

  const historyTableBody = document.querySelector('#historyTable tbody');
  const modal = id('modal');
  const modalBody = id('modalBody');
  const modalClose = id('modalClose');

  /* storage helpers */
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function load(k) { return JSON.parse(localStorage.getItem(k)) || []; }
  function setCurrentUser(obj) { localStorage.setItem('currentUser', JSON.stringify(obj)); }
  function getCurrentUser() { return JSON.parse(localStorage.getItem('currentUser')); }
  function clearCurrentUser() { localStorage.removeItem('currentUser'); }

  /* basic show/hide */
  function hideAll() {
    loginSection.style.display='none';
    registerSection.style.display='none';
    studentDashboard.style.display='none';
    approvalDashboard.style.display='none';
  }
  function showLogin(){ hideAll(); loginSection.style.display='block'; clearLoginInputs(); }
  function showRegisterSection(){ hideAll(); registerSection.style.display='block'; clearRegisterInputs(); }

  /* wire events */
  showRegister.addEventListener('click', showRegisterSection);
  backToLogin.addEventListener('click', showLogin);
  loginBtn.addEventListener('click', login);
  registerBtn.addEventListener('click', register);
  submitRequestBtn.addEventListener('click', submitRequest);
  demoClearBtn.addEventListener('click', () => {
    if(confirm('Clear all demo students & requests from LocalStorage?')){
      localStorage.removeItem('students'); localStorage.removeItem('currentUser');
      alert('Cleared; reloading'); window.location.reload();
    }
  });
  modalClose && modalClose.addEventListener('click', () => { modal.style.display='none'; modalBody.innerHTML=''; });
  modal && modal.addEventListener('click', e => { if(e.target === modal){ modal.style.display='none'; modalBody.innerHTML=''; } });

  /* clear input utils to prevent stale values */
  function clearLoginInputs(){ id('username').value=''; id('password').value=''; }
  function clearRegisterInputs(){ id('regName').value=''; id('regNo').value=''; id('regPassword').value=''; id('regGender').value='female'; }
  function clearRequestInputs(){ id('outDate').value=''; id('inDate').value=''; id('roomNo').value=''; id('emergencyContact').value=''; id('reason').value=''; }

  /* register */
  function register(){
    const name = id('regName').value.trim();
    const regNo = id('regNo').value.trim();
    const gender = id('regGender').value;
    const password = id('regPassword').value.trim();
    if(!name||!regNo||!password){ alert('Please fill all fields'); return; }
    let students = load('students');
    if(students.some(s => s.regNo === regNo)) { alert('Reg No already exists'); return; }
    students.push({ name, regNo, gender, password, requests: [] });
    save('students', students);
    alert('Registered successfully. Please login.');
    clearRegisterInputs();
    showLogin();
  }

  /* login */
  function login(){
    const username = id('username').value.trim();
    const password = id('password').value.trim();
    if(!username||!password){ alert('Enter username & password'); return; }

    const fixed = fixedUsers.find(u=>u.username===username && u.password===password);
    if(fixed){ setCurrentUser(fixed); loadApprovalDashboard(); clearLoginInputs(); return; }

    const students = load('students');
    const student = students.find(s=>s.regNo===username && s.password===password);
    if(student){ setCurrentUser({...student, role:'student'}); loadStudentDashboard(); clearLoginInputs(); return; }

    alert('Invalid credentials');
  }

  /* logout */
  window.logout = function(){
    clearRequestInputs(); // ensure request form cleared
    clearCurrentUser();
    showLogin();
  };

  /* student dashboard */
  function loadStudentDashboard(){
    hideAll(); studentDashboard.style.display='block';
    const user = getCurrentUser();
    if(!user) { showLogin(); return; }
    id('studentName').innerText = user.name;
    id('profName').innerText = user.name;
    id('profReg').innerText = user.regNo;
    id('profGender').innerText = user.gender;
    showStudentTab('profile');
    clearRequestInputs(); // ensure form is empty for every student on login
    updateStudentData();
  }

  window.showStudentTab = function(tab){ document.querySelectorAll('.student-tab').forEach(el=>el.style.display='none'); id(tab).style.display='block'; }

  function updateStudentData(){
    const user = getCurrentUser();
    if(!user) return;
    const students = load('students');
    const student = students.find(s=>s.regNo===user.regNo) || {requests:[]};
    id('remainingRequests').innerText = Math.max(0, 2 - (student.requests||[]).length);

    // build history rows newest-first
    const rows = (student.requests||[]).slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).map(r => renderHistoryRow(student, r));
    historyTableBody.innerHTML = rows.join('');
  }

  function renderHistoryRow(student, r){
    const created = new Date(r.createdAt).toLocaleString();
    const outin = `${new Date(r.outDate).toLocaleString()} → ${new Date(r.inDate).toLocaleString()}`;
    const w = `<span class="status-${r.wardenStatus.toLowerCase()}">${r.wardenStatus}</span>`;
    const b = `<span class="status-${r.bcStatus.toLowerCase()}">${r.bcStatus}</span>`;
    const btn = `<a href="#" class="linkish" data-reg="${student.regNo}" data-created="${r.createdAt}" onclick="openGatePass(event)">View Gate Pass</a>`;
    return `<tr>
      <td>${escapeHtml(created)}</td>
      <td class="small">${escapeHtml(outin)}</td>
      <td>${escapeHtml(r.roomNo)}</td>
      <td>${escapeHtml(r.reason)}</td>
      <td>${w}</td>
      <td>${b}</td>
      <td>${btn}</td>
    </tr>`;
  }

  /* open gate pass modal */
  window.openGatePass = function(e){
    e.preventDefault();
    const a = e.currentTarget;
    const reg = a.getAttribute('data-reg');
    const created = a.getAttribute('data-created');
    const students = load('students');
    const student = students.find(s=>s.regNo===reg);
    if(!student) return alert('Request not found');
    const req = (student.requests||[]).find(r=>r.createdAt===created);
    if(!req) return alert('Request not found');

    const approved = req.wardenStatus==='Approved' && req.bcStatus==='Approved';
    const title = approved ? `<span class="approved-badge">APPROVED</span>` : `<span class="status-rejected">NOT APPROVED</span>`;
    let html = `<h3>Gate Pass — ${title}</h3>`;
    html += `<p><b>Name:</b> ${escapeHtml(student.name)}</p>`;
    html += `<p><b>Reg No:</b> ${escapeHtml(student.regNo)}</p>`;
    html += `<p><b>Room:</b> ${escapeHtml(req.roomNo)}</p>`;
    html += `<p><b>Out:</b> ${new Date(req.outDate).toLocaleString()}</p>`;
    html += `<p><b>In:</b> ${new Date(req.inDate).toLocaleString()}</p>`;
    html += `<p><b>Emergency:</b> ${escapeHtml(req.emergencyContact)}</p>`;
    html += `<p><b>Reason:</b> ${escapeHtml(req.reason)}</p>`;
    if(!approved) html += `<p class="small">This gate pass is not approved yet.</p>`;
    modalBody.innerHTML = html; modal.style.display = 'flex';
  };

  /* submit request */
  function submitRequest(){
    const outDate = id('outDate').value;
    const inDate = id('inDate').value;
    const roomNo = id('roomNo').value.trim();
    const emergencyContact = id('emergencyContact').value.trim();
    const reason = id('reason').value.trim();
    if(!outDate || !inDate || !roomNo || !emergencyContact || !reason){ alert('Please fill all fields'); return; }

    const user = getCurrentUser();
    if(!user || user.role !== 'student') { alert('You must be logged in as a student'); return; }

    let students = load('students');
    const student = students.find(s=>s.regNo === user.regNo);
    if(!student) return alert('Student not found');

    if((student.requests||[]).length >= 2) { alert('You have reached the 2 requests limit this month'); return; }

    const newReq = {
      createdAt: (new Date()).toISOString(),
      outDate: new Date(outDate).toISOString(),
      inDate: new Date(inDate).toISOString(),
      roomNo, emergencyContact, reason,
      wardenStatus: 'Pending', bcStatus: 'Pending',
      parentsCalled: false // set/changed only by the warden UI
    };

    student.requests = student.requests || [];
    student.requests.push(newReq);
    save('students', students);

    // update snapshot currentUser
    setCurrentUser({ ...student, role:'student' });

    // Clear form after submission (important fix)
    clearRequestInputs();
    alert('Request submitted successfully');
    updateStudentData();
  }

  /* approval dashboard */
  function loadApprovalDashboard(){
    hideAll(); approvalDashboard.style.display='block';
    const cur = getCurrentUser();
    if(!cur) { showLogin(); return; }
    id('approvalName').innerText = cur.name;
    showApprovalTab('pending');
  }

  window.showApprovalTab = function(which){
    ['pending','approved','rejected'].forEach(k => { const el = id(k); if(el) el.style.display = (k===which)?'block':'none'; });
    updateApprovalLists();
  };

  function updateApprovalLists(){
    const students = load('students');
    const flat = [];
    students.forEach(s => {(s.requests||[]).forEach(r => flat.push({student:s, req:r}));});
    flat.sort((a,b)=> new Date(b.req.createdAt) - new Date(a.req.createdAt));

    id('pending').innerHTML=''; id('approved').innerHTML=''; id('rejected').innerHTML='';
    const cur = getCurrentUser();

    flat.forEach(item => {
      const s = item.student, r = item.req;
      // category logic
      let category = (r.wardenStatus==='Pending' || r.bcStatus==='Pending') ? 'pending' :
                     (r.wardenStatus==='Approved' && r.bcStatus==='Approved') ? 'approved' : 'rejected';
      const html = renderApprovalCard(s,r,cur);
      id(category).insertAdjacentHTML('beforeend', html);
    });

    // attach handlers (delegation)
    ['pending','approved','rejected'].forEach(k=>{
      const el = id(k);
      if(!el) return;
      el.querySelectorAll('.act-approve').forEach(btn => btn.onclick = onApproveClick);
      el.querySelectorAll('.act-reject').forEach(btn => btn.onclick = onRejectClick);
      el.querySelectorAll('.parents-checkbox').forEach(cb => cb.onchange = onParentsToggle);
    });
  }

  function renderApprovalCard(student, req, currentUser){
    const created = new Date(req.createdAt).toLocaleString();
    const times = `${new Date(req.outDate).toLocaleString()} → ${new Date(req.inDate).toLocaleString()}`;
    const w = `<span class="status-${req.wardenStatus.toLowerCase()}">${req.wardenStatus}</span>`;
    const b = `<span class="status-${req.bcStatus.toLowerCase()}">${req.bcStatus}</span>`;

    // If current user is warden, show parents-called checkbox (aligned at right)
    let parentsHtml = '';
    if(currentUser && currentUser.role === 'warden'){
      const checked = req.parentsCalled ? 'checked' : '';
      parentsHtml = `<div class="parents-control"><label class="small">Parents called</label><input type="checkbox" class="parents-checkbox" data-reg="${student.regNo}" data-created="${req.createdAt}" ${checked}/></div>`;
    }

    // controls: approve/reject for the logged-in user's role
    let controls = '';
    if(currentUser){
      if(currentUser.role === 'warden'){
        controls = `<div><button class="approve act-approve" data-reg="${student.regNo}" data-created="${req.createdAt}" data-role="warden">Approve</button>
                        <button class="reject act-reject"  data-reg="${student.regNo}" data-created="${req.createdAt}" data-role="warden">Reject</button></div>`;
      } else if(currentUser.role === 'bc'){
        controls = `<div><button class="approve act-approve" data-reg="${student.regNo}" data-created="${req.createdAt}" data-role="bc">Approve</button>
                        <button class="reject act-reject"  data-reg="${student.regNo}" data-created="${req.createdAt}" data-role="bc">Reject</button></div>`;
      } else {
        controls = `<div class="small">No actions</div>`;
      }
    }

    const html = `
      <div class="approval-card">
        <div class="approval-left">
          <div><strong>${escapeHtml(student.name)}</strong> <span class="small">(${escapeHtml(student.regNo)})</span></div>
          <div class="small">${escapeHtml(created)} • ${escapeHtml(times)}</div>
          <div class="small">Room: ${escapeHtml(req.roomNo)} • Reason: ${escapeHtml(req.reason)}</div>
        </div>

        <div class="approval-right">
          <div><b>Warden:</b> ${w}</div>
          <div><b>BC:</b> ${b}</div>
          ${parentsHtml}
          ${controls}
        </div>
      </div>
    `;
    return html;
  }

  /* toggle parents-called from warden UI */
  function onParentsToggle(e){
    const cb = e.currentTarget;
    const reg = cb.getAttribute('data-reg');
    const created = cb.getAttribute('data-created');
    const checked = cb.checked;
    const students = load('students');
    const student = students.find(s=>s.regNo===reg);
    if(!student) return;
    const req = (student.requests||[]).find(r=>r.createdAt===created);
    if(!req) return;
    req.parentsCalled = checked;
    save('students', students);
    // If the currently logged-in student is this reg, refresh their view
    const cur = getCurrentUser();
    if(cur && cur.role==='student' && cur.regNo===reg){
      setCurrentUser({...student, role:'student'});
      updateStudentData();
    }
  }

  /* approve/reject handlers */
  function onApproveClick(e){
    const btn = e.currentTarget;
    const reg = btn.getAttribute('data-reg');
    const created = btn.getAttribute('data-created');
    const role = btn.getAttribute('data-role');
    updateDecision(reg, created, role, 'Approve');
  }
  function onRejectClick(e){
    const btn = e.currentTarget;
    const reg = btn.getAttribute('data-reg');
    const created = btn.getAttribute('data-created');
    const role = btn.getAttribute('data-role');
    updateDecision(reg, created, role, 'Reject');
  }

  function updateDecision(regNo, createdAt, role, action){
    const students = load('students');
    const student = students.find(s=>s.regNo===regNo);
    if(!student) return alert('Student not found');
    const req = (student.requests||[]).find(r=>r.createdAt===createdAt);
    if(!req) return alert('Request not found');

    // Warden cannot approve female unless parentsCalled true
    if(role === 'warden' && action === 'Approve' && student.gender === 'female' && !req.parentsCalled){
      return alert('Warden: You must confirm "Parents called" before approving female student requests.');
    }

    if(role === 'warden') req.wardenStatus = (action==='Approve') ? 'Approved' : 'Rejected';
    if(role === 'bc')      req.bcStatus     = (action==='Approve') ? 'Approved' : 'Rejected';

    save('students', students);
    updateApprovalLists();
    // update student's snapshot if they are the current user
    const cur = getCurrentUser();
    if(cur && cur.role==='student' && cur.regNo===regNo){ setCurrentUser({...student, role:'student'}); updateStudentData(); }
  }

  /* utilities */
  function id(x){ return document.getElementById(x); }
  function escapeHtml(text){ if(!text) return ''; return String(text).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

  /* auto-restore if logged in */
  (function init(){
    const cur = getCurrentUser();
    if(cur){
      if(cur.role === 'student') loadStudentDashboard();
      else loadApprovalDashboard();
    } else showLogin();
  })();

});
