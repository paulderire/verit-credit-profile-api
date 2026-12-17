const pptxgen = require('pptxgenjs');

const pptx = new pptxgen();
pptx.layout = 'LAYOUT_WIDE';
pptx.author = 'Verit API Development Project';
pptx.subject = 'ITLAD701 practical assessment presentation';
pptx.title = 'Verit — Explainable Credit Profile API';
pptx.company = 'Rwanda Polytechnic — Kigali College';
pptx.lang = 'en-RW';
pptx.theme = {
  headFontFace: 'Cambria', bodyFontFace: 'Calibri', lang: 'en-US',
};
pptx.defineSlideMaster({
  title: 'BASE', background: { color: 'F5F7F3' },
  objects: [
    { line: { x: 0.55, y: 7.08, w: 12.2, h: 0, line: { color: 'DDE5DC', width: 1 } } },
    { text: { text: 'VERIT  ·  ITLAD701', options: { x: 0.58, y: 7.12, w: 4, h: 0.2, fontFace: 'Calibri', fontSize: 9, color: '68776D', margin: 0 } } },
  ],
  slideNumber: { x: 12.25, y: 7.10, color: '68776D', fontFace: 'Calibri', fontSize: 9 },
  masterObjects: true,
});

const C = { ink: '17251D', green: '28553B', moss: '85A66C', lime: 'D9E8B8', paper: 'F5F7F3', white: 'FFFFFF', muted: '68776D', line: 'DDE5DC', pale: 'EAF1E6', gold: 'E8C979', red: 'A54D43' };
function txt(slide, text, x, y, w, h, options = {}) {
  slide.addText(text, { x, y, w, h, margin: 0, fontFace: 'Calibri', fontSize: 17, color: C.ink, breakLine: false, valign: 'mid', fit: 'shrink', ...options });
}
function title(slide, eyebrow, heading, sub) {
  txt(slide, eyebrow.toUpperCase(), 0.65, 0.42, 8.5, 0.24, { fontFace: 'Calibri', fontSize: 10, bold: true, charSpacing: 1.6, color: C.green });
  txt(slide, heading, 0.65, 0.83, 11.8, 0.62, { fontFace: 'Cambria', fontSize: 31, bold: true });
  if (sub) txt(slide, sub, 0.67, 1.52, 11.7, 0.42, { fontSize: 14, color: C.muted });
}
function card(slide, x, y, w, h, fill = C.white) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, line: { color: C.line, width: 1 }, fill: { color: fill } });
}
function bulletRows(slide, rows, x, y, w, fontSize = 17, gap = 0.67) {
  rows.forEach((row, i) => {
    const yy = y + i * gap;
    slide.addShape(pptx.ShapeType.ellipse, { x, y: yy + 0.11, w: 0.15, h: 0.15, line: { color: C.moss, transparency: 100 }, fill: { color: C.moss } });
    txt(slide, row, x + 0.31, yy, w - 0.31, gap - 0.05, { fontSize, valign: 'top', breakLine: false });
  });
}

// 1. Cover
{
  const s = pptx.addSlide('BASE'); s.background = { color: '173B29' };
  s.addShape(pptx.ShapeType.ellipse, { x: 8.9, y: -1.35, w: 5.2, h: 5.2, line: { color: '3F6A4D', transparency: 100 }, fill: { color: '3F6A4D', transparency: 20 } });
  s.addShape(pptx.ShapeType.ellipse, { x: 10.05, y: 3.75, w: 4.2, h: 4.2, line: { color: '85A66C', transparency: 100 }, fill: { color: '85A66C', transparency: 18 } });
  txt(s, 'API DEVELOPMENT  ·  ITLAD701', 0.8, 0.85, 6.5, 0.3, { fontSize: 12, bold: true, charSpacing: 2.2, color: 'D9E8B8' });
  txt(s, 'Verit', 0.78, 1.5, 7, 1.15, { fontFace: 'Cambria', fontSize: 56, bold: true, color: C.white });
  txt(s, 'Explainable Credit\nProfile API', 0.8, 2.75, 7.5, 1.35, { fontFace: 'Cambria', fontSize: 32, bold: true, color: 'F2F6ED', breakLine: false, valign: 'top' });
  txt(s, 'A consent-aware view of recorded cash flow', 0.82, 4.4, 7.7, 0.45, { fontSize: 19, color: 'D9E8B8' });
  txt(s, 'Rwanda Polytechnic — Kigali College', 0.82, 6.42, 7, 0.28, { fontSize: 13, color: 'DCE6DA' });
  txt(s, 'Practical Project Presentation', 0.82, 6.74, 7, 0.25, { fontSize: 11, color: 'B9CBBB' });
  s.addNotes('Opening: “Good morning. My project is Verit, a REST API for organizing a borrower’s recorded income, bills, and expenses into an explainable six-month profile. It describes activity; it does not calculate a credit score or approve loans.”');
}

