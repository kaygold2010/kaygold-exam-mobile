/* Kaygold Exam Suite Mobile — core logic (pure, testable in Node and browser).
   Original Kaygold Techies code. Offline: no network, no CDN libraries. */
(function (global) {
'use strict';
var VERSION = '1.0.0';
var TRIAL_DAYS = 10;

/* ---------------- SHA-256 / HMAC (pure JS, sync) ---------------- */
var K256 = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function utf8(str){ return new TextEncoder().encode(String(str)); }
function sha256Bytes(input){
  var bytes = typeof input === 'string' ? utf8(input) : new Uint8Array(input);
  var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  var bitLen = bytes.length*8;
  var padded = new Uint8Array((((bytes.length+9+63)>>6)<<6));
  padded.set(bytes); padded[bytes.length]=0x80;
  var dv=new DataView(padded.buffer);
  dv.setUint32(padded.length-4, bitLen>>>0);
  dv.setUint32(padded.length-8, Math.floor(bitLen/4294967296));
  var w=new Uint32Array(64);
  function rr(x,n){return (x>>>n)|(x<<(32-n));}
  for(var off=0;off<padded.length;off+=64){
    for(var i=0;i<16;i++) w[i]=dv.getUint32(off+i*4);
    for(i=16;i<64;i++){
      var s0=rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3);
      var s1=rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10);
      w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
    }
    var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for(i=0;i<64;i++){
      var S1=rr(e,6)^rr(e,11)^rr(e,25), ch=(e&f)^(~e&g);
      var t1=(h+S1+ch+K256[i]+w[i])>>>0;
      var S0=rr(a,2)^rr(a,13)^rr(a,22), maj=(a&b)^(a&c)^(b&c);
      var t2=(S0+maj)>>>0;
      h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    H=[(H[0]+a)>>>0,(H[1]+b)>>>0,(H[2]+c)>>>0,(H[3]+d)>>>0,(H[4]+e)>>>0,(H[5]+f)>>>0,(H[6]+g)>>>0,(H[7]+h)>>>0];
  }
  var out=new Uint8Array(32), odv=new DataView(out.buffer);
  H.forEach(function(v,i){odv.setUint32(i*4,v);});
  return out;
}
function hex(bytes){ return Array.from(bytes).map(function(b){return b.toString(16).padStart(2,'0');}).join(''); }
function sha256Hex(input){ return hex(sha256Bytes(input)); }
function hmacSha256Hex(keyStr, msgStr){
  var key=utf8(keyStr); if(key.length>64) key=sha256Bytes(key);
  var ipad=new Uint8Array(64), opad=new Uint8Array(64);
  for(var i=0;i<64;i++){ var k=i<key.length?key[i]:0; ipad[i]=k^0x36; opad[i]=k^0x5c; }
  var msg=utf8(msgStr), inner=new Uint8Array(64+msg.length);
  inner.set(ipad); inner.set(msg,64);
  var ih=sha256Bytes(inner), outer=new Uint8Array(64+32);
  outer.set(opad); outer.set(ih,64);
  return hex(sha256Bytes(outer));
}

/* ---------------- Licensing (compatible with desktop keygen) ----------------
   Same product string, payload and signing secret as desktop licensing.py,
   so keys from the existing owner key generator activate this phone app.
   The secret must be rotated before commercial sale exactly as on desktop;
   rotating it invalidates keys already issued. */
var _PRODUCT='KAYGOLD-EXAM-SUITE';
var _SECRET='kaygold-exam-suite-owner-secret-v2-change-before-sale';
function normaliseName(name){ return String(name||'').trim().replace(/\s+/g,' ').toUpperCase(); }
function deviceCodeFromSeed(seed){
  var raw=sha256Hex(String(seed)).toUpperCase().slice(0,12);
  return 'KE-'+raw.slice(0,4)+'-'+raw.slice(4,8)+'-'+raw.slice(8,12);
}
function expectedKey(org, code, type, expiry){
  var payload=[_PRODUCT,normaliseName(org),String(code).trim().toUpperCase(),type,expiry||''].join('|');
  var body=hmacSha256Hex(_SECRET,payload).toUpperCase().slice(0,20);
  var groups=[]; for(var i=0;i<20;i+=5) groups.push(body.slice(i,i+5));
  return 'KE-'+groups.join('-')+'-'+(type==='permanent'?'P':String(expiry).replace(/-/g,''));
}
function verifyKey(key, org, code, today){
  key=String(key||'').trim().toUpperCase();
  if(!key) return {ok:false,message:'Enter the activation key.'};
  var suffix=key.split('-').pop();
  var wrong='This key was not issued for this phone. Keys are issued for one organisation name and one Device Code ('+code+'). Check the name is typed exactly as registered — a second phone needs its own key.';
  if(suffix==='P'){
    if(key===expectedKey(org,code,'permanent',''))
      return {ok:true,licenceType:'permanent',expiry:null,message:'Permanent licence activated.'};
    return {ok:false,message:wrong};
  }
  if(/^\d{8}$/.test(suffix)){
    var expiry=suffix.slice(0,4)+'-'+suffix.slice(4,6)+'-'+suffix.slice(6,8);
    if(key===expectedKey(org,code,'1year',expiry)){
      var now=today||new Date().toISOString().slice(0,10);
      if(now>expiry) return {ok:false,licenceType:'1year',expiry:expiry,message:'This licence expired on '+expiry+'.'};
      return {ok:true,licenceType:'1year',expiry:expiry,message:'Licence activated until '+expiry+'.'};
    }
    return {ok:false,message:wrong};
  }
  return {ok:false,message:'This key is not recognised. Check it was copied completely.'};
}
function licenceStatus(lic, today){
  today=today||new Date().toISOString().slice(0,10);
  var code=deviceCodeFromSeed(lic.deviceSeed||'');
  if(lic.key&&lic.org){
    var v=verifyKey(lic.key,lic.org,code,today);
    if(v.ok) return {state:'licensed',org:normaliseName(lic.org),licenceType:v.licenceType,expiry:v.expiry,deviceCode:code};
    if(v.licenceType==='1year') return {state:'locked',reason:'expired',expiry:v.expiry,deviceCode:code};
  }
  var start=lic.trialStart||today;
  var elapsed=Math.round((Date.parse(today)-Date.parse(start))/86400000);
  if(elapsed<0) elapsed=0; /* clock moved backwards: do not extend trial */
  var daysLeft=TRIAL_DAYS-elapsed;
  if(daysLeft>0) return {state:'trial',daysLeft:daysLeft,deviceCode:code};
  return {state:'locked',reason:'trial_ended',daysLeft:0,deviceCode:code};
}

/* ---------------- Model ---------------- */
var counter=0;
function newId(prefix){ counter++; return prefix+'-'+Date.now().toString(36)+counter.toString(36)+Math.random().toString(36).slice(2,8); }
function newQuestion(type){
  type=type||'single';
  return {id:newId('q'),type:type,text:'',
    options:type==='true_false'?['True','False']:(type==='fill_blank'?[]:['','','','']),
    correct:[],accepted_answers:[],targets:[],correct_map:{},correct_pairs:[],
    correct_regions:[],image_b64:'',marks:1,complexity:5,section:'',topic:'',
    explanation:'',reference:'',allow_shuffle_choices:true,check_selected_count:true,
    case_sensitive:false,ignore_multiple_spaces:true,trim_response:true,
    reorder_only:false,exhibits:[],case_study:null};
}
function newExam(title){
  var now=new Date().toISOString();
  return {id:newId('exam'),title:title||'Untitled Exam',code:'',subject:'',
    exam_type:'standard',description:'',show_description:true,
    instructions:'Answer all questions. You may mark a question and return to it from the Review screen before ending the exam.',
    time_limit_minutes:60,pass_mark_percent:50,shuffle_questions:true,
    shuffle_choices:true,show_review_after_submit:true,sections:[],questions:[],
    created_at:now,updated_at:now};
}
function sampleExam(){
  var e=newExam('Sample Exam — General Knowledge');
  e.subject='General Knowledge'; e.code='SAMPLE'; e.time_limit_minutes=10;
  e.sections=['General Knowledge'];
  function q(text,options,correct,expl,type){
    var x=newQuestion(type||'single'); x.text=text; x.options=options;
    x.correct=correct; x.explanation=expl||''; x.section='General Knowledge'; return x;
  }
  e.questions=[
    q('What is the capital of Nigeria?',['Lagos','Abuja','Kano','Ibadan'],[1],'Abuja is the capital of Nigeria.'),
    q('Which is the largest ocean on Earth?',['Atlantic','Indian','Arctic','Pacific'],[3],'The Pacific Ocean is the largest.'),
    q('What is 15 + 27?',['32','42','52','41'],[1],'15 + 27 = 42.'),
    q('Water is made of hydrogen and oxygen.',['True','False'],[0],'H2O: two hydrogen atoms and one oxygen atom.','true_false'),
    q('Which of these are prime numbers?',['2','3','4','9'],[0,1],'2 and 3 are prime.','multiple')
  ];
  var fb=newQuestion('fill_blank');
  fb.text='The capital of Nigeria is ____.'; fb.accepted_answers=['Abuja'];
  fb.section='General Knowledge'; fb.explanation='Abuja.';
  e.questions.push(fb);
  return e;
}

/* ---------------- Settings / lockdown ---------------- */
function defaultSettings(){
  return {disablePractice:false,disableShowAnswer:false,hideResult:false,
    lockTimer:false,disableCustom:false,recordLeaving:true,allowPause:true};
}
function applyExamDayLockdown(settings){
  var s=Object.assign({},settings||defaultSettings());
  s.disablePractice=true; s.disableShowAnswer=true; s.hideResult=true;
  s.lockTimer=true; s.disableCustom=true; s.recordLeaving=true; s.allowPause=false;
  return s;
}
function modeAllowed(settings,mode){
  settings=settings||defaultSettings();
  if(mode==='practice'&&settings.disablePractice) return false;
  if(mode==='custom'&&settings.disableCustom) return false;
  return true;
}
function resultVisible(settings,mode){
  if(mode==='practice') return true;
  return !(settings&&settings.hideResult);
}

/* ---------------- Scoring ---------------- */
function normText(s,q){
  s=String(s==null?'':s);
  if(!q||q.trim_response!==false) s=s.trim();
  if(!q||q.ignore_multiple_spaces!==false) s=s.replace(/\s+/g,' ');
  if(!q||!q.case_sensitive) s=s.toLowerCase();
  return s;
}
function isAnswered(q,ans){
  if(!ans) return false;
  if(q.type==='fill_blank') return String(ans.text||'').trim().length>0;
  return Array.isArray(ans.selected)&&ans.selected.length>0;
}
function isCorrect(q,ans){
  if(!isAnswered(q,ans)) return false;
  if(q.type==='fill_blank'){
    var given=normText(ans.text,q);
    return (q.accepted_answers||[]).some(function(a){return normText(a,q)===given;});
  }
  var sel=(ans.selected||[]).slice().sort(function(a,b){return a-b;});
  var cor=(q.correct||[]).slice().sort(function(a,b){return a-b;});
  return sel.length===cor.length&&sel.every(function(v,i){return v===cor[i];});
}
function scoreExam(exam,answers,opts){
  opts=opts||{}; answers=answers||{};
  var details=[],score=0,max=0,correct=0,wrong=0,unanswered=0;
  exam.questions.forEach(function(q,i){
    var marks=Number(q.marks||1); max+=marks;
    var ans=answers[q.id], answered=isAnswered(q,ans), ok=answered&&isCorrect(q,ans);
    if(ok){score+=marks;correct++;} else if(answered) wrong++; else unanswered++;
    details.push({number:i+1,question_id:q.id,type:q.type,question:q.text,
      options:(q.options||[]).slice(),exhibits:q.exhibits||[],
      given:ans||null,correct_answer:(q.correct||[]).slice(),
      accepted_answers:(q.accepted_answers||[]).slice(),
      answered:answered,correct:ok,marked:!!(opts.marked&&opts.marked[q.id]),
      marks_awarded:ok?marks:0,marks_possible:marks,
      explanation:q.explanation||'',section:q.section||''});
  });
  var percent=max?Math.round(score/max*10000)/100:0;
  return {id:newId('result'),exam_id:exam.id,exam_title:exam.title,
    subject:exam.subject||'',mode:opts.mode||'exam',candidate:opts.candidate||{},
    started_at:opts.startedAt||null,submitted_at:new Date().toISOString(),
    time_used_seconds:opts.timeUsedSeconds||null,
    leave_warnings:opts.leaveWarnings||0,
    score:score,max_score:max,percent:percent,
    pass_mark_percent:Number(exam.pass_mark_percent||50),
    passed:percent>=Number(exam.pass_mark_percent||50),
    correct_count:correct,wrong_count:wrong,unanswered_count:unanswered,
    total_questions:details.length,details:details};
}
function shuffle(arr,rng){
  rng=rng||Math.random; var a=arr.slice();
  for(var i=a.length-1;i>0;i--){var j=Math.floor(rng()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}
  return a;
}
function prepareQuestions(exam,opts){
  opts=opts||{};
  var qs=exam.questions.map(function(q){return JSON.parse(JSON.stringify(q));});
  if(opts.onlyIds) qs=qs.filter(function(q){return opts.onlyIds.indexOf(q.id)>=0;});
  if(exam.shuffle_questions&&!opts.onlyIds) qs=shuffle(qs,opts.rng);
  if(opts.count&&opts.count>0) qs=qs.slice(0,opts.count);
  if(exam.shuffle_choices) qs.forEach(function(q){
    if(q.type==='fill_blank'||q.type==='true_false'||q.allow_shuffle_choices===false) return;
    var order=shuffle(q.options.map(function(_,i){return i;}),opts.rng);
    var inv={}; order.forEach(function(oldIdx,newIdx){inv[oldIdx]=newIdx;});
    q.options=order.map(function(i){return q.options[i];});
    q.correct=(q.correct||[]).map(function(i){return inv[i];}).sort(function(a,b){return a-b;});
  });
  return qs;
}

/* ---------------- Text / CSV question parsing ---------------- */
function lettersToIndexes(str,options){
  var out=[],s=String(str||'').trim();
  var parts=s.split(/[;,\s]+/).filter(Boolean);
  var allLetters=parts.length&&parts.every(function(p){return /^[A-Za-z]$/.test(p);});
  if(allLetters){ parts.forEach(function(p){var i=p.toUpperCase().charCodeAt(0)-65; if(i>=0&&i<26&&out.indexOf(i)<0)out.push(i);}); return out; }
  if(/^[A-Za-z]{2,}$/.test(s)&&s.length<=6){ s.split('').forEach(function(p){var i=p.toUpperCase().charCodeAt(0)-65; if(out.indexOf(i)<0)out.push(i);}); return out; }
  if(options){ var idx=options.findIndex(function(o){return normText(o)===normText(s);});
    if(idx>=0) return [idx]; }
  return out;
}
var IMG_MARK='\u0001IMG', TBL_MARK='\u0001TBL';
function parseQuestionsText(text,exhibitsByMarker){
  exhibitsByMarker=exhibitsByMarker||{};
  var questions=[],errors=[],section='',current=null,pendingExhibits=[],answerKey={},inKey=false;
  function flush(){
    if(!current) return;
    if(current.options.length&&current.correct.length===0&&answerKey[current._num])
      current.correct=lettersToIndexes(answerKey[current._num],current.options);
    if(!current.options.length&&current._answerText){
      current.type='fill_blank'; current.accepted_answers=[current._answerText];
    }
    if(current.options.length===2&&/^true$/i.test(current.options[0])&&/^false$/i.test(current.options[1]))
      current.type='true_false';
    else if(current.correct.length>1&&current.type==='single') current.type='multiple';
    delete current._answerText;
    var isHeading=!current.options.length&&!current._answerText&&
      current.text.indexOf('____')<0;
    if(isHeading&&current.exhibits.length)
      pendingExhibits=current.exhibits.concat(pendingExhibits);
    if(current.text.trim()&&!isHeading) questions.push(current);
    current=null;
  }
  function startQuestion(qtext,num){
    flush();
    current=newQuestion('single'); current.options=[]; current.text=qtext.trim();
    current.section=section; current._num=num||(questions.length+1);
    if(pendingExhibits.length){ current.exhibits=pendingExhibits; pendingExhibits=[]; }
  }
  function addInlineOptions(rest){
    /* "A. x B. y C. z D. w" possibly followed by ANSWER: C */
    var ansMatch=rest.match(/\b(?:correct\s+answer|answer|ans|correct|key)\s*[:\-]\s*([A-Za-z](?:\s*[,;]\s*[A-Za-z])?)\s*$/i);
    var ans=null;
    if(ansMatch){ ans=ansMatch[1]; rest=rest.slice(0,ansMatch.index).trim(); }
    var parts=rest.split(/\s+(?=[A-F][\.\)]\s)/);
    var opts=[];
    parts.forEach(function(p){
      var m=p.match(/^([A-F])[\.\)]\s*(.+)$/);
      if(m) opts.push(m[2].trim());
    });
    if(opts.length>=2){
      current.options=opts;
      if(ans) current.correct=lettersToIndexes(ans,opts);
      return true;
    }
    return false;
  }
  var lines=String(text||'').replace(/\r\n?/g,'\n').split('\n');
  lines.forEach(function(raw){
    var line=raw.trim();
    if(line.indexOf(IMG_MARK)===0||line.indexOf(TBL_MARK)===0){
      var ex=exhibitsByMarker[line];
      if(ex){ if(current&&!current.correct.length&&!current._answerText) current.exhibits.push(ex);
              else pendingExhibits.push(ex); }
      return;
    }
    if(!line) return;
    var m;
    if(/^(answer\s*key|marking\s*scheme|answers)\s*:?\s*$/i.test(line)){ inKey=true; return; }
    if(inKey){
      var km=line.match(/^(?:q(?:uestion)?\s*)?(\d+)\s*[\.\)\:\-]\s*([A-Za-z])\b/);
      if(km){ answerKey[Number(km[1])]=km[2]; return; }
      /* "1. B 2. C 3. A" on one line */
      var pairs=line.match(/(\d+)\s*[\.\)]\s*([A-Za-z])\b/g);
      if(pairs&&pairs.length>1){ pairs.forEach(function(p){var mm=p.match(/(\d+)\s*[\.\)]\s*([A-Za-z])/); answerKey[Number(mm[1])]=mm[2];}); return; }
      inKey=false;
    }
    if((m=line.match(/^section\s*[:\-]\s*(.+)$/i))){ section=m[1].trim(); return; }
    if((m=line.match(/^(?:explanation|rationale|solution)\s*[:\-]\s*(.+)$/i))){ if(current)current.explanation=m[1].trim(); return; }
    if((m=line.match(/^reference\s*[:\-]\s*(.+)$/i))){ if(current)current.reference=m[1].trim(); return; }
    if((m=line.match(/^marks?\s*[:\-]\s*([\d\.]+)/i))){ if(current)current.marks=Number(m[1])||1; return; }
    if((m=line.match(/^(?:correct\s+answer|answer|ans|correct|key)\s*[:\-]\s*(.+)$/i))){
      if(current){
        var idx=lettersToIndexes(m[1],current.options);
        if(idx.length&&current.options.length) current.correct=idx;
        else current._answerText=m[1].trim();
      }
      return;
    }
    /* numbered question */
    if((m=line.match(/^(?:q(?:uestion)?\s*)?\(?(\d+)\)?\s*[\.\)\:\-]\s*(.+)$/i))&&!/^[A-F][\.\)]/.test(line)){
      var rest=m[2];
      var inlineAt=rest.search(/\s[A-F][\.\)]\s/);
      startQuestion(inlineAt>0?rest.slice(0,inlineAt):rest,Number(m[1]));
      if(inlineAt>0) addInlineOptions(rest.slice(inlineAt+1));
      return;
    }
    /* option line */
    if((m=line.match(/^\*?\s*\(?([A-F])\)?\s*[\.\)\:\-]\s*(.+)$/))&&current){
      var marked=/^\*/.test(line);
      current.options.push(m[2].trim());
      if(marked) current.correct=[current.options.length-1];
      return;
    }
    /* unnumbered one-paragraph question with inline options */
    var ia=line.search(/\sA[\.\)]\s/);
    if(ia>0&&/\sB[\.\)]\s/.test(line)){
      startQuestion(line.slice(0,ia));
      addInlineOptions(line.slice(ia+1));
      return;
    }
    /* continuation / unnumbered question start */
    if(!current||current.correct.length||current._answerText||current.explanation){
      if(current&&(current.correct.length||current._answerText)) startQuestion(line);
      else if(!current) startQuestion(line);
      else current.text+=' '+line;
    } else if(current.options.length){
      current.options[current.options.length-1]+=' '+line;
    } else current.text+=' '+line;
  });
  flush();
  questions.forEach(function(q){
    if(q.options.length&&!q.correct.length&&answerKey[q._num])
      q.correct=lettersToIndexes(answerKey[q._num],q.options);
    if(q.correct.length>1&&q.type==='single') q.type='multiple';
    delete q._num;
  });
  questions.forEach(function(q,i){
    if(q.type!=='fill_blank'&&q.options.length&&!q.correct.length)
      errors.push('Question '+(i+1)+' has no correct answer marked — tick it in the Question Editor.');
  });
  return {questions:questions,errors:errors};
}
function parseCsvRows(text){
  var rows=[],row=[],cell='',inQ=false,s=String(text||'');
  for(var i=0;i<s.length;i++){
    var c=s[i];
    if(inQ){ if(c==='"'){ if(s[i+1]==='"'){cell+='"';i++;} else inQ=false; } else cell+=c; }
    else if(c==='"') inQ=true;
    else if(c===','){ row.push(cell); cell=''; }
    else if(c==='\n'){ row.push(cell); rows.push(row); row=[]; cell=''; }
    else if(c!=='\r') cell+=c;
  }
  if(cell!==''||row.length){ row.push(cell); rows.push(row); }
  return rows.filter(function(r){return r.some(function(c){return String(c).trim();});});
}
var TYPE_ALIASES={single:'single',mcq:'single','multiple choice':'single',multiple:'multiple',
  'multiple select':'multiple','multiple answers':'multiple',true_false:'true_false',
  'true/false':'true_false','true or false':'true_false',fill_blank:'fill_blank',
  'fill in the blank':'fill_blank','short answer':'fill_blank'};
