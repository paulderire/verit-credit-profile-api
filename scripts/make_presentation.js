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
  txt(s, 'Cash-flow evidence for lending without collateral', 0.82, 4.4, 7.7, 0.45, { fontSize: 19, color: 'D9E8B8' });
  txt(s, 'Rwanda Polytechnic — Kigali College', 0.82, 6.42, 7, 0.28, { fontSize: 13, color: 'DCE6DA' });
  txt(s, 'Practical Project Presentation', 0.82, 6.74, 7, 0.25, { fontSize: 11, color: 'B9CBBB' });
  s.addNotes('Introduce Verit as a project that helps people and businesses show their recorded financial activity to lenders considering loans without collateral. The lender makes the decision.');
}

// 2. Problem / users
{
  const s = pptx.addSlide('BASE'); title(s, '01 · Problem', 'Without collateral, steady cash flow can go unseen', 'Income and payments in Rwanda and East Africa often span several providers.');
  card(s, 0.68, 2.28, 5.75, 3.72, C.white); card(s, 6.75, 2.28, 5.88, 3.72, C.pale);
  txt(s, 'TODAY', 1.02, 2.65, 2, 0.25, { fontSize: 11, bold: true, charSpacing: 1.4, color: C.muted });
  bulletRows(s, ['Bank and mobile money activity sit in separate records', 'Borrowers may lack collateral or formal credit history', 'Lenders have limited evidence of repayment capacity'], 1.02, 3.15, 4.95, 16, 0.77);
  txt(s, 'VERIT', 7.1, 2.65, 2, 0.25, { fontSize: 11, bold: true, charSpacing: 1.4, color: C.green });
  bulletRows(s, ['Individual and business profiles', 'Plain-language six-month factors', 'Borrower selects the lender and the financial sources'], 7.1, 3.15, 5.0, 16, 0.77);
  txt(s, 'Users: borrowers · community lenders · demo operator', 0.8, 6.35, 11.5, 0.35, { fontSize: 15, bold: true, color: C.green, align: 'center' });
  s.addNotes('Explain why a steady financial record may still be hard for a lender to assess. Bank records, mobile money and regular payments can give a fuller view when the borrower chooses to share them.');
}