// 2. Problem / users
{
  const s = pptx.addSlide('BASE'); title(s, '01 · Problem', 'Financial history is often scattered', 'A community lender needs a clearer, consent-based summary of recorded activity.');
  card(s, 0.68, 2.28, 5.75, 3.72, C.white); card(s, 6.75, 2.28, 5.88, 3.72, C.pale);
  txt(s, 'TODAY', 1.02, 2.65, 2, 0.25, { fontSize: 11, bold: true, charSpacing: 1.4, color: C.muted });
  bulletRows(s, ['Income and bills recorded in different places', 'Hard to see patterns across several months', 'Sharing information can happen without clear control'], 1.02, 3.15, 4.95, 16, 0.77);
  txt(s, 'VERIT', 7.1, 2.65, 2, 0.25, { fontSize: 11, bold: true, charSpacing: 1.4, color: C.green });
  bulletRows(s, ['One structured borrower activity record', 'Plain-language six-month factors', 'Borrower chooses whether lenders can view it'], 7.1, 3.15, 5.0, 16, 0.77);
  txt(s, 'Users: borrowers · community lenders · demo operator', 0.8, 6.35, 11.5, 0.35, { fontSize: 15, bold: true, color: C.green, align: 'center' });
  s.addNotes('Explain the gap in simple terms: informal financial histories can be fragmented. Borrowers need control over sharing. The intended users are borrowers, lenders, and an operator who configures the API.');
}

// 3. Goals / workflow
{
  const s = pptx.addSlide('BASE'); title(s, '02 · Requirements', 'From records to an understandable profile', 'The API handles the full path: save activity, calculate factors, enforce consent.');
  const steps = [
    ['01', 'Create borrower', 'Identity and consent state'], ['02', 'Record activity', 'Income · bills · expenses'], ['03', 'Explain patterns', 'Six-month descriptive factors'], ['04', 'Share by choice', 'Lender access checks consent'],
  ];
  steps.forEach((it, i) => {
    const x = 0.72 + i * 3.15; card(s, x, 2.55, 2.72, 2.58, i === 3 ? C.pale : C.white);
    s.addShape(pptx.ShapeType.ellipse, { x: x + 0.22, y: 2.82, w: 0.52, h: 0.52, line: { color: C.green, transparency: 100 }, fill: { color: C.green } });
    txt(s, it[0], x + 0.22, 2.91, 0.52, 0.23, { fontSize: 12, bold: true, color: C.white, align: 'center' });
    txt(s, it[1], x + 0.22, 3.65, 2.3, 0.58, { fontFace: 'Cambria', fontSize: 20, bold: true, valign: 'top' });
    txt(s, it[2], x + 0.22, 4.38, 2.3, 0.48, { fontSize: 13, color: C.muted, valign: 'top' });
    if (i < 3) txt(s, '→', x + 2.8, 3.48, 0.32, 0.4, { fontSize: 22, color: C.moss, bold: true, align: 'center' });
  });
  txt(s, 'Profile window: current month plus the five preceding months', 1.0, 5.75, 11.3, 0.4, { fontSize: 16, bold: true, color: C.green, align: 'center' });
  s.addNotes('Walk through the requirements: create a borrower, add transactions, view the profile, and share it only when consent is active. The profile covers six months and remains descriptive.');
}