function rowsToQuestions(rows){
  if(!rows.length) return {questions:[],errors:['The file is empty.']};
  var headerIdx=-1,map={};
  for(var r=0;r<Math.min(rows.length,5);r++){
    var cells=rows[r].map(function(c){return String(c).trim().toLowerCase();});
    if(cells.some(function(c){return c==='question'||c==='question text';})){ headerIdx=r;
      cells.forEach(function(c,i){
        if(c==='question'||c==='question text')map.question=i;
        else if(c==='type'||c==='question type')map.type=i;
        else if(/^option\s*[a-f]$/.test(c)||/^choice\s*[a-f]$/.test(c))map['opt'+c.slice(-1).toUpperCase()]=i;
        else if(c==='correct'||c==='answer'||c==='correct answer')map.correct=i;
        else if(c==='explanation')map.explanation=i;
        else if(c==='section')map.section=i;
        else if(c==='topic')map.topic=i;
        else if(c==='marks'||c==='mark')map.marks=i;
        else if(c==='complexity'||c==='difficulty')map.complexity=i;
        else if(c==='reference')map.reference=i;
      });
      break;
    }
  }
  var questions=[],errors=[];
  var start=headerIdx>=0?headerIdx+1:0;
  for(var i=start;i<rows.length;i++){
    var row=rows[i];
    function get(key){ return map[key]!=null?String(row[map[key]]||'').trim():''; }
    var qtext=headerIdx>=0?get('question'):String(row[0]||'').trim();
    if(!qtext) continue;
    var type=TYPE_ALIASES[get('type').toLowerCase()]||'single';
    var options=[];
    'ABCDEF'.split('').forEach(function(L){
      var v=headerIdx>=0?get('opt'+L):String(row[1+options.length]||'').trim();
      if(v) options.push(v);
    });
    var correctRaw=headerIdx>=0?get('correct'):'';
    var q=newQuestion(type); q.text=qtext;
    if(type==='fill_blank'){ q.options=[]; q.accepted_answers=correctRaw?[correctRaw]:[]; }
    else{
      q.options=options.length?options:(type==='true_false'?['True','False']:[]);
      q.correct=lettersToIndexes(correctRaw,q.options);
      if(q.correct.length>1&&type==='single') q.type='multiple';
    }
    q.explanation=get('explanation'); q.section=get('section'); q.topic=get('topic');
    q.reference=get('reference');
    if(get('marks')) q.marks=Number(get('marks'))||1;
    if(get('complexity')) q.complexity=Math.min(10,Math.max(1,Number(get('complexity'))||5));
    questions.push(q);
  }
  if(!questions.length) errors.push('No questions were recognised. Use the template columns: Question, Type, Option A–F, Correct, Explanation…');
  return {questions:questions,errors:errors};
}
function parseCsv(text){ return rowsToQuestions(parseCsvRows(text)); }
function stripRtf(text){
  return String(text||'').replace(/\\par[d]?\b/g,'\n').replace(/\\'[0-9a-fA-F]{2}/g,' ')
    .replace(/\{\\\*[^}]*\}/g,'').replace(/\\[a-zA-Z]+-?\d*\s?/g,'')
    .replace(/[{}]/g,'').replace(/\n{3,}/g,'\n\n');
}

