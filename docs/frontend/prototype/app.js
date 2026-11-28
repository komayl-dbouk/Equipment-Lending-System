/* ELS-53 interactive design specimen. All state is synthetic and tab-local. */
'use strict';
const paths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  box:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9M7.5 5.5l9 5"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M21 21v-2a6 6 0 0 0-3-5"/>',
  loan:'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 11h6M9 16h4"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert:'<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5M12 17h.01"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5M12 17h.01"/>',
  camera:'<rect x="2" y="6" width="20" height="14" rx="2.5"/><circle cx="12" cy="13" r="4.5"/><circle cx="12" cy="13" r="2.8"/><path d="m7 6 1-3h8l1 3M18 9h1"/>',
  laptop:'<rect x="4" y="3" width="16" height="13" rx="1.5"/><path d="m4 16-3 5h22l-3-5M9 18h6M7 6h10"/>',
  audio:'<path d="M5 14V9a7 7 0 0 1 14 0v5M5 12H3v8h4v-8H5ZM19 12h2v8h-4v-8h2Z"/>',
  projector:'<rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="16" cy="12" r="3"/><path d="M5 10h4M5 13h4M6 18v3M18 18v3"/>',
  exit:'<path d="M9 3H4v18h5M12 12h10m-4-4 4 4-4 4"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.box}</svg>`;