// 4. Architecture
{
  const s = pptx.addSlide('BASE'); title(s, '03 · Architecture', 'A small, layered REST API', 'Each part has a clear responsibility and can be demonstrated locally.');
  const items = [
    { x: 0.82, label: 'BROWSER WORKSPACE', detail: 'Forms · profile · consent', fill: C.pale },
    { x: 4.95, label: 'EXPRESS API', detail: 'Routes · validation · errors', fill: C.white },
    { x: 9.08, label: 'POSTGRESQL', detail: 'Constraints · relationships', fill: C.pale },
  ];
  items.forEach((it, i) => {
    card(s, it.x, 2.66, 3.36, 1.67, it.fill);
    txt(s, it.label, it.x + 0.22, 3.02, 2.92, 0.3, { fontSize: 12, bold: true, charSpacing: 1.1, color: C.green, align: 'center' });
    txt(s, it.detail, it.x + 0.2, 3.53, 2.96, 0.35, { fontSize: 14, color: C.muted, align: 'center' });
    if (i < 2) txt(s, '⇄', it.x + 3.55, 3.23, 0.48, 0.45, { fontSize: 25, color: C.moss, bold: true, align: 'center' });
  });
  const pills = [['Node.js',0.95],['Express',3.15],['PostgreSQL',5.35],['pg',7.95],['OpenAPI / Swagger',9.62]];
  pills.forEach(([label,x])=>{ s.addShape(pptx.ShapeType.roundRect,{x,y:5.24,w:1.85,h:0.62,rectRadius:0.12,line:{color:C.line},fill:{color:C.white}}); txt(s,label,x,5.43,1.85,0.22,{fontSize:13,bold:true,align:'center',color:C.ink}); });
  txt(s, 'Browser  →  HTTP/JSON  →  parameterized SQL', 1.0, 6.25, 11.3, 0.35, { fontSize: 15, color: C.muted, align: 'center' });
  s.addNotes('Explain the request path. The browser sends HTTP/JSON to Express. Express validates input and uses parameterized SQL through pg. PostgreSQL constraints provide a second line of data integrity. Swagger exposes the documented contract.');
}

// 5. ERD
{
  const s = pptx.addSlide('BASE'); title(s, '04 · Database', 'Three related tables; clear integrity rules', 'Sequential borrower IDs; transactions keep their own UUIDs and reference the borrower.');
  const boxes = [
    { x: 0.72, y: 2.35, w: 3.52, h: 3.35, name: 'APP_USERS', lines: ['PK  id · UUID','full_name · email (unique)','password_hash · password_salt','role · created_at'] },
    { x: 4.92, y: 2.35, w: 3.52, h: 3.35, name: 'BORROWERS', lines: ['PK  id · INTEGER (1, 2, 3...)','full_name · email','sharing_consent','consent_updated_at · created_at'] },
    { x: 9.08, y: 2.35, w: 3.52, h: 3.35, name: 'TRANSACTIONS', lines: ['PK  id · UUID','FK  borrower_id · INTEGER','type · amount · category','occurred_on · bill_paid_on_time'] },
  ];
  boxes.forEach((b,i)=>{
    card(s,b.x,b.y,b.w,b.h,i===1?C.pale:C.white);
    txt(s,b.name,b.x+0.22,b.y+0.25,b.w-0.44,0.32,{fontSize:13,bold:true,charSpacing:1.2,color:C.green});
    b.lines.forEach((line,j)=>txt(s,line,b.x+0.24,b.y+0.9+j*0.48,b.w-0.48,0.3,{fontSize:13,color:C.ink}));
  });
  txt(s, '1', 8.56, 3.52, 0.2, 0.3, { fontSize: 13, bold: true, color: C.green, align: 'center' });
  txt(s, 'many', 8.51, 4.0, 0.4, 0.28, { fontSize: 10, color: C.muted, align: 'center' });
  s.addShape(pptx.ShapeType.line,{x:8.43,y:3.75,w:0.61,h:0,line:{color:C.moss,width:2,beginArrowType:'none',endArrowType:'triangle'}});
  txt(s, 'CHECK constraints: allowed types · positive amount · valid bill flag', 1.0, 6.1, 11.4, 0.34, { fontSize: 15, bold: true, color: C.green, align: 'center' });
  s.addNotes('Point out the one-to-many relationship between borrowers and transactions. App users store the demonstration credentials and role; account ownership linking is not implemented. PostgreSQL validates types, amounts, and bill status.');
}