/* ---------------- ZIP reader (docx/xlsx, offline) ---------------- */
function inflateRaw(bytes){
  if(typeof DecompressionStream!=='undefined'){
    var ds=new DecompressionStream('deflate-raw');
    var stream=new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function(ab){return new Uint8Array(ab);});
  }
  if(typeof require!=='undefined'){ /* Node tests */
    return Promise.resolve(new Uint8Array(require('zlib').inflateRawSync(Buffer.from(bytes))));
  }
  return Promise.reject(new Error('This device cannot unzip Office files.'));
}
function inflateZlib(bytes){
  if(typeof DecompressionStream!=='undefined'){
    var ds=new DecompressionStream('deflate');
    var stream=new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function(ab){return new Uint8Array(ab);});
  }
  if(typeof require!=='undefined'){
    return Promise.resolve(new Uint8Array(require('zlib').inflateSync(Buffer.from(bytes))));
  }
  return Promise.reject(new Error('This device cannot decompress this file.'));
}
function readZip(arrayBuffer){
  var bytes=new Uint8Array(arrayBuffer), dv=new DataView(arrayBuffer);
  var eocd=-1;
  for(var i=bytes.length-22;i>=0;i--){ if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;} }
  if(eocd<0) return Promise.reject(new Error('Not a valid Office (.docx/.xlsx) file.'));
  var count=dv.getUint16(eocd+10,true), cdOff=dv.getUint32(eocd+16,true);
  var entries={}, pos=cdOff, jobs=[];
  for(var n=0;n<count;n++){
    if(dv.getUint32(pos,true)!==0x02014b50) break;
    var method=dv.getUint16(pos+10,true), compSize=dv.getUint32(pos+20,true);
    var nameLen=dv.getUint16(pos+28,true), extraLen=dv.getUint16(pos+30,true),
        commentLen=dv.getUint16(pos+32,true), localOff=dv.getUint32(pos+42,true);
    var name=new TextDecoder().decode(bytes.slice(pos+46,pos+46+nameLen));
    (function(name,method,compSize,localOff){
      var lNameLen=dv.getUint16(localOff+26,true), lExtraLen=dv.getUint16(localOff+28,true);
      var dataStart=localOff+30+lNameLen+lExtraLen;
      var comp=bytes.slice(dataStart,dataStart+compSize);
      var job=(method===0?Promise.resolve(comp):inflateRaw(comp))
        .then(function(data){ entries[name]=data; });
      jobs.push(job);
    })(name,method,compSize,localOff);
    pos+=46+nameLen+extraLen+commentLen;
  }
  return Promise.all(jobs).then(function(){return entries;});
}
function xmlText(xml){ return new TextDecoder('utf-8').decode(xml); }
function decodeXmlEntities(s){
  return String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"')
    .replace(/&apos;/g,"'").replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));})
    .replace(/&amp;/g,'&');
}
function base64Of(bytes){
  var bin=''; for(var i=0;i<bytes.length;i+=8192)
    bin+=String.fromCharCode.apply(null,bytes.slice(i,i+8192));
  return btoa(bin);
}

