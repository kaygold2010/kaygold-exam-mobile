/* Kaygold Exam Suite Mobile core tests. Run: npm test
   Self-contained fixtures (so GitHub Actions can run them), plus the real
   sample packs when they exist beside this folder on the owner's machine. */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const KG = require('../www/js/core.js');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  ok - ' + name); }
  else { failed++; console.log('  FAIL - ' + name + (extra ? ' :: ' + extra : '')); }
}
function ab(buf) { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); }

/* Minimal stored-method ZIP writer for docx/xlsx fixtures. */
function makeZip(files) {
  const chunks = [], central = [];
  let offset = 0;
  const crcTable = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = crcTable[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const nameBuf = Buffer.from(name, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    chunks.push(local, nameBuf, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6);
    cen.writeUInt32LE(crc32(data), 16);
    cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralSize, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, eocd]);
}
const PNG_1PX = Buffer.concat([
  Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex'),
  Buffer.alloc(400, 7)]); /* >200 bytes so it is not treated as a spacer */

(async function main() {
  console.log('Licensing (desktop keygen compatibility)');
  check('permanent key from desktop algorithm verifies',
    KG.verifyKey('KE-32E11-86FD7-2D20B-E98D0-P', 'KAYGOLD', 'KE-1234-5678-9ABC').ok);
  check('1-year key from desktop algorithm verifies',
    KG.verifyKey('KE-A9F6A-2F369-2A6BE-70D02-20271231', 'Crystal Minds College',
      'KE-AAAA-BBBB-CCCC', '2026-12-25').ok);
  check('wrong phone refused',
    !KG.verifyKey('KE-32E11-86FD7-2D20B-E98D0-P', 'KAYGOLD', 'KE-9999-9999-9999').ok);
  check('wrong organisation refused',
    !KG.verifyKey('KE-32E11-86FD7-2D20B-E98D0-P', 'OTHER SCHOOL', 'KE-1234-5678-9ABC').ok);
  check('expired 1-year key refused',
    !KG.verifyKey('KE-A9F6A-2F369-2A6BE-70D02-20271231', 'Crystal Minds College',
      'KE-AAAA-BBBB-CCCC', '2028-01-05').ok);
  check('device code format', /^KE-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/
    .test(KG.deviceCodeFromSeed('some-phone-seed')));
  check('trial day 1 has 10 days left',
    KG.licenceStatus({ deviceSeed: 'x', trialStart: '2026-12-25' }, '2026-12-25').daysLeft === 10);
  check('trial locks after 10 days',
    KG.licenceStatus({ deviceSeed: 'x', trialStart: '2026-12-01' }, '2026-12-25').state === 'locked');
  check('clock backwards does not extend trial',
    KG.licenceStatus({ deviceSeed: 'x', trialStart: '2026-12-25' }, '2026-12-20').daysLeft === 10);

  console.log('Scoring');
  const exam = KG.sampleExam();
  const answers = {};
  exam.questions.forEach(q => {
    answers[q.id] = q.type === 'fill_blank'
      ? { selected: [], text: ' abuja ' } : { selected: q.correct.slice(), text: '' };
  });
  const perfect = KG.scoreExam(exam, answers, { mode: 'exam', leaveWarnings: 2 });
  check('all correct = 100% PASS', perfect.percent === 100 && perfect.passed);
  check('leave warnings recorded on result', perfect.leave_warnings === 2);
  const blank = KG.scoreExam(exam, {}, {});
  check('blank = 0% FAIL, all unanswered',
    blank.percent === 0 && !blank.passed && blank.unanswered_count === exam.questions.length);
  const prepared = KG.prepareQuestions(exam, { count: 3 });
  check('custom count limits questions', prepared.length === 3);
  check('shuffle keeps correct answers correct', prepared.every(q =>
    q.type === 'fill_blank' || q.correct.every(i => i >= 0 && i < q.options.length)));

  console.log('Lockdown');
  const locked = KG.applyExamDayLockdown(KG.defaultSettings());
  check('lockdown disables practice', !KG.modeAllowed(locked, 'practice'));
  check('lockdown disables custom', !KG.modeAllowed(locked, 'custom'));
  check('lockdown hides exam result', !KG.resultVisible(locked, 'exam'));
  check('practice result still visible', KG.resultVisible(locked, 'practice'));
  check('lockdown locks timer + show answer + records leaving',
    locked.lockTimer && locked.disableShowAnswer && locked.recordLeaving && !locked.allowPause);

  console.log('TXT parsing (numbered, inline, unnumbered, answer key)');
  const txt = [
    'Section: Maths', '',
    '1. What is 2 + 2?', 'A. 3', 'B. 4', 'C. 5', 'D. 6', 'Answer: B', '',
    '2. Which are even? A. 2 B. 3 C. 4 D. 5 ANSWER: A, C', '',
    'The capital of Nigeria is ____.', 'Answer: Abuja', '',
    'Which gas do plants absorb? A. Oxygen B. Carbon dioxide C. Nitrogen D. Helium ANSWER: B'
  ].join('\n');
  const rt = KG.parseQuestionsText(txt);
  check('txt imports 4 questions', rt.questions.length === 4, JSON.stringify(rt.errors));
  check('txt correct answers set', rt.questions[0].correct[0] === 1 &&
    rt.questions[1].correct.join() === '0,2' && rt.questions[3].correct[0] === 1);
  check('txt fill-blank recognised', rt.questions[2].type === 'fill_blank' &&
    rt.questions[2].accepted_answers[0] === 'Abuja');
  const keyTxt = '1. One?\nA. x\nB. y\n\n2. Two?\nA. x\nB. y\n\nAnswer Key\n1. B\n2. A';
  const rk = KG.parseQuestionsText(keyTxt);
  check('answer key at end applied', rk.questions.length === 2 &&
    rk.questions[0].correct[0] === 1 && rk.questions[1].correct[0] === 0);

  console.log('CSV parsing');
  const csv = 'Question,Type,Option A,Option B,Option C,Option D,Correct,Explanation\n' +
    '"What is 2 + 2, really?",single,3,4,5,6,B,Simple\n' +
    'The earth is flat.,true_false,True,False,,,B,It is not\n';
  const rc = KG.parseCsv(csv);
  check('csv imports 2 with quoted comma', rc.questions.length === 2 &&
    rc.questions[0].text.includes('2 + 2, really') && rc.questions[1].type === 'true_false');

  console.log('DOCX parsing (diagram + table)');
  const docx = makeZip({
    'word/document.xml': '<?xml version="1.0"?><w:document xmlns:w="x" xmlns:r="y"><w:body>' +
      '<w:p><w:r><w:t>Biology Test</w:t></w:r></w:p>' +
      '<w:p><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p>' +
      '<w:p><w:r><w:t>1. Which part makes food?</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>A. Root</w:t></w:r></w:p><w:p><w:r><w:t>B. Leaf</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>C. Stem</w:t></w:r></w:p><w:p><w:r><w:t>D. Flower</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>Answer: B</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>2. Use the table. Who scored highest?</w:t></w:r></w:p>' +
      '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Name</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Score</w:t></w:r></w:p></w:tc></w:tr>' +
      '<w:tr><w:tc><w:p><w:r><w:t>Ada</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>90</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
      '<w:p><w:r><w:t>A. Ada</w:t></w:r></w:p><w:p><w:r><w:t>B. Bola</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>Answer: A</w:t></w:r></w:p>' +
      '</w:body></w:document>',
    'word/_rels/document.xml.rels': '<?xml version="1.0"?><Relationships>' +
      '<Relationship Id="rId1" Target="media/image1.png"/></Relationships>',
    'word/media/image1.png': PNG_1PX
  });
  const rd = await KG.parseDocx(ab(docx));
  check('docx imports 2 questions (heading skipped)', rd.questions.length === 2,
    JSON.stringify(rd.questions.map(q => q.text)));
  check('docx diagram attached to question 1',
    rd.questions[0] && rd.questions[0].exhibits.some(e => e.image_b64));
  check('docx table attached to question 2',
    rd.questions[1] && rd.questions[1].exhibits.some(e => e.title === 'Table' && /Ada\t90/.test(e.text)));

  console.log('XLSX parsing');
  const xlsx = makeZip({
    'xl/sharedStrings.xml': '<?xml version="1.0"?><sst>' +
      ['Question', 'Type', 'Option A', 'Option B', 'Correct', 'What is 3+3?', 'single', '5', '6', 'B']
        .map(s => '<si><t>' + s + '</t></si>').join('') + '</sst>',
    'xl/worksheets/sheet1.xml': '<?xml version="1.0"?><worksheet><sheetData>' +
      '<row r="1">' + [0, 1, 2, 3, 4].map((v, i) =>
        '<c r="' + 'ABCDE'[i] + '1" t="s"><v>' + v + '</v></c>').join('') + '</row>' +
      '<row r="2">' + [5, 6, 7, 8, 9].map((v, i) =>
        '<c r="' + 'ABCDE'[i] + '2" t="s"><v>' + v + '</v></c>').join('') + '</row>' +
      '</sheetData></worksheet>'
  });
  const rx = await KG.parseXlsx(ab(xlsx));
  check('xlsx imports 1 question with answer', rx.questions.length === 1 &&
    rx.questions[0].correct[0] === 1);

  console.log('PDF parsing');
  const content = 'BT /F1 12 Tf 50 800 Td 16 TL\n' +
    '(1. Which word is a noun?) Tj T*\n(A. Quickly) Tj T*\n(B. Happiness) Tj T*\n' +
    '(C. Run) Tj T*\n(D. Beautiful) Tj T*\n(Answer: B) Tj T*\nET';
  const stream = zlib.deflateSync(Buffer.from(content));
  const pdf = Buffer.concat([
    Buffer.from('%PDF-1.4\n2 0 obj\n<< /Length ' + stream.length +
      ' /Filter /FlateDecode >>\nstream\n'), stream,
    Buffer.from('\nendstream\nendobj\n%%EOF')]);
  const rp = await KG.parsePdf(ab(pdf));
  check('pdf imports 1 question with answer', rp.questions.length === 1 &&
    rp.questions[0].correct[0] === 1, JSON.stringify(rp.errors));
  let scannedError = '';
  try { await KG.parsePdf(ab(Buffer.from('%PDF-1.4\n%%EOF'))); }
  catch (e) { scannedError = e.message; }
  check('scanned/empty PDF gives clear error', /scanned|OCR/i.test(scannedError));

  console.log('.kgexam round-trip + password refusal');
  const exported = KG.exportKgexam([KG.sampleExam()], 'Round Trip');
  const back = KG.parseKgexam(exported);
  check('export then import keeps questions', back.exams.length === 1 &&
    back.exams[0].questions.length === exam.questions.length);
  let pwError = '';
  try {
    KG.parseKgexam(JSON.stringify({ format: 'kaygold-exam-file', password_protected: true }));
  } catch (e) { pwError = e.message; }
  check('password-protected .kgexam refused with guidance', /password/i.test(pwError));
  let tamperError = '';
  try { KG.parseKgexam(exported.replace('Abuja', 'Lagos')); }
  catch (e) { tamperError = e.message; }
  check('tampered .kgexam checksum refused', /[Cc]hecksum/.test(tamperError));

  console.log('Real sample packs (owner machine only)');
  const sampleDir = path.join(__dirname, '..', '..', 'kaygold-exam-sample-questions');
  const imgDir = path.join(__dirname, '..', '..', 'kaygold-exam-images-tables-test');
  const expectations = [
    [sampleDir, '01-TXT-Sample-Mathematics.txt', 10, 0, 0],
    [sampleDir, '02-Word-Sample-Biology.docx', 10, 0, 0],
    [sampleDir, '03-PDF-Sample-English.pdf', 10, 0, 0],
    [sampleDir, '04-Excel-Sample-Computer-Studies.xlsx', 10, 0, 0],
    [sampleDir, '05-CSV-Sample-General-Knowledge.csv', 10, 0, 0],
    [sampleDir, '06-RTF-Sample-Basic-Science.rtf', 10, 0, 0],
    [sampleDir, '07-Word-Sample-Images-and-Tables.docx', 10, 3, 2],
    [imgDir, 'Test-1-Questions-with-Images.docx', 10, 10, 0],
    [imgDir, 'Test-2-Questions-with-Tables.docx', 10, 0, 10],
    [imgDir, 'Test-3-Mixed-Images-and-Tables.docx', 10, 4, 4]
  ];
  for (const [dir, file, qCount, imgCount, tblCount] of expectations) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) { console.log('  skip - ' + file + ' (not present)'); continue; }
    const r = await KG.importFile(file, ab(fs.readFileSync(full)));
    const imgs = r.questions.reduce((n, q) => n + q.exhibits.filter(e => e.image_b64).length, 0);
    const tbls = r.questions.reduce((n, q) => n + q.exhibits.filter(e => e.title === 'Table').length, 0);
    const answered = r.questions.filter(q => q.correct.length || q.accepted_answers.length).length;
    check(file + ': ' + qCount + 'q/' + imgCount + 'img/' + tblCount + 'tbl, all answered',
      r.questions.length === qCount && imgs === imgCount && tbls === tblCount &&
      answered === qCount && r.errors.length === 0,
      r.questions.length + 'q ' + imgs + 'img ' + tbls + 'tbl ' + answered + 'ans ' + r.errors[0]);
  }
  const desktopSample = path.join(__dirname, '..', '..', 'exam-app-v2', 'samples',
    'sample-certification-file.kgexam');
  if (fs.existsSync(desktopSample)) {
    const r = KG.parseKgexam(fs.readFileSync(desktopSample, 'utf8'));
    check('desktop sample .kgexam loads on mobile',
      r.exams.length === 2 && r.exams.reduce((n, e) => n + e.questions.length, 0) === 12);
  } else console.log('  skip - desktop sample (not present)');

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