// 6. API / security
{
  const s = pptx.addSlide('BASE'); title(s, '05 · API & security', 'CRUD, validation, and consent checks', 'OpenAPI/Swagger documents the methods, paths, examples, and responses.');
  card(s,0.72,2.28,5.63,3.9,C.white); card(s,6.66,2.28,5.92,3.9,C.pale);
  txt(s,'TRANSACTION CRUD',1.03,2.6,4.5,0.3,{fontSize:12,bold:true,charSpacing:1.2,color:C.green});
  const routes=[['POST','Create · 201'],['GET','List · 200'],['PATCH','Update · 200'],['DELETE','Remove · 204']];
  routes.forEach((r,i)=>{ const yy=3.15+i*0.57; s.addShape(pptx.ShapeType.roundRect,{x:1.05,y:yy,w:1.04,h:0.39,rectRadius:0.08,line:{color:C.line},fill:{color:C.pale}}); txt(s,r[0],1.05,yy+0.08,1.04,0.19,{fontSize:11,bold:true,color:C.green,align:'center'}); txt(s,r[1],2.28,yy+0.03,3.4,0.29,{fontSize:15}); });
  txt(s,'PROTECTION',6.99,2.6,4.5,0.3,{fontSize:12,bold:true,charSpacing:1.2,color:C.green});
  bulletRows(s,['Signed bearer token required', 'Parameterized SQL; validated values', 'scrypt password hash + random salt', 'Lender profile requires borrower consent'],6.99,3.11,5.0,14,0.58);
  txt(s,'401 unauthorized  ·  400 invalid input  ·  404 missing record  ·  403 no consent',0.95,6.47,11.8,0.28,{fontSize:13,bold:true,color:C.muted,align:'center'});
  s.addNotes('Show Swagger and name the HTTP methods and status codes. Explain parameterized SQL, input validation, JWT signing, password hashing, and the consent check. Be clear: bearer tokens last one hour; per-user roles and account ownership still need enforcement.');
}

// 7. Profile factors
{
  const s = pptx.addSlide('BASE'); title(s, '06 · Explainable output', 'Three factors, with the calculation visible', 'The result describes what was recorded; it does not decide whether a loan is approved.');
  const factors=[
    {x:0.75,n:'01',h:'Income coverage',v:'4 / 6 months',d:'Months with at least one income entry',fill:C.white},
    {x:4.94,n:'02',h:'Bill regularity',v:'80% on time',d:'On-time bills ÷ recorded bills',fill:C.pale},
    {x:9.08,n:'03',h:'Net cash flow',v:'+RWF 720k',d:'Income − bills − expenses',fill:C.white},
  ];
  factors.forEach(f=>{ card(s,f.x,2.62,3.5,2.72,f.fill); txt(s,f.n,f.x+0.24,2.88,0.55,0.28,{fontSize:12,bold:true,color:C.moss}); txt(s,f.h,f.x+0.24,3.36,3.0,0.4,{fontFace:'Cambria',fontSize:20,bold:true}); txt(s,f.v,f.x+0.24,4.03,3.0,0.4,{fontSize:22,bold:true,color:C.green}); txt(s,f.d,f.x+0.24,4.64,3.0,0.38,{fontSize:12,color:C.muted}); });
  s.addShape(pptx.ShapeType.roundRect,{x:2.32,y:5.83,w:8.65,h:0.58,rectRadius:0.12,line:{color:'E8D89F'},fill:{color:'FFF8E6'}});
  txt(s,'Illustrative sample only  ·  not a credit score or lending recommendation',2.5,6.01,8.3,0.2,{fontSize:14,bold:true,color:'755F26',align:'center'});
  s.addNotes('Use the examples to show that each factor can be explained. Income coverage counts distinct months, bill regularity is the proportion marked on time, and net cash flow subtracts recorded outgoings from income. The example values are illustrative, not live results.');
}