const html = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = '2030-06-15';
const initialEquipment = [
  ['101','MacBook Air 13″','LND-LAP-001','Laptop','Lightweight, ready for your next project.'],
  ['102','Sony mirrorless camera','LND-CAM-002','Camera','A versatile kit for campus storytelling.'],
  ['103','Epson presentation kit','LND-PRJ-003','Projector','Bring your next presentation into focus.'],
  ['9007199254740993','Canon EOS camera','LND-CAM-004','Camera','Camera body, lens and a protective case.'],
  ['105','Audio recording kit','LND-AUD-005','Audio','Capture clean interviews and field audio.'],
  ['106','Lenovo ThinkPad','LND-LAP-006','Laptop','A reliable workspace, wherever you go.'],
  ['107','Portable projector','LND-PRJ-007','Projector','Compact projection for smaller rooms.'],
  ['108','Studio headphones','LND-AUD-008','Audio','Listen closely to every little detail.'],
  ['109','Dell Latitude','LND-LAP-009','Laptop','Everything you need for a productive day.'],
  ['110','Field microphone','LND-AUD-010','Audio','A simple setup for clear conversations.'],
  ['111','Compact camera','LND-CAM-011','Camera','A dependable companion for fieldwork.'],
  ['112','Workshop laptop','LND-LAP-012','Laptop','Prepared for practical sessions and demos.']
].map(([id,name,inventoryCode,category,description]) => ({id,name,inventoryCode,category,description}));
const initialStudents = [
  ['201','Maya Haddad','maya.haddad@example.test'],['202','Karim Nasser','karim.nasser@example.test'],
  ['203','Lina Saleh','lina.saleh@example.test'],['204','Omar Khoury','omar.khoury@example.test'],
  ['205','Nour Mansour','nour.mansour@example.test'],['9223372036854775807','Rami Daher','rami.daher@example.test']
].map(([id,name,email]) => ({id,name,email}));
const initialLoans = [
  {id:'301',equipmentId:'102',studentId:'201',borrowingDate:'2030-06-10',dueDate:'2030-06-17',returnDate:null},
  {id:'302',equipmentId:'103',studentId:'202',borrowingDate:'2030-06-08',dueDate:'2030-06-13',returnDate:null},
  {id:'303',equipmentId:'105',studentId:'203',borrowingDate:'2030-06-09',dueDate:'2030-06-14',returnDate:null},
  {id:'304',equipmentId:'106',studentId:'204',borrowingDate:'2030-06-12',dueDate:'2030-06-18',returnDate:null},
  {id:'305',equipmentId:'108',studentId:'205',borrowingDate:'2030-06-04',dueDate:'2030-06-11',returnDate:'2030-06-15'}
];
let equipment, students, loans, query = '', category = '', onlyAvailable = false, previewState = 'ready';
let nextId = 1000n, toastTimer, restoreTarget;
const app = document.getElementById('app');
const dialog = document.getElementById('desk-dialog');
const activeLoan = id => loans.find(l => l.equipmentId === id && l.returnDate === null);
const overdue = l => !l.returnDate && l.dueDate < today;
const route = () => (location.hash.slice(1).split('?')[0] || '/overview');
const params = () => new URLSearchParams(location.hash.split('?')[1] || '');
const equipmentById = id => equipment.find(e => e.id === id);
const studentById = id => students.find(s => s.id === id);
const kind = item => ({Laptop:'laptop',Camera:'camera',Audio:'audio',Projector:'projector'}[item?.category] || 'box');
const date = value => {
  const [y,m,d] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,d)));
};
function reset() {
  equipment = structuredClone(initialEquipment); students = structuredClone(initialStudents); loans = structuredClone(initialLoans);
  query=''; category=''; onlyAvailable=false; previewState='ready'; nextId=1000n;
  document.getElementById('preview-state').value='ready';
}
function notify(message) {
  const node = document.getElementById('notification');
  clearTimeout(toastTimer); node.textContent=message; node.classList.add('visible');
  toastTimer=setTimeout(()=>node.classList.remove('visible'),5000);
}
function badge(loan) {
  const state = loan?.returnDate ? 'returned' : overdue(loan || {returnDate:'x'}) ? 'overdue' : loan ? 'active' : 'available';
  return `<span class="badge ${state}">${icon(state==='overdue'?'alert':state==='active'?'clock':'check')}${{returned:'Returned',overdue:'Overdue',active:'On loan',available:'Available'}[state]}</span>`;
}
function button(label,action,id='',style='primary',extra='') {
  return `<button type="button" class="button ${style}" data-action="${action}" data-id="${html(id)}" id="${action}-${html(id || 'main')}" ${extra}>${html(label)}</button>`;
}
function heading(eyebrow,title,subtitle,action='') {
  return `<div class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1 tabindex="-1">${title}</h1><p>${subtitle}</p></div>${action}</div>`;
}
function loanRow(loan,compact=false) {
  const item=equipmentById(loan.equipmentId), student=studentById(loan.studentId);
  return `<div class="loan-row"><div class="item-thumb">${icon(kind(item))}</div><div class="row-content"><p class="row-title">${html(item?.name || 'Equipment details unavailable')}</p><p class="row-meta">${html(student?.name || 'Borrower details unavailable')} · ${html(item?.inventoryCode || '')}</p>${compact?'':`<p class="loan-dates">Borrowed ${date(loan.borrowingDate)} · Due ${date(loan.dueDate)}${loan.returnDate?' · Returned '+date(loan.returnDate):''}</p>`}</div><div class="row-tail">${badge(loan)}${loan.returnDate?`<span class="small muted">${date(loan.returnDate)}</span>`:button('Record return','return',loan.id,'text-button')}</div></div>`;
}
function overview() {
  const available=equipment.filter(e=>!activeLoan(e.id)).length;
  const active=loans.filter(l=>!l.returnDate).length, late=loans.filter(overdue).length;
  const metric=(label,value,copy,symbol,warning='')=>`<article class="metric ${warning}"><div class="metric-label">${label}<span class="metric-symbol">${icon(symbol)}</span></div><strong>${value}</strong><small>${copy}</small></article>`;
  return heading('YOUR CAMPUS, CONNECTED','Keep good things moving.','A clear view of what’s available, who’s borrowing and what needs your attention.',button('+ Borrow equipment','borrow'))+
    `<section class="metrics" aria-label="Synthetic equipment summary">${metric('Available now',available,`of ${equipment.length} items in your inventory`,'box')}${metric('Out on loan',active,'equipment in students’ hands','loan')}${metric('Needs a follow-up',late,'active loans past their due date','alert','warning')}</section><div class="overview-grid"><section class="panel"><div class="panel-heading"><div><h2>Recent loans</h2><p>Borrowing and returns, with the context you need.</p></div><a class="text-button small" href="#/loans">View all</a></div>${[...loans].reverse().map(l=>loanRow(l,true)).join('')}</section><aside><section class="desk-note">${icon('people')}<h2>Ready for their next great idea.</h2><p>A laptop for a project. A camera for a story. Help students find the right equipment and keep every handover clear.</p>${button('Explore equipment','inventory','','primary')}</section><section class="panel availability"><div class="availability-head"><h3>On the shelf</h3><strong>${available} / ${equipment.length}</strong></div><div class="meter" aria-hidden="true"><div class="meter-fill" style="width:${equipment.length?available/equipment.length*100:0}%"></div></div><p>Availability reflects the current loan state.</p></section></aside></div>`;
}
function inventory() {
  const items=equipment.filter(e=>(!query || (e.name+' '+e.inventoryCode+' '+e.category).toLowerCase().includes(query.toLowerCase())) && (!category || e.category===category) && (!onlyAvailable || !activeLoan(e.id)));
  return heading('EQUIPMENT','Find the right fit.','Everything on your shelves, with availability you can act on.',button('+ Add equipment','equipment'))+
    `<div class="filters"><div class="search-box">${icon('search')}<input id="equipment-search" aria-label="Search loaded equipment" placeholder="Search equipment or inventory code" value="${html(query)}"></div><select id="category-filter" class="filter-select" aria-label="Equipment category"><option value="">All categories</option>${[...new Set(equipment.map(e=>e.category))].sort().map(c=>`<option ${category===c?'selected':''}>${c}</option>`).join('')}</select><button class="button filter-toggle" id="available-filter" aria-pressed="${onlyAvailable}">${icon('check')}Available only</button><p class="filter-help">${items.length} of ${equipment.length} loaded items · Inventory search and filters apply to this loaded collection.</p></div>`+
    (items.length?`<section class="equipment-grid" aria-label="Equipment">${items.map(e=>`<article class="equipment-card"><div class="equipment-art ${kind(e)}"><span class="art-code">${html(e.inventoryCode)}</span>${icon(kind(e))}</div><div class="equipment-info">${badge(activeLoan(e.id))}<h2>${html(e.name)}</h2><p>${html(e.description)}</p>${button(activeLoan(e.id)?'View current loan':'Borrow this item',activeLoan(e.id)?'view-loan':'borrow',e.id,activeLoan(e.id)?'secondary':'primary')}<div class="row-buttons">${button('Edit details','equipment',e.id,'text-button')}${button('Loan history','view-history',e.id,'text-button')}</div></div></article>`).join('')}</section>`:empty('No equipment matches','Try a different name, category or availability filter.','Clear filters','clear'));
}
function studentDirectory() {
  const matches=students.filter(s=>(s.name+' '+s.email).toLowerCase().includes(query.toLowerCase()));
  return heading('STUDENTS','The people behind every loan.','Find a borrower, keep their details current and make the next handover easy.',button('+ Register student','student'))+
    `<div class="filters"><div class="search-box">${icon('search')}<input id="student-search" aria-label="Find a borrower by name or email" placeholder="Find a borrower by name or email" value="${html(query)}"></div><p class="filter-help">${matches.length} matching synthetic records · Production directory uses the bounded server contract.</p></div>`+
    (matches.length?`<section class="panel table-wrapper"><table class="data-table"><caption class="sr-only">Student directory</caption><thead><tr><th>STUDENT</th><th>LOAN STATUS</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${matches.map(s=>{const n=loans.filter(l=>l.studentId===s.id&&!l.returnDate).length;return `<tr><td><div class="person"><span class="avatar">${html(s.name.split(' ').map(x=>x[0]).join(''))}</span><div><div class="person-name">${html(s.name)}</div><div class="person-email">${html(s.email)}</div></div></div></td><td data-label="Current loans">${n?`${n} active loan${n===1?'':'s'}`:'No active loans'}</td><td><div class="row-buttons">${button('Edit','student',s.id,'secondary')}${button('Borrow','borrow-for',s.id)}</div></td></tr>`;}).join('')}</tbody></table></section>`:empty('No borrowers found','Try a different name or email, or register a new student.','Register student','student'));
}
function loanWorkspace() {
  const state=params().get('state')||'active', equipmentId=params().get('equipmentId'), studentId=params().get('studentId');
  const matches=loans.filter(l=>(state==='all'||state==='overdue'&&overdue(l)||state==='returned'&&l.returnDate||state==='active'&&!l.returnDate)&&(!equipmentId||l.equipmentId===equipmentId)&&(!studentId||l.studentId===studentId));
  return heading('LOANS & RETURNS','Every handover, accounted for.','Follow active loans, keep returns simple and preserve the complete lending history.',button('+ Borrow equipment','borrow'))+
    `<div class="filters"><nav class="tabs" aria-label="Loan state">${[['active','Active'],['overdue','Overdue'],['returned','Returned'],['all','All history']].map(([s,label])=>`<a href="#/loans?state=${s}" ${state===s?'aria-current="page"':''}>${label}</a>`).join('')}</nav><select id="loan-equipment" aria-label="Filter history by equipment" class="filter-select"><option value="">All equipment</option>${equipment.map(e=>`<option value="${e.id}" ${equipmentId===e.id?'selected':''}>${html(e.name)}</option>`).join('')}</select><select id="loan-student" aria-label="Filter history by borrower" class="filter-select"><option value="">All borrowers</option>${students.map(s=>`<option value="${s.id}" ${studentId===s.id?'selected':''}>${html(s.name)}</option>`).join('')}</select><p class="filter-help">${matches.length} matching loans · Equipment and borrower filters combine. Returned items are never overdue.</p></div>`+
    (matches.length?`<section class="panel loan-list" aria-label="Matching loan history">${[...matches].reverse().map(l=>loanRow(l)).join('')}</section>`:empty(state==='overdue'?'All caught up.':'No loans in this view.',state==='overdue'?'There are no active loans past their due date.':'Try another filter or record a new loan.','View all history','all-loans'));
}
function empty(title,copy,label,action) {return `<section class="empty-state">${icon('box')}<h2>${title}</h2><p>${copy}</p>${button(label,action,'','secondary')}</section>`;}
function signin() {
  return `<main id="main" class="signin-wrap"><section class="signin-story"><a class="brand" href="#/overview"><span class="brand-mark">${icon('box')}</span><span class="wordmark">lend<small>CAMPUS EQUIPMENT DESK</small></span></a><h1>Great ideas.<br>The right equipment.</h1><p>A thoughtful workspace for the people who keep campus equipment moving.</p><div class="signin-art" aria-hidden="true"><span>${icon('camera')}</span><span>${icon('laptop')}</span><span>${icon('audio')}</span></div></section><section class="signin-form-wrap"><form id="signin-form" class="signin-form"><p class="eyebrow">STAFF WORKSPACE</p><h2>Welcome to your desk.</h2><p>Sign in to manage equipment and student loans.</p>${previewState==='access'?'<p class="form-error" role="alert">Your access needs to be checked. Sign in to continue.</p>':''}<div class="field"><label for="staff-name">Staff name</label><input id="staff-name" name="staff" autocomplete="username" required></div><div class="field"><label for="staff-password">Password</label><input id="staff-password" name="password" type="password" autocomplete="current-password" required></div><button class="button primary" type="submit">Enter design preview</button><p class="footnote">Prototype only. Use any synthetic text. It is not sent, saved or checked against the backend.</p></form></section></main>`;
}
function render() {
  const focus=document.activeElement?.id, selection=document.activeElement?.selectionStart;
  const page=route();
  if(page==='/signin'){app.innerHTML=signin();bind();return;}
  const nav=[['/overview','Overview','grid'],['/equipment','Equipment','box'],['/students','Students','people'],['/loans','Loans & returns','loan']];
  const title=nav.find(n=>n[0]===page)?.[1]||'Overview';
  let content=page==='/equipment'?inventory():page==='/students'?studentDirectory():page==='/loans'?loanWorkspace():overview();
  if(previewState==='empty')content=heading('A FRESH START','A little space for what’s next.','Your workspace will take shape as equipment, students and loans are added.')+empty('Ready when you are.','Start with an equipment item or register your first borrower.','Add equipment','equipment');
  if(previewState==='loading')content=heading('UPDATING YOUR DESK','Getting everything in place.','Your latest equipment and loan information is on its way.')+'<section class="skeleton" aria-busy="true" aria-label="Loading workspace"><p role="status">Loading workspace…</p><div></div><div></div><div></div></section>';
  if(previewState==='error')content=heading('LET’S TRY THAT AGAIN','Your workspace is still here.','We couldn’t refresh the latest information.')+`<section class="error-state">${icon('alert')}<h2>The desk couldn’t be refreshed.</h2><p>Check your connection and try again. No changes have been sent.</p>${button('Try again','retry')}</section>`;
  if(previewState==='success')content=`<div class="banner" role="status">${icon('check')}Example success state: loan recorded. This remains a synthetic design preview.</div>`+content;
  app.innerHTML=`<div class="shell"><aside class="sidebar"><a class="brand" href="#/overview"><span class="brand-mark">${icon('box')}</span><span class="wordmark">lend<small>CAMPUS EQUIPMENT DESK</small></span></a><p class="nav-label">YOUR WORKSPACE</p><nav class="navigation" aria-label="Main navigation">${nav.map(([url,label,symbol])=>`<a class="nav-link" href="#${url}" ${page===url?'aria-current="page"':''}>${icon(symbol)}<span>${label}</span>${url==='/loans'?`<span class="nav-count" aria-label="${loans.filter(overdue).length} overdue">${loans.filter(overdue).length}</span>`:''}</a>`).join('')}</nav><div class="sidebar-footer"><div class="workspace-tag"><span class="avatar">SD</span><div><strong>Staff desk</strong><small>University workspace</small></div></div></div></aside><div class="main-shell"><header class="topbar"><div class="breadcrumb"><span>Workspace /</span><span>${title}</span></div><div class="top-actions"><button class="icon-button" data-action="help">${icon('help')}<span class="help-label">Help</span></button><button class="icon-button" data-action="signout" aria-label="Sign out of preview">${icon('exit')}</button><span class="avatar" aria-hidden="true">SD</span></div></header><main id="main" class="main-content">${content}<p class="preview-footer">Synthetic design specimen · University equipment lending · No server requests or persisted records</p></main></div></div>`;
  bind();
  if(focus){const node=document.getElementById(focus);if(node){node.focus();if(typeof selection==='number'&&node.setSelectionRange){try{node.setSelectionRange(selection,selection);}catch{}}}}
}
function bind() {
  app.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.action,b.dataset.id,b)));
  ['equipment-search','student-search'].forEach(id=>document.getElementById(id)?.addEventListener('input',e=>{query=e.target.value;render();}));
  document.getElementById('category-filter')?.addEventListener('change',e=>{category=e.target.value;render();});
  document.getElementById('available-filter')?.addEventListener('click',()=>{onlyAvailable=!onlyAvailable;render();});
  ['loan-equipment','loan-student'].forEach(id=>document.getElementById(id)?.addEventListener('change',e=>{const p=params();const key=id==='loan-equipment'?'equipmentId':'studentId';e.target.value?p.set(key,e.target.value):p.delete(key);location.hash='/loans?'+p;}));
  document.getElementById('signin-form')?.addEventListener('submit',e=>{e.preventDefault();e.target.reset();previewState='ready';document.getElementById('preview-state').value='ready';location.hash='/overview';notify('Design preview opened. No credentials were sent or saved.');});
}
function action(type,id,opener) {
  if(type==='inventory'){location.hash='/equipment';return;}
  if(type==='signout'){query='';previewState='ready';document.getElementById('notification').classList.remove('visible');location.hash='/signin';return;}
  if(type==='all-loans'){location.hash='/loans?state=all';return;}
  if(type==='view-history'){location.hash='/loans?state=all&equipmentId='+id;return;}
  if(type==='view-loan'){location.hash='/loans?state=active&equipmentId='+id;return;}
  if(type==='clear'){query='';category='';onlyAvailable=false;render();return;}
  if(type==='retry'){previewState='ready';document.getElementById('preview-state').value='ready';render();return;}
  restoreTarget=opener?.id || '';
  if(type==='borrow'||type==='borrow-for'){openBorrow(type==='borrow'?id:'',type==='borrow-for'?id:'');return;}
  if(type==='return'){openReturn(id);return;}
  if(type==='equipment'){openEditor('equipment',id);return;}
  if(type==='student'){openEditor('student',id);return;}
  if(type==='help')openDialog('A little help at the desk.','Keyboard-friendly, by design.',`<p>Use Tab to move between controls. Enter activates an action. Escape closes dialogs and restores focus.</p><p>Borrow available equipment, choose a student, then review the dates. Record a return to restore availability and keep its history.</p><p class="muted">This specimen uses synthetic fixtures and never calls the backend.</p><div class="dialog-actions">${button('Got it','close','','secondary')}</div>`);
}
function openDialog(title,subtitle,body) {
  dialog.className='dialog';
  dialog.innerHTML=`<div class="dialog-heading"><div><h2 id="dialog-title">${title}</h2><p>${subtitle}</p></div><button class="icon-button" type="button" aria-label="Close dialog" data-action="close">${icon('close')}</button></div>${body}`;
  dialog.querySelectorAll('[data-action=close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
  if(!dialog.open)dialog.showModal();
  const titleNode=dialog.querySelector('#dialog-title');
  titleNode.tabIndex=-1;titleNode.focus();
}
dialog.addEventListener('close',()=>{const node=document.getElementById(restoreTarget);(node||document.querySelector('h1'))?.focus();});
dialog.addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const controls=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]')].filter(n=>n.getClientRects().length);
  const first=controls[0],last=controls.at(-1);
  if(event.shiftKey&&(document.activeElement===first||document.activeElement.id==='dialog-title')){event.preventDefault();last?.focus();}
  if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
});
function formError(message){const node=document.getElementById('form-error');node.textContent=message;node.focus();}
function openBorrow(equipmentId='',studentId='',dates={}) {
  const available=equipment.filter(e=>!activeLoan(e.id));
  openDialog('Make the next idea happen.','Choose the equipment and its borrower.',`<form id="borrow-form"><p class="step-label">STEP 1 OF 2 · DETAILS</p><div class="field"><label for="borrow-equipment">Equipment</label><select id="borrow-equipment" name="equipmentId" required><option value="">Choose available equipment</option>${available.map(e=>`<option value="${e.id}" ${e.id===equipmentId?'selected':''}>${html(e.name)} · ${html(e.inventoryCode)}</option>`).join('')}</select></div><div class="field"><label for="borrower-search">Find a borrower</label><input id="borrower-search" type="search" placeholder="Search name or email" autocomplete="off"></div><div class="field"><label for="borrow-student">Borrower</label><select id="borrow-student" name="studentId" required><option value="">Choose a student</option>${students.map(s=>`<option value="${s.id}" ${s.id===studentId?'selected':''}>${html(s.name)} · ${html(s.email)}</option>`).join('')}</select><small>Search/select a registered borrower. IDs are never typed manually.</small></div><div class="dialog-grid"><div class="field"><label for="borrow-date">Borrowing date</label><input id="borrow-date" name="borrowingDate" type="date" value="${html(dates.borrowingDate||today)}" required></div><div class="field"><label for="due-date">Due date</label><input id="due-date" name="dueDate" type="date" value="${html(dates.dueDate||'2030-06-22')}" required></div></div><p id="form-error" class="form-error" role="alert" tabindex="-1"></p><div class="dialog-actions">${button('Cancel','close','','secondary')}<button class="button primary" type="submit">Review loan</button></div></form>`);
  document.getElementById('borrower-search').addEventListener('input',e=>{
    const selected=document.getElementById('borrow-student').value, value=e.target.value.toLowerCase();
    document.getElementById('borrow-student').innerHTML='<option value="">Choose a student</option>'+students.filter(s=>(s.name+' '+s.email).toLowerCase().includes(value)).map(s=>`<option value="${s.id}" ${selected===s.id?'selected':''}>${html(s.name)} · ${html(s.email)}</option>`).join('');
  });
  document.getElementById('borrow-form').addEventListener('submit',event=>{
    event.preventDefault();const values=Object.fromEntries(new FormData(event.target));
    if(!/^\d{4}-\d{2}-\d{2}$/.test(values.borrowingDate)||!/^\d{4}-\d{2}-\d{2}$/.test(values.dueDate)){formError('Use calendar dates with a four-digit year.');return;}
    if(values.dueDate<=values.borrowingDate){formError('Choose a due date after the borrowing date.');return;}
    if(activeLoan(values.equipmentId)){formError('This item has just been borrowed. Choose another available item.');return;}
    const item=equipmentById(values.equipmentId), student=studentById(values.studentId);
    openDialog('One last look.','Check the details before recording this loan.',`<p class="step-label">STEP 2 OF 2 · REVIEW</p><div class="dialog-summary"><h3>${html(item.name)}</h3><p>${html(item.inventoryCode)}</p><p>Borrower: <strong>${html(student.name)}</strong></p><p>Borrowed ${date(values.borrowingDate)} · Due ${date(values.dueDate)}</p></div><p class="muted small">The item will be marked on loan. Its history stays with the equipment.</p><p id="form-error" class="form-error" role="alert" tabindex="-1"></p><div class="dialog-actions"><button id="borrow-back" class="button secondary">Back</button><button id="confirm-borrow" class="button primary">Record loan</button></div>`);
    document.getElementById('borrow-back').addEventListener('click',()=>openBorrow(values.equipmentId,values.studentId,values));
    document.getElementById('confirm-borrow').addEventListener('click',event=>{
      if(activeLoan(values.equipmentId)){formError('This item is no longer available. No new loan was recorded.');return;}
      event.target.disabled=true;loans.push({id:String(nextId++),...values,returnDate:null});dialog.close();previewState='ready';render();notify('Loan recorded in the preview. Equipment is now on loan.');
    });
  });
}
function openReturn(id) {
  const loan=loans.find(l=>l.id===id), item=equipmentById(loan.equipmentId), student=studentById(loan.studentId);
  openDialog('Welcome back.','Record the return and keep the history.',`<form id="return-form"><div class="dialog-summary"><h3>${html(item.name)}</h3><p>${html(student.name)} · Borrowed ${date(loan.borrowingDate)}</p>${badge(loan)}</div><div class="field"><label for="return-date">Return date</label><input id="return-date" name="returnDate" type="date" value="${today}" min="${loan.borrowingDate}" required><small>On or after the borrowing date. The original loan remains in history.</small></div><p id="form-error" class="form-error" role="alert" tabindex="-1"></p><div class="dialog-actions">${button('Cancel','close','','secondary')}<button class="button primary" type="submit">Record return</button></div></form>`);
  document.getElementById('return-form').addEventListener('submit',event=>{
    event.preventDefault();const value=new FormData(event.target).get('returnDate');
    if(loan.returnDate){formError('This loan was already returned. Its history has not changed.');return;}
    if(value<loan.borrowingDate){formError('Return date must be on or after borrowing.');return;}
    event.submitter.disabled=true;loan.returnDate=value;dialog.close();render();notify('Return recorded in the preview. Equipment is available again.');
  });
}
function openEditor(type,id) {
  const isStudent=type==='student', item=(isStudent?studentById(id):equipmentById(id))||{};
  const historyProtected=!isStudent&&id&&loans.some(l=>l.equipmentId===id);
  const deletion=!isStudent&&id?`<div class="field"><button id="delete-equipment" type="button" class="button danger-button" ${historyProtected?'disabled':''}>Delete equipment</button><small>${historyProtected?'This item has loan history and must be retained.':'Only an item with no loan history can be deleted.'}</small></div>`:'';
  const field=(key,label,max,kind='text')=>`<div class="field"><label for="edit-${key}">${label}</label><input id="edit-${key}" name="${key}" type="${kind}" maxlength="${max}" value="${html(item[key]||'')}" ${key==='description'?'':'required'}></div>`;
  openDialog(`${id?'Update':isStudent?'Register':'Add'} ${isStudent?'student':'equipment'}.`,'A few useful details make every handover easier.',`<form id="editor-form">${field('name','Name',120)}${isStudent?field('email','University email',254,'email'):field('inventoryCode','Inventory code',50)+field('category','Category',60)+field('description','Description (optional)',1000)}${deletion}<p id="form-error" class="form-error" role="alert" tabindex="-1"></p><div class="dialog-actions">${button('Cancel','close','','secondary')}<button class="button primary" type="submit">Save ${isStudent?'student':'equipment'}</button></div></form>`);
  document.getElementById('editor-form').addEventListener('submit',event=>{
    event.preventDefault();const value=Object.fromEntries([...new FormData(event.target)].map(([k,v])=>[k,v.trim()]));
    if(Object.entries(value).some(([k,v])=>k!=='description'&&!v)){formError('Please complete the required details.');return;}
    const records=isStudent?students:equipment, unique=isStudent?'email':'inventoryCode';value[unique]=isStudent?value[unique].toLowerCase():value[unique].toUpperCase();
    if(records.some(r=>r.id!==id&&r[unique]===value[unique])){formError(isStudent?'This email is already registered. Update the existing student instead.':'This inventory code is already in use. Choose a unique code.');return;}
    if(id)Object.assign(item,value);else records.push({id:String(nextId++),...value});
    dialog.close();previewState='ready';document.getElementById('preview-state').value='ready';render();notify(`${isStudent?'Student':'Equipment'} saved in the preview.`);
  });
  document.getElementById('delete-equipment')?.addEventListener('click',()=>{
    if(loans.some(l=>l.equipmentId===id)){formError('Loan history protects this item from deletion.');return;}
    const draft=Object.fromEntries(new FormData(document.getElementById('editor-form')));
    openDialog('Delete this equipment?','This removes the item from inventory.',`<div class="dialog-summary"><h3>${html(item.name)}</h3><p>${html(item.inventoryCode)}</p></div><p id="form-error" class="form-error" role="alert" tabindex="-1"></p><div class="dialog-actions"><button class="button secondary" id="keep-equipment">Keep equipment</button><button class="button danger-button" id="confirm-delete">Delete equipment</button></div>`);
    document.getElementById('keep-equipment').addEventListener('click',()=>{openEditor('equipment',id);for(const [name,value] of Object.entries(draft)){const input=document.getElementById('edit-'+name);if(input)input.value=value;}});
    document.getElementById('confirm-delete').addEventListener('click',()=>{
      if(loans.some(l=>l.equipmentId===id)){formError('Loan history now protects this item. Nothing was deleted.');return;}
      equipment=equipment.filter(e=>e.id!==id);dialog.close();render();notify('Equipment deleted from the synthetic preview.');
    });
  });
}
window.addEventListener('hashchange',()=>{query='';render();document.querySelector('h1')?.focus();});
document.getElementById('preview-state').addEventListener('change',event=>{previewState=event.target.value;if(previewState==='access')location.hash='/signin';render();});
document.getElementById('preview-signin').addEventListener('click',()=>{location.hash='/signin';});
document.getElementById('reset-preview').addEventListener('click',()=>{reset();location.hash='/overview';render();notify('Synthetic fixtures reset.');});
reset();render();