// 3. Goals / workflow
{
  const s = pptx.addSlide('BASE'); title(s, '02 · Requirements', 'From records to an understandable profile', 'The API handles the full path: save activity, calculate factors, enforce consent.');
  const steps = [
    ['01', 'Create borrower', 'Individual or business account'], ['02', 'Import statements', 'Bank · mobile money · regular payments'], ['03', 'Explain patterns', 'Six-month descriptive factors'], ['04', 'Share by choice', 'Named lender and selected sources'],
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
  s.addNotes('Walk through the borrower workflow. Create an individual or business profile, upload a normalized statement and inspect the factors. Select a specific lender and the sources they can view.');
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
  s.addNotes('Explain the request path from the browser to Express, parameterized queries through pg, and integrity checks in PostgreSQL. Open Swagger to show the API contract.');
}

// 5. ERD
{
  const s = pptx.addSlide('BASE'); title(s, '04 · Database', 'Four related tables enforce access and integrity', 'Foreign keys link account ownership, transactions, and lender consent.');
  const boxes = [
    { x: 0.72, y: 2.35, w: 3.52, h: 3.35, name: 'APP_USERS', lines: ['PK  id · UUID','full_name · email (unique)','password_hash · password_salt','role · created_at'] },
    { x: 4.92, y: 2.35, w: 3.52, h: 3.35, name: 'BORROWERS', lines: ['PK  id · INTEGER','FK  owner_id → app_users','name · email · profile_type','individual or business'] },
    { x: 9.08, y: 2.35, w: 3.52, h: 3.35, name: 'TRANSACTIONS', lines: ['PK  id · UUID','FK  borrower_id → borrowers','type · amount · bill flag','source · unique source reference'] },
  ];
  boxes.forEach((b,i)=>{
    card(s,b.x,b.y,b.w,b.h,i===1?C.pale:C.white);
    txt(s,b.name,b.x+0.22,b.y+0.25,b.w-0.44,0.32,{fontSize:13,bold:true,charSpacing:1.2,color:C.green});
    b.lines.forEach((line,j)=>txt(s,line,b.x+0.24,b.y+0.9+j*0.48,b.w-0.48,0.3,{fontSize:13,color:C.ink}));
  });
  txt(s, '1', 8.56, 3.52, 0.2, 0.3, { fontSize: 13, bold: true, color: C.green, align: 'center' });
  txt(s, 'many', 8.51, 4.0, 0.4, 0.28, { fontSize: 10, color: C.muted, align: 'center' });
  s.addShape(pptx.ShapeType.line,{x:8.43,y:3.75,w:0.61,h:0,line:{color:C.moss,width:2,beginArrowType:'none',endArrowType:'triangle'}});
  card(s, 2.01, 5.92, 9.3, 0.8, C.pale);
  txt(s, 'PROFILE_SHARES', 2.23, 6.13, 2.0, 0.32, { fontSize: 13, bold: true, color: C.green });
  txt(s, 'PK / FK borrower_id  +  PK / FK lender_id   ·   permitted sources', 4.3, 6.13, 6.72, 0.32, { fontSize: 13 });
  s.addNotes('Show the account-to-profile link and the borrower-to-transactions link. Profile shares join a borrower profile and a lender account. A composite unique key prevents duplicate imports for the same source reference.');
}

// 6. API / security
{
  const s = pptx.addSlide('BASE'); title(s, '05 · API & security', 'CRUD, validation, and consent checks', 'OpenAPI/Swagger documents the methods, paths, examples, and responses.');
  card(s,0.72,2.28,5.63,3.9,C.white); card(s,6.66,2.28,5.92,3.9,C.pale);
  txt(s,'TRANSACTION CRUD',1.03,2.6,4.5,0.3,{fontSize:12,bold:true,charSpacing:1.2,color:C.green});
  const routes=[['POST','Create · 201'],['GET','List · 200'],['PATCH','Update · 200'],['DELETE','Remove · 204']];
  routes.forEach((r,i)=>{ const yy=3.15+i*0.57; s.addShape(pptx.ShapeType.roundRect,{x:1.05,y:yy,w:1.04,h:0.39,rectRadius:0.08,line:{color:C.line},fill:{color:C.pale}}); txt(s,r[0],1.05,yy+0.08,1.04,0.19,{fontSize:11,bold:true,color:C.green,align:'center'}); txt(s,r[1],2.28,yy+0.03,3.4,0.29,{fontSize:15}); });
  txt(s,'PROTECTION',6.99,2.6,4.5,0.3,{fontSize:12,bold:true,charSpacing:1.2,color:C.green});
  bulletRows(s,['Signed bearer token required', 'Parameterized SQL; validated values', 'scrypt password hash + random salt', 'Roles, ownership, and source-scoped consent'],6.99,3.11,5.0,14,0.58);
  txt(s,'401 unauthorized  ·  400 invalid input  ·  404 missing record  ·  403 no consent',0.95,6.47,11.8,0.28,{fontSize:13,bold:true,color:C.muted,align:'center'});
  s.addNotes('Show a signed one-hour bearer token from login. Explain scrypt, unique salts, parameterized SQL, ownership checks, lender roles, and how consent filters the records read for a lender.');
}

// 7. Profile factors
{
  const s = pptx.addSlide('BASE'); title(s, '06 · Explainable output', 'Every factor shows the recorded evidence', 'Lenders can review coverage and apply their own lending policy.');
  const factors=[
    {x:0.75,n:'01',h:'Income coverage',v:'4 / 6 months',d:'Months with at least one income entry',fill:C.white},
    {x:4.94,n:'02',h:'Bill regularity',v:'80% on time',d:'On-time bills ÷ recorded bills',fill:C.pale},
    {x:9.08,n:'03',h:'Net cash flow',v:'+RWF 720k',d:'Income − bills − expenses',fill:C.white},
  ];
  factors.forEach(f=>{ card(s,f.x,2.62,3.5,2.72,f.fill); txt(s,f.n,f.x+0.24,2.88,0.55,0.28,{fontSize:12,bold:true,color:C.moss}); txt(s,f.h,f.x+0.24,3.36,3.0,0.4,{fontFace:'Cambria',fontSize:20,bold:true}); txt(s,f.v,f.x+0.24,4.03,3.0,0.4,{fontSize:22,bold:true,color:C.green}); txt(s,f.d,f.x+0.24,4.64,3.0,0.38,{fontSize:12,color:C.muted}); });
  s.addShape(pptx.ShapeType.roundRect,{x:2.32,y:5.83,w:8.65,h:0.58,rectRadius:0.12,line:{color:'E8D89F'},fill:{color:'FFF8E6'}});
  txt(s,'Cash-flow stability compares surplus and deficit months with data',2.5,6.01,8.3,0.2,{fontSize:14,bold:true,color:'755F26',align:'center'});
  s.addNotes('Explain the income month count, on-time proportion, total net cash flow and monthly stability. The profile shows empty months and the partial current month. These sample figures are illustrative.');
}

// 8. Demo sequence
{
  const s = pptx.addSlide('BASE'); title(s, '07 · Demonstration', 'A short, reliable live walkthrough', 'Use fictitious data and have the server/database ready before presenting.');
  const steps=[['1','Create a profile'],['2','Import a statement'],['3','Review cash flow'],['4','Preview and share'],['5','Open lender view'],['6','Withdraw and retry']];
  steps.forEach((it,i)=>{const col=i%3,row=Math.floor(i/3),x=0.84+col*4.18,y=2.55+row*1.62;card(s,x,y,3.72,1.2,(i===3||i===4)?C.pale:C.white);s.addShape(pptx.ShapeType.ellipse,{x:x+0.18,y:y+0.3,w:0.48,h:0.48,line:{color:C.green,transparency:100},fill:{color:C.green}});txt(s,it[0],x+0.18,y+0.41,0.48,0.2,{fontSize:12,bold:true,color:C.white,align:'center'});txt(s,it[1],x+0.84,y+0.37,2.63,0.35,{fontSize:16,bold:true});});
  txt(s,'Backup: Swagger docs + explain the expected HTTP response if live DB access fails.',1.05,6.14,11.2,0.4,{fontSize:14,bold:true,color:C.green,align:'center'});
  s.addNotes('Use synthetic borrower and lender accounts. Import the sample CSV, demonstrate transaction CRUD, open the borrower profile, then show 403 in the lender view. Preview the bank-only view, then grant access. Open the profile in the lender’s shared list, withdraw access, and show that the listing disappears and the direct route returns 403.');
}

// 9. Testing / limitations
{
  const s = pptx.addSlide('BASE'); title(s, '08 · Verification', 'What works, what remains', 'PostgreSQL integration tests exercise the same API the browser calls.');
  card(s,0.75,2.35,5.66,3.68,C.pale); card(s,6.72,2.35,5.83,3.68,C.white);
  txt(s,'VERIFIED IN THIS PROJECT',1.06,2.68,4.9,0.28,{fontSize:12,bold:true,charSpacing:1.1,color:C.green});
  bulletRows(s,['13 automated tests pass with PostgreSQL', 'Duplicate imports are skipped on retry', 'Consent scope and withdrawal are verified'],1.06,3.2,4.9,14,0.73);
  txt(s,'NEXT FOR PRODUCTION READINESS',7.05,2.68,4.9,0.28,{fontSize:12,bold:true,charSpacing:1.1,color:C.green});
  bulletRows(s,['Verify provider statements and lender institutions', 'Add audit and retention controls', 'Complete regulatory and underwriting review'],7.05,3.2,5.0,14,0.73);
  txt(s,'Deployment checks: Railway /health and the Swagger version',0.9,6.39,11.8,0.35,{fontSize:13,bold:true,color:C.green,align:'center'});
  s.addNotes('Use Railway health and Swagger to verify which build is live. Describe the PostgreSQL and browser tests. Direct provider verification, lender verification and jurisdiction-specific review are prerequisites for real customer use.');
}

// 10. Closing
{
  const s = pptx.addSlide('BASE'); s.background = { color: '173B29' };
  s.addShape(pptx.ShapeType.ellipse,{x:9.1,y:0.25,w:3.45,h:3.45,line:{color:'3F6A4D',transparency:100},fill:{color:'3F6A4D',transparency:15}});
  txt(s,'VERIT',0.8,0.9,3.2,0.3,{fontSize:12,bold:true,charSpacing:2,color:'D9E8B8'});
  txt(s,'Recorded activity.\nExplained clearly.',0.8,1.75,8.4,1.45,{fontFace:'Cambria',fontSize:37,bold:true,color:C.white,valign:'top'});
  txt(s,'Explainable profiles for lending without collateral',0.83,3.58,8.8,0.4,{fontSize:18,color:'D9E8B8'});
  txt(s,'Thank you',0.83,5.68,4.4,0.55,{fontFace:'Cambria',fontSize:28,bold:true,color:C.white});
  txt(s,'Questions?',0.83,6.29,4.4,0.35,{fontSize:17,color:'D9E8B8'});
  s.addNotes('Close by connecting the factors and consent controls to the original lending problem. Invite questions about the database, REST endpoints, testing and security.');
}

pptx.writeFile({ fileName: 'Verit_API_Assessment_Presentation.pptx' });