// 8. Demo sequence
{
  const s = pptx.addSlide('BASE'); title(s, '07 · Demonstration', 'A short, reliable live walkthrough', 'Use fictitious data and have the server/database ready before presenting.');
  const steps=[['1','Create borrower'],['2','Add income + bill'],['3','Review profile'],['4','Grant consent'],['5','Open lender view'],['6','Edit / delete record']];
  steps.forEach((it,i)=>{const col=i%3,row=Math.floor(i/3),x=0.84+col*4.18,y=2.55+row*1.62;card(s,x,y,3.72,1.2,(i===3||i===4)?C.pale:C.white);s.addShape(pptx.ShapeType.ellipse,{x:x+0.18,y:y+0.3,w:0.48,h:0.48,line:{color:C.green,transparency:100},fill:{color:C.green}});txt(s,it[0],x+0.18,y+0.41,0.48,0.2,{fontSize:12,bold:true,color:C.white,align:'center'});txt(s,it[1],x+0.84,y+0.37,2.63,0.35,{fontSize:16,bold:true});});
  txt(s,'Backup: Swagger docs + explain the expected HTTP response if live DB access fails.',1.05,6.14,11.2,0.4,{fontSize:14,bold:true,color:C.green,align:'center'});
  s.addNotes('Demo sequence: enter the API key, create a fictional borrower, record income and a bill, show the updated profile, list transactions, edit and delete a sample record, grant consent, and show the lender profile route. If the database is not available, do not claim the live operations succeeded; show Swagger and explain expected responses.');
}

// 9. Testing / limitations
{
  const s = pptx.addSlide('BASE'); title(s, '08 · Verification', 'What works, what remains', 'The API is live; identify the remaining production controls.');
  card(s,0.75,2.35,5.66,3.68,C.pale); card(s,6.72,2.35,5.83,3.68,C.white);
  txt(s,'VERIFIED IN THIS PROJECT',1.06,2.68,4.9,0.28,{fontSize:12,bold:true,charSpacing:1.1,color:C.green});
  bulletRows(s,['12 automated tests pass', 'Login issues a one-hour signed bearer token', 'Postman accepts the token on protected routes'],1.06,3.2,4.9,14,0.73);
  txt(s,'NEXT FOR PRODUCTION READINESS',7.05,2.68,4.9,0.28,{fontSize:12,bold:true,charSpacing:1.1,color:C.green});
  bulletRows(s,['Enforce per-user role checks', 'Link accounts to borrower records', 'Add audit, retention, and rate-limit controls'],7.05,3.2,5.0,14,0.73);
  txt(s,'Live API and database are deployed on Railway.',0.9,6.39,11.8,0.35,{fontSize:13,bold:true,color:C.green,align:'center'});
  s.addNotes('The classroom API and PostgreSQL database are deployed on Railway. The local automated suite has twelve passing tests. Login issues a signed bearer token valid for one hour, and protected endpoints verify it. In Postman, register, log in, copy the token into the Authorization Bearer field, then create a borrower, record income and a bill, grant sharing consent, and retrieve the lender profile. Borrower IDs are sequential integers. The profile summarizes recorded cash flow and is not a score or loan decision. A full product still needs token refresh/revocation, per-user roles, and account-to-borrower ownership.');
}

// 10. Closing
{
  const s = pptx.addSlide('BASE'); s.background = { color: '173B29' };
  s.addShape(pptx.ShapeType.ellipse,{x:9.1,y:0.25,w:3.45,h:3.45,line:{color:'3F6A4D',transparency:100},fill:{color:'3F6A4D',transparency:15}});
  txt(s,'VERIT',0.8,0.9,3.2,0.3,{fontSize:12,bold:true,charSpacing:2,color:'D9E8B8'});
  txt(s,'Recorded activity.\nExplained clearly.',0.8,1.75,8.4,1.45,{fontFace:'Cambria',fontSize:37,bold:true,color:C.white,valign:'top'});
  txt(s,'Consent-aware · documented · descriptive by design',0.83,3.58,8.8,0.4,{fontSize:18,color:'D9E8B8'});
  txt(s,'Thank you',0.83,5.68,4.4,0.55,{fontFace:'Cambria',fontSize:28,bold:true,color:C.white});
  txt(s,'Questions?',0.83,6.29,4.4,0.35,{fontSize:17,color:'D9E8B8'});
  s.addNotes('Close: “Verit demonstrates a documented, database-backed REST API with validation, transaction CRUD, password hashing, and consent-aware profile access. Its output explains recorded activity; it is not a lending decision. Thank you. I am happy to take questions.”');
}

pptx.writeFile({ fileName: 'Verit_API_Assessment_Presentation.pptx' });
