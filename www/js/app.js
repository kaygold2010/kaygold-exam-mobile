/* Kaygold Exam Suite Mobile v1.0.0 — UI. Offline, localStorage persistence. */
(function(){
'use strict';
var KG=window.KGExam;
var STORE_KEY='kgExamMobile.v1';
var app=document.getElementById('app');
var toastEl=document.getElementById('toast');

function toast(msg){ toastEl.textContent=msg; toastEl.classList.add('show');
  setTimeout(function(){toastEl.classList.remove('show');},3200); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function uid(){ return KG.newId('id'); }

var state=load();
function defaultState(){
  return {exams:[KG.sampleExam()],results:[],settings:KG.defaultSettings(),
    adminPinHash:'',licence:{deviceSeed:uid()+uid(),
      trialStart:new Date().toISOString().slice(0,10),org:'',key:''}};
}
function load(){
  try{ var raw=localStorage.getItem(STORE_KEY);
    if(raw){ var s=JSON.parse(raw);
      s.settings=Object.assign(KG.defaultSettings(),s.settings||{});
      if(!s.licence||!s.licence.deviceSeed) s.licence=defaultState().licence;
      return s; }
  }catch(e){}
  var d=defaultState(); localStorage.setItem(STORE_KEY,JSON.stringify(d)); return d;
}
function save(){ try{ localStorage.setItem(STORE_KEY,JSON.stringify(state)); }
  catch(e){ toast('Storage is full. Export a backup and delete old exams/results.'); } }
function licence(){ return KG.licenceStatus(state.licence); }
function locked(){ return licence().state==='locked'; }

var view={name:'home'};
var adminUnlocked=false;
var session=null; /* active exam session */
var timerId=null;

function header(title,sub,cls){
  return '<header class="top '+(cls||'')+'"><div class="brand">'+
    '<img src="assets/icon-192.png" alt="">'+
    '<div><h1>'+esc(title)+'</h1><div class="sub">'+esc(sub)+'</div></div></div></header>';
}
function licenceBanner(){
  var l=licence();
  if(l.state==='licensed')
    return '<div class="banner ok">✅ Licensed to <b>'+esc(l.org)+'</b>'+
      (l.expiry?' until '+esc(l.expiry):' (permanent)')+' • Version '+KG.VERSION+'</div>';
  if(l.state==='trial')
    return '<div class="banner">🟡 <b>TEST VERSION</b> — '+l.daysLeft+' day(s) left of your 10-day trial. '+
      'Activate in Settings with your Device Code. • Version '+KG.VERSION+'</div>';
  return '<div class="banner locked">🔒 Trial ended. Activate this phone in Settings to continue. '+
    'Device Code: <b>'+esc(l.deviceCode)+'</b></div>';
}
function bottomNav(active){
  if(session) return '';
  var items=[['home','🏠 Home'],['designer','🟣 Designer'],['manager','🔵 Manager'],
             ['history','📜 History'],['settings','⚙️ Settings']];
  return '<nav class="bottom-nav">'+items.map(function(it){
    return '<button data-nav="'+it[0]+'" class="'+(active===it[0]?'active':'')+'">'+it[1]+'</button>';
  }).join('')+'</nav>';
}
function render(html,nav){
  app.innerHTML=html+bottomNav(nav||view.name);
  app.querySelectorAll('[data-nav]').forEach(function(b){
    b.onclick=function(){ go(b.getAttribute('data-nav')); }; });
  window.scrollTo(0,0);
}
function go(name,params){
  if(locked()&&name!=='settings'&&name!=='home'){ toast('Trial ended — please activate this phone.'); name='settings'; }
  view=Object.assign({name:name},params||{});
  ({home:renderHome,designer:renderDesigner,examEdit:renderExamEdit,
    questionEdit:renderQuestionEdit,import:renderImport,manager:renderManager,
    start:renderStart,runner:renderRunner,review:renderReview,
    result:renderResult,history:renderHistory,settings:renderSettings,
    activation:renderActivation}[name]||renderHome)();
}
function requireAdmin(next){
  if(!state.adminPinHash||adminUnlocked){ next(); return; }
  showModal('<h3>Administrator PIN</h3><p class="muted">Enter the administrator PIN to continue.</p>'+
    '<label class="field">PIN<input id="pinInput" type="password" inputmode="numeric" autocomplete="off"></label>'+
    '<div class="row"><button class="btn" id="pinOk">Unlock</button>'+
    '<button class="btn ghost" id="pinCancel">Cancel</button></div>');
  document.getElementById('pinCancel').onclick=closeModal;
  document.getElementById('pinOk').onclick=function(){
    var v=document.getElementById('pinInput').value;
    if(KG.sha256Hex('kgpin:'+v)===state.adminPinHash){ adminUnlocked=true; closeModal(); next(); }
    else toast('Wrong PIN.');
  };
}
function showModal(html){
  closeModal();
  var back=document.createElement('div'); back.className='modal-back'; back.id='modalBack';
  back.innerHTML='<div class="modal">'+html+'</div>';
  back.addEventListener('click',function(e){ if(e.target===back) closeModal(); });
  document.body.appendChild(back);
}
function closeModal(){ var m=document.getElementById('modalBack'); if(m)m.remove(); }
function confirmModal(title,body,okLabel,onOk,danger){
  showModal('<h3>'+esc(title)+'</h3><p>'+body+'</p><div class="row">'+
    '<button class="btn '+(danger?'red':'green')+'" id="cfOk">'+esc(okLabel)+'</button>'+
    '<button class="btn ghost" id="cfCancel">Cancel</button></div>');
  document.getElementById('cfCancel').onclick=closeModal;
  document.getElementById('cfOk').onclick=function(){ closeModal(); onOk(); };
}
function download(filename,content,type){
  var blob=new Blob([content],{type:type||'application/octet-stream'});
  var file=null;
  try{ file=new File([blob],filename,{type:blob.type}); }catch(e){}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
    navigator.share({files:[file],title:filename}).catch(function(){});
    return;
  }
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
  toast('Saved '+filename);
}

/* ---------------- Home ---------------- */
function renderHome(){
  var totalQ=state.exams.reduce(function(n,e){return n+e.questions.length;},0);
  render(header('Kaygold Exam Suite','Mobile • Exam Designer + Exam Manager • Offline')+
    licenceBanner()+
    '<button class="big-entry designer" id="goDesigner"><h2>🟣 Exam Designer</h2>'+
    '<p>For teachers: create exams, add questions, and bulk-import TXT, Word, PDF, Excel, CSV or .kgexam files.</p></button>'+
    '<button class="big-entry manager" id="goManager"><h2>🔵 Exam Manager</h2>'+
    '<p>For students: take timed exams, practise with answers, review and see results.</p></button>'+
    '<div class="card"><h3>On this phone</h3><p class="muted">'+state.exams.length+
    ' exam(s) • '+totalQ+' question(s) • '+state.results.length+' result(s) in history.'+
    (state.settings.disablePractice?' <span class="badge red">Exam Day Lockdown ON</span>':'')+
    '</p></div>','home');
  document.getElementById('goDesigner').onclick=function(){ requireAdmin(function(){go('designer');}); };
  document.getElementById('goManager').onclick=function(){ go('manager'); };
}

/* ---------------- Designer ---------------- */
function renderDesigner(){
  var items=state.exams.map(function(e,i){
    return '<div class="list-item"><div><b>'+esc(e.title)+'</b><br><span class="muted">'+
      esc(e.subject||'No subject')+' • '+e.questions.length+' question(s) • '+
      e.time_limit_minutes+' min • pass '+e.pass_mark_percent+'%</span></div>'+
      '<div class="row"><button class="btn small" data-edit="'+i+'">Open</button></div></div>';
  }).join('')||'<p class="muted">No exams yet. Create one or import questions.</p>';
  render(header('🟣 Exam Designer','Create and import exams','purple')+licenceBanner()+
    '<div class="card"><h3>Exams on this phone</h3>'+items+'</div>'+
    '<div class="row"><button class="btn" id="newExam">➕ New Exam</button>'+
    '<button class="btn ghost" id="importBtn">📥 Import Questions / Exam File</button></div>',
    'designer');
  document.getElementById('newExam').onclick=function(){
    var e=KG.newExam('New Exam'); state.exams.push(e); save();
    go('examEdit',{examIndex:state.exams.length-1});
  };
  document.getElementById('importBtn').onclick=function(){ go('import',{}); };
  app.querySelectorAll('[data-edit]').forEach(function(b){
    b.onclick=function(){ go('examEdit',{examIndex:Number(b.getAttribute('data-edit'))}); };
  });
}
function renderExamEdit(){
  var i=view.examIndex, e=state.exams[i];
  if(!e){ go('designer'); return; }
  var qs=e.questions.map(function(q,qi){
    var flags=(q.exhibits&&q.exhibits.some(function(x){return x.image_b64;})?' 🖼️':'')+
      (q.exhibits&&q.exhibits.some(function(x){return x.title==='Table';})?' 📊':'');
    return '<div class="list-item"><div><b>'+(qi+1)+'.</b> '+esc(q.text.slice(0,90))+
      flags+'<br><span class="badge">'+esc(q.type.replace('_',' '))+'</span> '+
      '<span class="muted">'+q.marks+' mark(s)</span></div>'+
      '<button class="btn small ghost" data-q="'+qi+'">Edit</button></div>';
  }).join('')||'<p class="muted">No questions yet.</p>';
  render(header('🟣 Exam Designer',e.title,'purple')+
    '<div class="card"><h3>Exam details</h3>'+
    '<label class="field">Title<input id="fTitle" value="'+esc(e.title)+'"></label>'+
    '<label class="field">Subject<input id="fSubject" value="'+esc(e.subject||'')+'"></label>'+
    '<div class="row"><label class="field" style="flex:1">Time (minutes)<input id="fTime" type="number" min="1" value="'+e.time_limit_minutes+'"></label>'+
    '<label class="field" style="flex:1">Pass mark (%)<input id="fPass" type="number" min="1" max="100" value="'+e.pass_mark_percent+'"></label></div>'+
    '<label class="check-line"><input type="checkbox" id="fShuffleQ" '+(e.shuffle_questions?'checked':'')+'> Shuffle questions</label>'+
    '<label class="check-line"><input type="checkbox" id="fShuffleC" '+(e.shuffle_choices?'checked':'')+'> Shuffle choices</label>'+
    '<div class="row"><button class="btn green" id="saveExam">💾 Save Exam</button>'+
    '<button class="btn ghost" id="exportExam">📤 Export .kgexam</button>'+
    '<button class="btn red small" id="deleteExam">Delete Exam</button></div></div>'+
    '<div class="card"><div class="row spread"><h3>Questions ('+e.questions.length+')</h3>'+
    '<button class="btn small" id="addQ">➕ Add Question</button></div>'+qs+'</div>'+
    '<div class="row"><button class="btn ghost" id="backBtn">← All Exams</button>'+
    '<button class="btn ghost" id="importHere">📥 Import into this exam</button></div>','designer');
  function collect(){
    e.title=document.getElementById('fTitle').value.trim()||'Untitled Exam';
    e.subject=document.getElementById('fSubject').value.trim();
    e.time_limit_minutes=Math.max(1,Number(document.getElementById('fTime').value)||60);
    e.pass_mark_percent=Math.min(100,Math.max(1,Number(document.getElementById('fPass').value)||50));
    e.shuffle_questions=document.getElementById('fShuffleQ').checked;
    e.shuffle_choices=document.getElementById('fShuffleC').checked;
    e.updated_at=new Date().toISOString();
  }
  document.getElementById('saveExam').onclick=function(){ collect(); save(); toast('Exam saved.'); renderExamEdit(); };
  document.getElementById('exportExam').onclick=function(){
    collect(); save();
    download(e.title.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')+'.kgexam',
      KG.exportKgexam([e],e.title),'application/json');
  };
  document.getElementById('deleteExam').onclick=function(){
    confirmModal('Delete exam?','Delete <b>'+esc(e.title)+'</b> and its '+e.questions.length+
      ' question(s) from this phone?','Delete',function(){
        state.exams.splice(i,1); save(); go('designer'); },true);
  };
  document.getElementById('addQ').onclick=function(){
    collect(); e.questions.push(KG.newQuestion('single')); save();
    go('questionEdit',{examIndex:i,questionIndex:e.questions.length-1});
  };
  document.getElementById('backBtn').onclick=function(){ collect(); save(); go('designer'); };
  document.getElementById('importHere').onclick=function(){ collect(); save(); go('import',{examIndex:i}); };
  app.querySelectorAll('[data-q]').forEach(function(b){
    b.onclick=function(){ collect(); save();
      go('questionEdit',{examIndex:i,questionIndex:Number(b.getAttribute('data-q'))}); };
  });
}
function exhibitsHtml(q){
  return (q.exhibits||[]).map(function(ex){
    if(ex.image_b64) return '<div class="exhibit"><img alt="Diagram" src="data:image/png;base64,'+ex.image_b64+'"></div>';
    if(ex.text) return '<div class="exhibit"><pre>'+esc(ex.text)+'</pre></div>';
    return '';
  }).join('');
}
function renderQuestionEdit(){
  var e=state.exams[view.examIndex], q=e&&e.questions[view.questionIndex];
  if(!q){ go('designer'); return; }
  var types=[['single','Multiple Choice (one answer)'],['multiple','Multiple Choice (many answers)'],
    ['true_false','True / False'],['fill_blank','Fill in the Blank']];
  var optRows='';
  if(q.type!=='fill_blank'){
    var opts=q.type==='true_false'?['True','False']:(q.options.length?q.options:['','','','']);
    optRows=opts.map(function(o,i){
      var inputType=q.type==='multiple'?'checkbox':'radio';
      return '<div class="row" style="margin:8px 0"><input type="'+inputType+'" name="correctOpt" value="'+i+'" '+
        (q.correct.indexOf(i)>=0?'checked':'')+' style="width:24px;height:24px;accent-color:var(--green)">'+
        '<b>'+'ABCDEF'[i]+'.</b><input class="optText" data-i="'+i+'" value="'+esc(o)+
        '" placeholder="Option '+'ABCDEF'[i]+'" style="flex:1;padding:12px;border:1.5px solid var(--line);border-radius:12px;font-size:16px"></div>';
    }).join('')+'<p class="muted small">Tick the correct answer(s) on the left.</p>'+
      (q.type!=='true_false'?'<button class="btn small ghost" id="addOpt">➕ Add option</button>':'');
  }
  render(header('🟣 Question '+(view.questionIndex+1)+' of '+e.questions.length,e.title,'purple')+
    '<div class="card">'+exhibitsHtml(q)+
    '<label class="field">Question type<select id="qType">'+types.map(function(t){
      return '<option value="'+t[0]+'"'+(q.type===t[0]?' selected':'')+'>'+t[1]+'</option>'; }).join('')+
    '</select></label>'+
    '<label class="field">Question<textarea id="qText">'+esc(q.text)+'</textarea></label>'+
    optRows+
    (q.type==='fill_blank'?'<label class="field">Accepted answer(s) — one per line<textarea id="qAccepted">'+
      esc((q.accepted_answers||[]).join('\n'))+'</textarea></label>':'')+
    '<label class="field">Explanation (shown in review / practice)<textarea id="qExpl">'+esc(q.explanation||'')+'</textarea></label>'+
    '<div class="row"><label class="field" style="flex:1">Marks<input id="qMarks" type="number" min="1" value="'+q.marks+'"></label>'+
    '<label class="field" style="flex:1">Section<input id="qSection" value="'+esc(q.section||'')+'"></label></div>'+
    '<div class="row"><button class="btn green" id="saveQ">💾 Save Question</button>'+
    '<button class="btn ghost" id="backExam">← Back to Exam</button>'+
    '<button class="btn red small" id="deleteQ">Delete</button></div></div>','designer');
  function collect(){
    q.text=document.getElementById('qText').value.trim();
    q.explanation=document.getElementById('qExpl').value.trim();
    q.marks=Math.max(1,Number(document.getElementById('qMarks').value)||1);
    q.section=document.getElementById('qSection').value.trim();
    if(q.type==='fill_blank'){
      q.accepted_answers=document.getElementById('qAccepted').value.split('\n')
        .map(function(s){return s.trim();}).filter(Boolean);
      q.options=[]; q.correct=[];
    }else{
      q.options=Array.from(app.querySelectorAll('.optText')).map(function(inp){return inp.value.trim();});
      q.correct=Array.from(app.querySelectorAll('input[name=correctOpt]:checked'))
        .map(function(inp){return Number(inp.value);});
    }
  }
  document.getElementById('qType').onchange=function(ev){
    collect(); q.type=ev.target.value;
    if(q.type==='true_false'){ q.options=['True','False']; q.correct=q.correct.slice(0,1); }
    if(q.type!=='fill_blank'&&!q.options.length) q.options=['','','',''];
    save(); renderQuestionEdit();
  };
  var addOpt=document.getElementById('addOpt');
  if(addOpt) addOpt.onclick=function(){ collect();
    if(q.options.length<6) q.options.push(''); save(); renderQuestionEdit(); };
  document.getElementById('saveQ').onclick=function(){
    collect();
    if(!q.text){ toast('Type the question first.'); return; }
    if(q.type!=='fill_blank'&&!q.correct.length){ toast('Tick the correct answer.'); return; }
    if(q.type==='fill_blank'&&!q.accepted_answers.length){ toast('Enter an accepted answer.'); return; }
    save(); toast('Question saved.');
    go('examEdit',{examIndex:view.examIndex});
  };
  document.getElementById('backExam').onclick=function(){ collect(); save(); go('examEdit',{examIndex:view.examIndex}); };
  document.getElementById('deleteQ').onclick=function(){
    confirmModal('Delete question?','Delete this question?','Delete',function(){
      e.questions.splice(view.questionIndex,1); save(); go('examEdit',{examIndex:view.examIndex}); },true);
  };
}

/* ---------------- Import ---------------- */
var pendingImport=null;
function renderImport(){
  var examOptions=state.exams.map(function(e,i){
    return '<option value="'+i+'"'+(view.examIndex===i?' selected':'')+'>'+esc(e.title)+
      ' ('+e.questions.length+' q)</option>'; }).join('');
  render(header('📥 Import','TXT • Word (.docx) • PDF • Excel • CSV • .kgexam','purple')+
    '<div class="card"><h3>Step 1 — Choose file(s)</h3>'+
    '<p class="muted">Bulk-upload question files, or a .kgexam exam file from the computer version. '+
    'Word diagrams and tables attach to their questions. Scanned PDFs and password-protected .kgexam files cannot be read on the phone.</p>'+
    '<input type="file" id="importFiles" multiple accept=".txt,.docx,.pdf,.xlsx,.xlsm,.csv,.rtf,.kgexam" style="width:100%;padding:12px;border:1.5px dashed var(--purple);border-radius:12px">'+
    '<div id="importPreview" style="margin-top:12px"></div></div>'+
    '<div class="card"><h3>Step 2 — Import into</h3>'+
    '<label class="radio-line"><input type="radio" name="dest" value="add" checked> Add to selected exam</label>'+
    '<label class="radio-line"><input type="radio" name="dest" value="replace"> Replace its questions</label>'+
    '<label class="radio-line"><input type="radio" name="dest" value="new"> New exam</label>'+
    '<label class="field">Selected exam<select id="destExam">'+examOptions+'</select></label>'+
    '<div class="row"><button class="btn green" id="doImport" disabled>📥 Import Now</button>'+
    '<button class="btn ghost" id="cancelImport">Cancel</button></div></div>','designer');
  pendingImport=null;
  document.getElementById('cancelImport').onclick=function(){ go('designer'); };
  document.getElementById('importFiles').onchange=function(ev){
    var files=Array.from(ev.target.files||[]);
    if(!files.length) return;
    var preview=document.getElementById('importPreview');
    preview.innerHTML='<p class="muted">Reading '+files.length+' file(s)…</p>';
    var allQ=[],allExams=[],errors=[];
    Promise.all(files.map(function(f){
      return f.arrayBuffer().then(function(ab){ return KG.importFile(f.name,ab); })
        .then(function(r){
          if(r.exams) allExams=allExams.concat(r.exams);
          if(r.questions) allQ=allQ.concat(r.questions);
          (r.errors||[]).forEach(function(e){ errors.push(f.name+': '+e); });
        }).catch(function(err){ errors.push(f.name+': '+err.message); });
    })).then(function(){
      pendingImport={questions:allQ,exams:allExams};
      var imgs=allQ.reduce(function(n,q){return n+q.exhibits.filter(function(x){return x.image_b64;}).length;},0);
      var tbls=allQ.reduce(function(n,q){return n+q.exhibits.filter(function(x){return x.title==='Table';}).length;},0);
      var html='';
      if(allQ.length) html+='<p>✅ <b>'+allQ.length+' question(s) ready</b>'+
        (imgs?', '+imgs+' with diagrams':'')+(tbls?', '+tbls+' with tables':'')+'.</p>'+
        '<ol class="small">'+allQ.slice(0,10).map(function(q){
          return '<li>'+esc(q.text.slice(0,80))+'</li>'; }).join('')+'</ol>'+
        (allQ.length>10?'<p class="muted small">…and '+(allQ.length-10)+' more.</p>':'');
      if(allExams.length) html+='<p>✅ <b>'+allExams.length+' exam(s) ready</b> from .kgexam file: '+
        allExams.map(function(e){return esc(e.title)+' ('+e.questions.length+' q)';}).join(', ')+'</p>';
      if(errors.length) html+='<div class="banner">⚠️ '+errors.map(esc).join('<br>')+'</div>';
      if(!allQ.length&&!allExams.length) html+='<p class="muted">Nothing could be imported from the chosen file(s).</p>';
      preview.innerHTML=html;
      document.getElementById('doImport').disabled=!(allQ.length||allExams.length);
    });
  };
  document.getElementById('doImport').onclick=function(){
    if(!pendingImport) return;
    var dest=document.querySelector('input[name=dest]:checked').value;
    var targetIndex=Number(document.getElementById('destExam').value);
    var message='';
    if(pendingImport.exams.length){
      pendingImport.exams.forEach(function(e){ e.id=KG.newId('exam'); state.exams.push(e); });
      targetIndex=state.exams.length-1;
      message='Imported '+pendingImport.exams.length+' exam(s).';
    }
    if(pendingImport.questions.length){
      var exam;
      if(dest==='new'||!state.exams.length){
        exam=KG.newExam('Imported Questions'); state.exams.push(exam);
        targetIndex=state.exams.length-1;
      }else{
        exam=state.exams[targetIndex];
        if(dest==='replace'){ exam.questions=[]; exam.sections=[]; }
      }
      pendingImport.questions.forEach(function(q){
        if(q.section&&exam.sections.indexOf(q.section)<0) exam.sections.push(q.section);
        exam.questions.push(q);
      });
      message='Imported '+pendingImport.questions.length+' question(s) into "'+exam.title+
        '". It now has '+exam.questions.length+' question(s).';
    }
    save(); toast(message);
    go('examEdit',{examIndex:targetIndex});
  };
}

/* ---------------- Manager ---------------- */
function renderManager(){
  var items=state.exams.map(function(e,i){
    return '<div class="list-item"><div><b>'+esc(e.title)+'</b><br><span class="muted">'+
      esc(e.subject||'')+' • '+e.questions.length+' question(s) • '+e.time_limit_minutes+
      ' min • pass '+e.pass_mark_percent+'%</span></div>'+
      '<button class="btn small navy" data-start="'+i+'" '+(e.questions.length?'':'disabled')+'>Start</button></div>';
  }).join('')||'<p class="muted">No exams on this phone yet. A teacher can add one in Exam Designer or import a .kgexam file.</p>';
  render(header('🔵 Exam Manager','Choose an exam to begin','navy')+licenceBanner()+
    (state.settings.disablePractice?'<div class="banner locked">🔒 <b>Exam Day Lockdown is ON</b> — Practice Mode and result viewing are disabled by the teacher.</div>':'')+
    '<div class="card"><h3>Exams</h3>'+items+'</div>','manager');
  app.querySelectorAll('[data-start]').forEach(function(b){
    b.onclick=function(){ go('start',{examIndex:Number(b.getAttribute('data-start'))}); };
  });
}
function renderStart(){
  var e=state.exams[view.examIndex];
  if(!e){ go('manager'); return; }
  var s=state.settings;
  render(header('🔵 '+e.title,(e.subject||'')+' • '+e.questions.length+' questions','navy')+
    '<div class="card"><h3>Candidate details</h3>'+
    '<label class="field">Full name<input id="candName" autocomplete="name"></label>'+
    '<label class="field">Candidate ID / Admission No.<input id="candId"></label>'+
    '<label class="field">Class<input id="candClass"></label></div>'+
    '<div class="card"><h3>Mode</h3>'+
    '<label class="radio-line"><input type="radio" name="mode" value="exam" checked> 📝 Exam Mode</label>'+
    '<label class="radio-line"><input type="radio" name="mode" value="practice" '+
      (s.disablePractice?'disabled':'')+'> 🎯 Practice Mode'+
      (s.disablePractice?' <span class="badge red">disabled by teacher</span>':' — show answers while you work')+'</label>'+
    '<label class="radio-line"><input type="radio" name="mode" value="custom" '+
      (s.disableCustom?'disabled':'')+'> ⚙️ Custom Exam'+
      (s.disableCustom?' <span class="badge red">disabled by teacher</span>':' — choose how many questions')+'</label>'+
    '<label class="field">Custom: number of questions<input id="customCount" type="number" min="1" max="'+e.questions.length+'" value="'+Math.min(10,e.questions.length)+'"></label>'+
    '<label class="field">Time limit (minutes)'+(s.lockTimer?' <span class="badge red">locked by teacher</span>':'')+
    '<input id="timeMins" type="number" min="1" value="'+e.time_limit_minutes+'" '+(s.lockTimer?'disabled':'')+'></label>'+
    '<p class="muted">'+esc(e.instructions||'')+'</p>'+
    '<div class="row"><button class="btn navy" id="beginBtn">▶ Begin Exam</button>'+
    '<button class="btn ghost navy" id="backBtn">← Exam List</button></div></div>','manager');
  document.getElementById('backBtn').onclick=function(){ go('manager'); };
  document.getElementById('beginBtn').onclick=function(){
    var name=document.getElementById('candName').value.trim();
    if(!name){ toast('Enter the candidate name.'); return; }
    var mode=document.querySelector('input[name=mode]:checked').value;
    if(!KG.modeAllowed(state.settings,mode)){ toast('That mode is disabled by the teacher.'); return; }
    var count=mode==='custom'?Math.max(1,Number(document.getElementById('customCount').value)||10):0;
    var mins=state.settings.lockTimer?e.time_limit_minutes:
      Math.max(1,Number(document.getElementById('timeMins').value)||e.time_limit_minutes);
    startSession(e,{mode:mode,count:count,mins:mins,candidate:{
      name:name,id:document.getElementById('candId').value.trim(),
      class:document.getElementById('candClass').value.trim()}});
  };
}
function startSession(exam,opts){
  var questions=KG.prepareQuestions(exam,{count:opts.count||0,onlyIds:opts.onlyIds||null});
  if(!questions.length){ toast('No questions to attempt.'); return; }
  var runExam=Object.assign({},exam,{questions:questions});
  session={exam:runExam,sourceExamId:exam.id,mode:opts.mode,candidate:opts.candidate,
    answers:{},marked:{},index:0,leaveWarnings:0,shown:{},
    startedAt:new Date().toISOString(),startedMs:Date.now(),
    endsMs:Date.now()+opts.mins*60000,paused:false,pauseStart:0};
  go('runner');
  startTimer();
}
function startTimer(){
  stopTimer();
  timerId=setInterval(function(){
    if(!session||session.paused) return;
    var left=session.endsMs-Date.now();
    var el=document.getElementById('timer');
    if(el){ el.textContent=fmtTime(left); el.classList.toggle('low',left<=5*60000); }
    if(left<=0){ stopTimer(); toast('Time is up — submitting.'); submitSession(true); }
  },500);
}
function stopTimer(){ if(timerId){ clearInterval(timerId); timerId=null; } }
function fmtTime(ms){
  ms=Math.max(0,ms); var s=Math.ceil(ms/1000);
  var h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;
  return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');
}
document.addEventListener('visibilitychange',function(){
  if(document.hidden&&session&&state.settings.recordLeaving){
    session.leaveWarnings++;
    toast('⚠️ Warning recorded: you left the exam app ('+session.leaveWarnings+' time(s)).');
  }
});
function answerOf(q){ return session.answers[q.id]||{selected:[],text:''}; }
function renderRunner(){
  if(!session){ go('manager'); return; }
  var qs=session.exam.questions,q=qs[session.index],ans=answerOf(q);
  var answered=qs.filter(function(x){return KG.isAnswered(x,session.answers[x.id]);}).length;
  var markedCount=Object.keys(session.marked).filter(function(k){return session.marked[k];}).length;
  var showAnswerBtn=session.mode==='practice'&&!state.settings.disableShowAnswer;
  var body='';
  if(q.type==='fill_blank'){
    body='<label class="field">Your answer<input id="fillAnswer" value="'+esc(ans.text||'')+'" autocomplete="off"></label>';
  }else{
    body=q.options.map(function(o,i){
      var sel=ans.selected.indexOf(i)>=0;
      var cls='option'+(sel?' selected':'');
      if(session.shown[q.id]){
        if(q.correct.indexOf(i)>=0) cls+=' correct';
        else if(sel) cls+=' wrong';
      }
      return '<button class="'+cls+'" data-opt="'+i+'"><span class="letter">'+'ABCDEF'[i]+
        '</span><span>'+esc(o)+'</span></button>';
    }).join('');
    if(q.type==='multiple') body+='<p class="muted small">Select all that apply.</p>';
  }
  var feedback='';
  if(session.shown[q.id]){
    var ok=KG.isCorrect(q,ans);
    var correctText=q.type==='fill_blank'?(q.accepted_answers||[]).join(' / '):
      q.correct.map(function(i){return 'ABCDEF'[i]+'. '+q.options[i];}).join('; ');
    feedback='<div class="banner '+(ok?'ok':'locked')+'">'+(ok?'✅ Correct!':'❌ Not correct.')+
      '<br><b>Correct answer:</b> '+esc(correctText)+
      (q.explanation?'<br>'+esc(q.explanation):'')+'</div>';
  }
  render(header('🔵 '+session.exam.title,
    session.candidate.name+' • '+(session.mode==='practice'?'Practice Mode':session.mode==='custom'?'Custom Exam':'Exam Mode'),'navy')+
    '<div class="card"><div class="row spread"><span><b>Question '+(session.index+1)+' of '+qs.length+
    '</b><br><span class="muted small">'+answered+' answered • '+markedCount+' marked'+
    (session.leaveWarnings?' • ⚠️ '+session.leaveWarnings+' leave warning(s)':'')+'</span></span>'+
    '<span class="timer" id="timer">'+fmtTime(session.endsMs-Date.now())+'</span></div>'+
    '<div class="progress"><div style="width:'+Math.round(answered/qs.length*100)+'%"></div></div>'+
    exhibitsHtml(q)+'<p class="qtext">'+esc(q.text)+'</p>'+body+feedback+
    '<div class="row" style="margin-top:12px">'+
    '<button class="btn small ghost navy" id="markBtn">'+(session.marked[q.id]?'🚩 Marked':'🏳️ Mark')+'</button>'+
    '<button class="btn small ghost navy" id="paletteBtn">🔢 Question Palette</button>'+
    '<button class="btn small ghost navy" id="reviewBtn">📋 Review</button>'+
    (showAnswerBtn?'<button class="btn small teal" id="showBtn">'+(session.shown[q.id]?'Hide Answer':'👁 Show Answer')+'</button>':'')+
    (state.settings.allowPause?'<button class="btn small ghost navy" id="pauseBtn">⏸ Pause</button>':'')+
    '</div>'+
    '<div class="exam-nav"><button class="btn ghost navy" id="prevBtn" '+(session.index===0?'disabled':'')+'>← Previous</button>'+
    (session.index<qs.length-1
      ?'<button class="btn navy" id="nextBtn">Next →</button>'
      :'<button class="btn green" id="submitBtn">✔ Submit Exam</button>')+
    '</div></div>','manager');
  app.querySelectorAll('[data-opt]').forEach(function(b){
    b.onclick=function(){
      var i=Number(b.getAttribute('data-opt'));
      var a=answerOf(q);
      if(q.type==='multiple'){
        var at=a.selected.indexOf(i);
        if(at>=0) a.selected.splice(at,1); else a.selected.push(i);
      }else a.selected=[i];
      session.answers[q.id]=a; renderRunner();
    };
  });
  var fill=document.getElementById('fillAnswer');
  if(fill) fill.oninput=function(){ session.answers[q.id]={selected:[],text:fill.value}; };
  document.getElementById('markBtn').onclick=function(){
    session.marked[q.id]=!session.marked[q.id]; renderRunner(); };
  document.getElementById('paletteBtn').onclick=showPalette;
  document.getElementById('reviewBtn').onclick=function(){ go('review'); };
  var show=document.getElementById('showBtn');
  if(show) show.onclick=function(){ session.shown[q.id]=!session.shown[q.id]; renderRunner(); };
  var pause=document.getElementById('pauseBtn');
  if(pause) pause.onclick=function(){
    session.paused=true; session.pauseStart=Date.now();
    showModal('<h3>⏸ Exam paused</h3><p class="muted">The timer is paused. Tap Resume to continue.</p>'+
      '<button class="btn navy" id="resumeBtn">▶ Resume</button>');
    document.getElementById('resumeBtn').onclick=function(){
      session.endsMs+=Date.now()-session.pauseStart; session.paused=false;
      closeModal(); renderRunner();
    };
  };
  var prev=document.getElementById('prevBtn');
  if(prev) prev.onclick=function(){ session.index--; renderRunner(); };
  var next=document.getElementById('nextBtn');
  if(next) next.onclick=function(){ session.index++; renderRunner(); };
  var submit=document.getElementById('submitBtn');
  if(submit) submit.onclick=confirmSubmit;
}
function showPalette(){
  var qs=session.exam.questions;
  showModal('<h3>Question Palette</h3><p class="muted small">Green = answered • Amber = marked • Navy = current</p>'+
    '<div class="palette">'+qs.map(function(q,i){
      var cls=(i===session.index?'current ':'')+
        (session.marked[q.id]?'marked':(KG.isAnswered(q,session.answers[q.id])?'answered':''));
      return '<button class="'+cls+'" data-jump="'+i+'">'+(i+1)+'</button>';
    }).join('')+'</div><button class="btn ghost navy" id="palClose">Close</button>');
  document.getElementById('palClose').onclick=closeModal;
  document.querySelectorAll('[data-jump]').forEach(function(b){
    b.onclick=function(){ session.index=Number(b.getAttribute('data-jump'));
      closeModal(); renderRunner(); };
  });
}
function renderReview(){
  if(!session){ go('manager'); return; }
  var qs=session.exam.questions;
  var unanswered=qs.filter(function(q){return !KG.isAnswered(q,session.answers[q.id]);}).length;
  render(header('📋 Review Screen',session.exam.title,'navy')+
    '<div class="card"><p><b>'+(qs.length-unanswered)+' of '+qs.length+' answered</b>'+
    (unanswered?' • <span class="badge amber">'+unanswered+' unanswered</span>':'')+'</p>'+
    '<div class="palette">'+qs.map(function(q,i){
      var cls=(session.marked[q.id]?'marked':(KG.isAnswered(q,session.answers[q.id])?'answered':''));
      return '<button class="'+cls+'" data-jump="'+i+'">'+(i+1)+'</button>';
    }).join('')+'</div>'+
    '<div class="row"><button class="btn ghost navy" id="backRunner">← Back to Questions</button>'+
    '<button class="btn green" id="submitBtn">✔ Submit Exam</button></div></div>','manager');
  app.querySelectorAll('[data-jump]').forEach(function(b){
    b.onclick=function(){ session.index=Number(b.getAttribute('data-jump')); go('runner'); };
  });
  document.getElementById('backRunner').onclick=function(){ go('runner'); };
  document.getElementById('submitBtn').onclick=confirmSubmit;
}
function confirmSubmit(){
  var qs=session.exam.questions;
  var unanswered=qs.filter(function(q){return !KG.isAnswered(q,session.answers[q.id]);}).length;
  confirmModal('Submit exam?',
    'You answered <b>'+(qs.length-unanswered)+' of '+qs.length+'</b> questions.'+
    (unanswered?' <b>'+unanswered+' question(s) are unanswered.</b>':'')+
    '<br>After submitting you cannot change your answers.','Submit Exam',
    function(){ submitSession(false); });
}
function submitSession(auto){
  if(!session) return;
  stopTimer();
  var result=KG.scoreExam(session.exam,session.answers,{
    mode:session.mode,candidate:session.candidate,startedAt:session.startedAt,
    timeUsedSeconds:Math.round((Date.now()-session.startedMs)/1000),
    marked:session.marked,leaveWarnings:session.leaveWarnings});
  result.auto_submitted=!!auto;
  state.results.unshift(result); save();
  var mode=session.mode; session=null;
  go('result',{resultId:result.id,mode:mode});
}
function renderResult(){
  var r=state.results.find(function(x){return x.id===view.resultId;});
  if(!r){ go('manager'); return; }
  if(!KG.resultVisible(state.settings,view.mode||r.mode)){
    render(header('🔵 Exam Submitted',r.exam_title,'navy')+
      '<div class="card center"><div class="result-big">✓</div>'+
      '<h3>Exam submitted</h3><p class="muted">Thank you, '+esc(r.candidate.name||'')+
      '. Your result will be released by your teacher.</p>'+
      '<button class="btn navy" id="backList">Return to Exam List</button></div>','manager');
    document.getElementById('backList').onclick=function(){ go('manager'); };
    return;
  }
  var wrongIds=r.details.filter(function(d){return !d.correct;})
    .map(function(d){return d.question_id;});
  var review=r.details.map(function(d){
    var given=d.given&&d.given.selected&&d.given.selected.length
      ?d.given.selected.map(function(i){return 'ABCDEF'[i]+'. '+(d.options[i]||'');}).join('; ')
      :(d.given&&d.given.text?d.given.text:'(no answer)');
    var correct=d.type==='fill_blank'?(d.accepted_answers||[]).join(' / ')
      :d.correct_answer.map(function(i){return 'ABCDEF'[i]+'. '+(d.options[i]||'');}).join('; ');
    return '<div class="list-item"><div>'+(d.correct?'✅':'❌')+' <b>'+d.number+'.</b> '+esc(d.question)+
      '<br><span class="muted small">Your answer: '+esc(given)+
      (d.correct?'':'<br>Correct answer: '+esc(correct))+
      (d.explanation?'<br>'+esc(d.explanation):'')+'</span></div></div>';
  }).join('');
  render(header('🔵 Result',r.exam_title,'navy')+
    '<div class="card center"><span class="badge '+(r.passed?'green':'red')+'">'+
    (r.passed?'PASS':'FAIL')+'</span>'+
    '<div class="result-big">'+r.percent+'%</div>'+
    '<p class="muted">'+esc(r.candidate.name||'')+' • Score '+r.score+' / '+r.max_score+
    ' • Pass mark '+r.pass_mark_percent+'%<br>'+r.correct_count+' correct • '+
    r.wrong_count+' wrong • '+r.unanswered_count+' unanswered'+
    (r.leave_warnings?'<br>⚠️ Left the app '+r.leave_warnings+' time(s) during the exam':'')+
    (r.auto_submitted?'<br>⏰ Auto-submitted when time expired':'')+'</p>'+
    '<div class="row" style="justify-content:center">'+
    (wrongIds.length&&!state.settings.disablePractice
      ?'<button class="btn teal" id="retakeBtn">🎯 Retake Wrong Questions (Practice)</button>':'')+
    '<button class="btn navy" id="backList">Exam List</button></div></div>'+
    '<div class="card"><h3>Answer review</h3>'+review+'</div>','manager');
  document.getElementById('backList').onclick=function(){ go('manager'); };
  var retake=document.getElementById('retakeBtn');
  if(retake) retake.onclick=function(){
    var exam=state.exams.find(function(e){return e.id===r.exam_id;})||
      {id:r.exam_id,title:r.exam_title,subject:r.subject,time_limit_minutes:30,
       pass_mark_percent:r.pass_mark_percent,shuffle_questions:false,shuffle_choices:false,
       questions:r.details.map(function(d){
         var q=KG.newQuestion(d.type); q.id=d.question_id; q.text=d.question;
         q.options=d.options; q.correct=d.correct_answer;
         q.accepted_answers=d.accepted_answers; q.explanation=d.explanation;
         q.exhibits=d.exhibits||[]; return q; })};
    startSession(exam,{mode:'practice',mins:30,candidate:r.candidate,onlyIds:wrongIds});
  };
}

/* ---------------- History ---------------- */
function renderHistory(){
  var items=state.results.map(function(r,i){
    var hide=!KG.resultVisible(state.settings,r.mode);
    return '<div class="list-item"><div><b>'+esc(r.exam_title)+'</b><br><span class="muted small">'+
      esc(r.candidate.name||'')+' • '+esc((r.submitted_at||'').slice(0,16).replace('T',' '))+
      ' • '+esc(r.mode)+(r.leave_warnings?' • ⚠️ '+r.leave_warnings+' leave warning(s)':'')+
      '</span></div><div class="row">'+
      (hide?'<span class="badge amber">hidden</span>'
           :'<span class="badge '+(r.passed?'green':'red')+'">'+r.percent+'% '+(r.passed?'PASS':'FAIL')+'</span>')+
      '<button class="btn small ghost navy" data-open="'+i+'">Open</button></div></div>';
  }).join('')||'<p class="muted">No results yet. Completed exams will appear here.</p>';
  render(header('📜 Score History','Results saved on this phone','navy')+
    '<div class="card">'+items+'</div>'+
    (state.results.length?'<div class="row"><button class="btn ghost navy" id="csvBtn">📥 Export Results CSV</button>'+
    '<button class="btn red small" id="clearBtn">Clear History</button></div>':''),
    'history');
  app.querySelectorAll('[data-open]').forEach(function(b){
    b.onclick=function(){
      var r=state.results[Number(b.getAttribute('data-open'))];
      if(!KG.resultVisible(state.settings,r.mode)){
        requireAdmin(function(){ go('result',{resultId:r.id,mode:'practice'}); });
      }else go('result',{resultId:r.id,mode:r.mode});
    };
  });
  var csv=document.getElementById('csvBtn');
  if(csv) csv.onclick=function(){
    function cell(v){ return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'; }
    var lines=[['Candidate','ID','Class','Exam','Mode','Score','Max','Percent','Passed','Leave warnings','Submitted'].join(',')];
    state.results.forEach(function(r){
      lines.push([r.candidate.name,r.candidate.id,r.candidate.class,r.exam_title,r.mode,
        r.score,r.max_score,r.percent,r.passed?'PASS':'FAIL',r.leave_warnings||0,
        r.submitted_at].map(cell).join(','));
    });
    download('kaygold-exam-results.csv',lines.join('\n'),'text/csv');
  };
  var clear=document.getElementById('clearBtn');
  if(clear) clear.onclick=function(){
    requireAdmin(function(){
      confirmModal('Clear history?','Delete all '+state.results.length+' result(s) from this phone?',
        'Clear',function(){ state.results=[]; save(); renderHistory(); },true);
    });
  };
}

/* ---------------- Settings / activation ---------------- */
function toggleRow(key,label,desc){
  return '<div class="switch-line"><div><b>'+label+'</b><br><span class="muted small">'+desc+
    '</span></div><input type="checkbox" data-setting="'+key+'" '+
    (state.settings[key]?'checked':'')+'></div>';
}
function renderSettings(){
  var l=licence();
  render(header('⚙️ Settings','Administrator, lockdown, activation, backup')+licenceBanner()+
    '<div class="card"><h3>🔒 Exam Day Lockdown</h3>'+
    toggleRow('disablePractice','Disable Practice Mode','Students cannot practise or retake during the exam.')+
    toggleRow('disableShowAnswer','Disable Show Answer','No answer button in Practice Mode.')+
    toggleRow('hideResult','Hide result after exam','Candidate sees only “Exam submitted”. Result is still recorded for the teacher.')+
    toggleRow('lockTimer','Lock the timer','Students cannot change the time limit.')+
    toggleRow('disableCustom','Disable Custom Exam','Students cannot choose a shorter exam.')+
    toggleRow('recordLeaving','Record leaving the app','Count warnings when a student switches away during an exam.')+
    toggleRow('allowPause','Allow pause','Let candidates pause the timer.')+
    '<div class="row" style="margin-top:14px"><button class="btn red" id="lockdownBtn">🔒 Apply Exam Day Lockdown</button>'+
    '<button class="btn ghost" id="unlockBtn">Unlock All</button></div>'+
    '<p class="muted small">Lockdown sets every protection above at once. Set an administrator PIN below so students cannot turn it off.</p></div>'+
    '<div class="card"><h3>Administrator PIN</h3>'+
    '<p class="muted">'+(state.adminPinHash?'A PIN is set. Designer and Settings ask for it once per app opening.':'No PIN set yet.')+'</p>'+
    '<label class="field">New PIN (4+ digits)<input id="newPin" type="password" inputmode="numeric"></label>'+
    '<div class="row"><button class="btn" id="setPin">Set PIN</button>'+
    (state.adminPinHash?'<button class="btn ghost" id="removePin">Remove PIN</button>':'')+'</div></div>'+
    '<div class="card"><h3>Activation</h3><p class="muted">Device Code for this phone:</p>'+
    '<p><code class="device">'+esc(l.deviceCode)+'</code></p>'+
    '<div class="row"><button class="btn ghost" id="copyCode">📋 Copy Device Code</button>'+
    '<button class="btn" id="goActivation">Activate This Phone</button></div></div>'+
    '<div class="card"><h3>Backup</h3><p class="muted">Save all exams, results and settings to a file, or restore from one.</p>'+
    '<div class="row"><button class="btn ghost" id="backupBtn">📤 Backup (JSON)</button>'+
    '<label class="btn ghost" style="cursor:pointer">📥 Restore<input type="file" id="restoreFile" accept=".json" hidden></label></div></div>'+
    '<div class="card center"><p class="muted small">Kaygold Exam Suite Mobile • Version '+KG.VERSION+
    '<br>by Kaygold Techies • Fully offline</p></div>','settings');
  app.querySelectorAll('[data-setting]').forEach(function(inp){
    inp.onchange=function(){
      requireAdmin(function(){
        state.settings[inp.getAttribute('data-setting')]=inp.checked; save();
        toast('Setting saved.'); renderSettings();
      });
      inp.checked=!inp.checked; /* re-render after PIN check sets the truth */
    };
  });
  document.getElementById('lockdownBtn').onclick=function(){
    requireAdmin(function(){
      state.settings=KG.applyExamDayLockdown(state.settings); save();
      toast('🔒 Exam Day Lockdown applied.'); renderSettings();
    });
  };
  document.getElementById('unlockBtn').onclick=function(){
    requireAdmin(function(){
      state.settings=KG.defaultSettings(); save();
      toast('Lockdown removed.'); renderSettings();
    });
  };
  document.getElementById('setPin').onclick=function(){
    var v=document.getElementById('newPin').value.trim();
    if(v.length<4){ toast('PIN must be at least 4 characters.'); return; }
    state.adminPinHash=KG.sha256Hex('kgpin:'+v); adminUnlocked=true; save();
    toast('Administrator PIN set.'); renderSettings();
  };
  var removePin=document.getElementById('removePin');
  if(removePin) removePin.onclick=function(){
    requireAdmin(function(){ state.adminPinHash=''; save(); toast('PIN removed.'); renderSettings(); });
  };
  document.getElementById('copyCode').onclick=function(){
    var code=licence().deviceCode;
    if(navigator.clipboard) navigator.clipboard.writeText(code).then(function(){toast('Device Code copied.');});
    else toast(code);
  };
  document.getElementById('goActivation').onclick=function(){ go('activation'); };
  document.getElementById('backupBtn').onclick=function(){
    download('kaygold-exam-mobile-backup.json',JSON.stringify(state,null,2),'application/json');
  };
  document.getElementById('restoreFile').onchange=function(ev){
    var f=ev.target.files[0]; if(!f) return;
    f.text().then(function(text){
      var data=JSON.parse(text);
      if(!data||!Array.isArray(data.exams)) throw new Error('bad backup');
      confirmModal('Restore backup?','Replace exams, results and settings on this phone with the backup?',
        'Restore',function(){
          var seed=state.licence.deviceSeed;
          state=data; state.licence.deviceSeed=seed; /* licence stays tied to this phone */
          state.settings=Object.assign(KG.defaultSettings(),state.settings||{});
          save(); toast('Backup restored.'); go('home');
        });
    }).catch(function(){ toast('That file is not a Kaygold Exam Mobile backup.'); });
  };
}
function renderActivation(){
  var l=licence();
  render(header('🔑 Activation','One key activates one phone')+licenceBanner()+
    '<div class="card"><p class="muted">Send this Device Code and your exact school/organisation name to Kaygold Techies to receive your activation key.</p>'+
    '<p class="center"><code class="device">'+esc(l.deviceCode)+'</code></p>'+
    '<div class="row" style="justify-content:center"><button class="btn ghost" id="copyCode">📋 Copy Device Code</button></div>'+
    '<label class="field">School / organisation name (exactly as registered)<input id="orgName" value="'+esc(state.licence.org||'')+'"></label>'+
    '<label class="field">Activation key<input id="actKey" placeholder="KE-XXXXX-XXXXX-XXXXX-XXXXX-P" autocomplete="off"></label>'+
    '<div class="row"><button class="btn green" id="activateBtn">✔ Activate Now</button>'+
    '<button class="btn ghost" id="backSettings">← Settings</button></div>'+
    '<p class="muted small">A key works on this phone only. A second phone needs its own key.</p></div>',
    'settings');
  document.getElementById('copyCode').onclick=function(){
    if(navigator.clipboard) navigator.clipboard.writeText(l.deviceCode)
      .then(function(){toast('Device Code copied.');});
  };
  document.getElementById('backSettings').onclick=function(){ go('settings'); };
  document.getElementById('activateBtn').onclick=function(){
    var org=document.getElementById('orgName').value.trim();
    var key=document.getElementById('actKey').value.trim().toUpperCase();
    var v=KG.verifyKey(key,org,l.deviceCode);
    if(v.ok){
      state.licence.org=KG.normaliseName(org); state.licence.key=key; save();
      toast('✅ '+v.message); go('home');
    }else toast(v.message);
  };
}

go(locked()?'settings':'home');
})();