/* ---------------- DOCX ---------------- */
function parseDocx(arrayBuffer){
  return readZip(arrayBuffer).then(function(entries){
    var docXml=entries['word/document.xml'];
    if(!docXml) throw new Error('This .docx file has no document body. Save it again from Word as .docx.');
    var rels={};
    if(entries['word/_rels/document.xml.rels']){
      var relXml=xmlText(entries['word/_rels/document.xml.rels']);
      var rm; var re=/<Relationship[^>]*Id=["']([^"']+)["'][^>]*Target=["']([^"']+)["']/g;
      while((rm=re.exec(relXml))) rels[rm[1]]=rm[2];
      re=/<Relationship[^>]*Target=["']([^"']+)["'][^>]*Id=["']([^"']+)["']/g;
      while((rm=re.exec(relXml))) rels[rm[2]]=rm[1];
    }
    var xml=xmlText(docXml);
    var lines=[],exhibits={},imgN=0,tblN=0;
    function paraText(p){
      var parts=[],tm,re2=/<w:t[^>]*>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g;
      while((tm=re2.exec(p))) parts.push(tm[1]!=null?decodeXmlEntities(tm[1]):' ');
      return parts.join('').replace(/\s+/g,' ').trim();
    }
    function handlePara(p){
      var bm,re3=/r:embed=["']([^"']+)["']/g,found=false;
      while((bm=re3.exec(p))){
        var target=rels[bm[1]]||'';
        var path=target.replace(/^\/?word\//,'').replace(/^\.\.\//,'');
        var data=entries['word/'+path]||entries[path]||entries[target];
        if(data&&data.length>200){
          var marker=IMG_MARK+(imgN++);
          exhibits[marker]={title:'Diagram',text:'',image_b64:base64Of(data)};
          lines.push(marker); found=true;
        }
      }
      var t=paraText(p);
      if(t) lines.push(t);
      return found;
    }
    var tokenRe=/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>|<w:p(?:\s[^>]*)?\/>/g;
    var tok;
    while((tok=tokenRe.exec(xml))){
      var chunk=tok[0];
      if(chunk.indexOf('<w:tbl>')===0){
        var rows=[],rowRe=/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g,rm2;
        while((rm2=rowRe.exec(chunk))){
          var cells=[],cellRe=/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g,cm;
          while((cm=cellRe.exec(rm2[0]))){
            var ps=[],pm,pre=/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
            while((pm=pre.exec(cm[0]))) ps.push(paraText(pm[0]));
            cells.push(ps.filter(Boolean).join(' '));
          }
          if(cells.some(function(c){return c;})) rows.push(cells);
        }
        if(rows.length===1&&rows[0].length===1){ lines.push(rows[0][0]); }
        else if(rows.length){
          var marker=TBL_MARK+(tblN++);
          exhibits[marker]={title:'Table',
            text:rows.map(function(r){return r.join('\t');}).join('\n'),image_b64:''};
          lines.push(marker);
        }
      } else handlePara(chunk);
    }
    var result=parseQuestionsText(lines.join('\n'),exhibits);
    if(!result.questions.length)
      result.errors.push('No questions were recognised in this Word document. Number each question, put options A–D, and add "Answer: B" (see the sample files).');
    return result;
  });
}

/* ---------------- XLSX ---------------- */
function parseXlsx(arrayBuffer){
  return readZip(arrayBuffer).then(function(entries){
    var shared=[];
    if(entries['xl/sharedStrings.xml']){
      var sx=xmlText(entries['xl/sharedStrings.xml']);
      var siRe=/<si>([\s\S]*?)<\/si>/g,m;
      while((m=siRe.exec(sx))){
        var parts=[],tm,re2=/<t[^>]*>([^<]*)<\/t>/g;
        while((tm=re2.exec(m[1]))) parts.push(decodeXmlEntities(tm[1]));
        shared.push(parts.join(''));
      }
    }
    var sheetNames=Object.keys(entries).filter(function(n){return /^xl\/worksheets\/sheet\d+\.xml$/.test(n);}).sort();
    if(!sheetNames.length) throw new Error('This .xlsx file has no worksheets.');
    var allRows=[];
    sheetNames.forEach(function(name){
      var xml=xmlText(entries[name]);
      var rowRe=/<row[^>]*>([\s\S]*?)<\/row>/g,rm;
      while((rm=rowRe.exec(xml))){
        var cells={},maxCol=-1;
        var cellRe=/<c\s+([^>]*)>([\s\S]*?)<\/c>|<c\s+([^>]*)\/>/g,cm;
        while((cm=cellRe.exec(rm[1]))){
          var attrs=cm[1]||cm[3]||'',inner=cm[2]||'';
          var ref=(attrs.match(/r=["']([A-Z]+)\d+["']/)||[])[1]||'A';
          var col=0; ref.split('').forEach(function(ch){col=col*26+(ch.charCodeAt(0)-64);});
          col-=1;
          var type=(attrs.match(/t=["']([^"']+)["']/)||[])[1]||'';
          var val='';
          if(type==='inlineStr'){
            var parts=[],tm,re2=/<t[^>]*>([^<]*)<\/t>/g;
            while((tm=re2.exec(inner))) parts.push(decodeXmlEntities(tm[1]));
            val=parts.join('');
          } else {
            var vm=inner.match(/<v>([^<]*)<\/v>/);
            val=vm?decodeXmlEntities(vm[1]):'';
            if(type==='s'&&val!=='') val=shared[Number(val)]||'';
          }
          cells[col]=val; if(col>maxCol)maxCol=col;
        }
        var row=[]; for(var i=0;i<=maxCol;i++) row.push(cells[i]||'');
        if(row.some(function(c){return String(c).trim();})) allRows.push(row);
      }
    });
    return rowsToQuestions(allRows);
  });
}

/* ---------------- PDF (text-based, best effort) ---------------- */
function pdfString(s){
  return s.replace(/\\n/g,'\n').replace(/\\r/g,'').replace(/\\t/g,' ')
    .replace(/\\\((?=\()/g,'(').replace(/\\\)/g,')').replace(/\\\\/g,'\\')
    .replace(/\\(\d{1,3})/g,function(_,o){return String.fromCharCode(parseInt(o,8));});
}
function extractPdfText(arrayBuffer){
  var bytes=new Uint8Array(arrayBuffer);
  var latin=''; for(var i=0;i<bytes.length;i+=8192)
    latin+=String.fromCharCode.apply(null,bytes.slice(i,i+8192));
  var streams=[],re=/(?:^|[^a-z])stream\r?\n/g,m;
  while((m=re.exec(latin))){
    var start=m.index+m[0].length;
    var end=latin.indexOf('endstream',start);
    if(end<0) break;
    var header=latin.slice(Math.max(0,m.index-400),m.index);
    var raw=bytes.slice(start,end);
    while(raw.length&&(raw[raw.length-1]===10||raw[raw.length-1]===13)) raw=raw.slice(0,raw.length-1);
    streams.push({data:raw,flate:/FlateDecode/.test(header)});
    re.lastIndex=end+9;
  }
  var jobs=streams.map(function(st){
    var p=st.flate?inflateZlib(st.data).catch(function(){return inflateRaw(st.data);})
                   :Promise.resolve(st.data);
    return p.catch(function(){return new Uint8Array(0);});
  });
  return Promise.all(jobs).then(function(decoded){
    var out=[];
    decoded.forEach(function(data){
      var s=''; for(var i=0;i<data.length;i+=8192)
        s+=String.fromCharCode.apply(null,data.slice(i,i+8192));
      if(s.indexOf('Tj')<0&&s.indexOf('TJ')<0) return;
      var tokenRe=/\((?:\\.|[^\\()])*\)\s*Tj|\[(?:[^\]])*\]\s*TJ|T\*|Td|TD|ET/g,tm;
      while((tm=tokenRe.exec(s))){
        var t=tm[0];
        if(t==='T*'||t==='Td'||t==='TD'||t==='ET'){ out.push('\n'); continue; }
        var strs=t.match(/\((?:\\.|[^\\()])*\)/g)||[];
        out.push(strs.map(function(x){return pdfString(x.slice(1,-1));}).join(''));
        out.push('\n');
      }
    });
    return out.join('').replace(/\n{3,}/g,'\n\n').trim();
  });
}
function parsePdf(arrayBuffer){
  return extractPdfText(arrayBuffer).then(function(text){
    if(!text||text.replace(/\s/g,'').length<20)
      throw new Error('No readable text was found in this PDF. It may be a scanned/image PDF — convert it to Word or text (OCR) first, then import.');
    var result=parseQuestionsText(text);
    if(!result.questions.length)
      result.errors.push('Text was read from the PDF but no questions were recognised. Check the numbering, options A–D and "Answer: B" lines.');
    return result;
  });
}

/* ---------------- .kgexam (desktop compatible) ---------------- */
function canonicalJson(v){
  if(v===null||typeof v!=='object') return JSON.stringify(v);
  if(Array.isArray(v)) return '['+v.map(canonicalJson).join(',')+']';
  return '{'+Object.keys(v).sort().map(function(k){
    return JSON.stringify(k)+':'+canonicalJson(v[k]);}).join(',')+'}';
}
function exportKgexam(exams,title){
  var now=new Date().toISOString();
  var payload={id:newId('file'),title:title||'Kaygold Exam File',exams:exams,
    created_at:now,updated_at:now};
  var pkg={format:'kaygold-exam-file',file_version:2,app:'Kaygold Exam Suite',
    app_version:VERSION,saved_at:now,title:payload.title,
    exam_count:exams.length,
    question_count:exams.reduce(function(n,e){return n+e.questions.length;},0),
    password_protected:false,exam_file:payload,
    checksum:sha256Hex(canonicalJson(payload))};
  return JSON.stringify(pkg,null,2);
}
function normaliseExam(exam){
  var e=Object.assign(newExam(exam.title||'Imported Exam'),exam);
  e.questions=(exam.questions||[]).map(function(q){
    return Object.assign(newQuestion(q.type||'single'),q);
  });
  if(!Array.isArray(e.sections)) e.sections=[];
  return e;
}
function parseKgexam(text){
  var pkg;
  try{ pkg=JSON.parse(text); }catch(e){ throw new Error('This is not a Kaygold Exam Suite file (.kgexam).'); }
  if(pkg&&pkg.format==='kaygold-exam-package'&&pkg.exam)
    return {exams:[normaliseExam(pkg.exam)],errors:[]};
  if(!pkg||pkg.format!=='kaygold-exam-file')
    throw new Error('This is not a Kaygold Exam Suite file (.kgexam).');
  if(pkg.password_protected)
    throw new Error('This exam file is password-protected. On the computer, open it in Exam Designer and save a copy without a file password, then import that copy on the phone.');
  var payload=pkg.exam_file;
  if(!payload||!Array.isArray(payload.exams))
    throw new Error('The exam file does not contain any exams.');
  if(pkg.checksum&&pkg.checksum!==sha256Hex(canonicalJson(payload)))
    throw new Error('Checksum mismatch: the file is damaged or was changed.');
  return {exams:payload.exams.map(normaliseExam),errors:[]};
}

/* ---------------- Import dispatcher ---------------- */
function importFile(name,arrayBuffer){
  var ext=(String(name).match(/\.([a-z0-9]+)$/i)||[])[1]||'';
  ext=ext.toLowerCase();
  var text=function(){ return new TextDecoder('utf-8').decode(new Uint8Array(arrayBuffer)); };
  if(ext==='txt') return Promise.resolve(parseQuestionsText(text()));
  if(ext==='rtf') return Promise.resolve(parseQuestionsText(stripRtf(text())));
  if(ext==='csv') return Promise.resolve(parseCsv(text()));
  if(ext==='docx') return parseDocx(arrayBuffer);
  if(ext==='xlsx'||ext==='xlsm') return parseXlsx(arrayBuffer);
  if(ext==='pdf') return parsePdf(arrayBuffer);
  if(ext==='kgexam') return Promise.resolve(parseKgexam(text()));
  if(ext==='doc') return Promise.reject(new Error('Old .doc files cannot be read on the phone. In Word, use Save As → .docx, then import.'));
  if(ext==='xls') return Promise.reject(new Error('Old .xls files cannot be read on the phone. Save As .xlsx or CSV, then import.'));
  return Promise.reject(new Error('Unsupported file type ".'+ext+'". Use TXT, Word (.docx), PDF, Excel (.xlsx), CSV or .kgexam.'));
}

var api={VERSION:VERSION,TRIAL_DAYS:TRIAL_DAYS,sha256Hex:sha256Hex,
  hmacSha256Hex:hmacSha256Hex,normaliseName:normaliseName,
  deviceCodeFromSeed:deviceCodeFromSeed,verifyKey:verifyKey,licenceStatus:licenceStatus,
  newId:newId,newQuestion:newQuestion,newExam:newExam,sampleExam:sampleExam,
  defaultSettings:defaultSettings,applyExamDayLockdown:applyExamDayLockdown,
  modeAllowed:modeAllowed,resultVisible:resultVisible,
  isAnswered:isAnswered,isCorrect:isCorrect,scoreExam:scoreExam,
  prepareQuestions:prepareQuestions,parseQuestionsText:parseQuestionsText,
  parseCsv:parseCsv,parseCsvRows:parseCsvRows,rowsToQuestions:rowsToQuestions,
  stripRtf:stripRtf,readZip:readZip,parseDocx:parseDocx,parseXlsx:parseXlsx,
  parsePdf:parsePdf,extractPdfText:extractPdfText,parseKgexam:parseKgexam,
  exportKgexam:exportKgexam,canonicalJson:canonicalJson,importFile:importFile,
  lettersToIndexes:lettersToIndexes};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
global.KGExam=api;
})(typeof window!=='undefined'?window:globalThis);
