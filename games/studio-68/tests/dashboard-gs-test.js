// Teacher dashboard server functions (Code.gs Build 4: owner + teacher roles) against gasmock. Fake names only.
const {makeEnv}=require('./gasmock');const assert=require('assert');const fs=require('fs'),path=require('path');
const CODE=path.join(__dirname,'../apps-script/Code.gs');
const E=makeEnv({code:CODE,email:'teacher@x',owner:'teacher@x',editors:['teacher@x','coteacher@x']});
E.setupTabs();

// 1. ROLES: owner-only dash functions refuse everyone else; shared ones refuse students
const src=fs.readFileSync(CODE,'utf8');
const dashFns=[...src.matchAll(/^function (dash[A-Za-z]+)\(/gm)].map(m=>m[1]);
const ownerOnly=dashFns.filter(fn=>/^[^{]*\{\s*requireOwner_\(\);/.test(src.split('function '+fn+'(')[1]));
const shared=dashFns.filter(fn=>/^[^{]*\{\s*var me = requireStaff_\(\);/.test(src.split('function '+fn+'(')[1]));
assert.equal(ownerOnly.length+shared.length,dashFns.length,'every dash function starts with requireOwner_() or requireStaff_(): '+dashFns.filter(f=>!ownerOnly.includes(f)&&!shared.includes(f)));
assert.deepEqual(shared.sort(),['dashAddGoal','dashHub','dashLoad','dashMakeCodes','dashRemoveStudent','dashReports','dashSaveRoster','dashStudentReport'],'shared list');
assert(ownerOnly.includes('dashSaveTeachers')&&ownerOnly.includes('dashNewSeason')&&ownerOnly.includes('dashSaveQuestions')&&ownerOnly.includes('dashSetDates'));
for(const who of ['student.one@x','coteacher@x','']){
  E.email=who;
  for(const fn of dashFns){let threw=false;try{E[fn]('x','DELETE')}catch(e){threw=/Only the teacher who owns|Only a teacher on this game/.test(e.message)}assert(threw,fn+' must refuse '+(who||'no email'));}
}
console.log('roles: '+ownerOnly.length+' owner-only and '+shared.length+' shared dash functions refuse students, Sheet editors not on the Teachers list, and blank emails');
// the page itself
E.email='student.one@x';let page=E.doGet({parameter:{teacher:'1'}});assert(/This page is for the teacher only/.test(page.html),'student sees teacher-only page');
E.email='';page=E.doGet({parameter:{teacher:'1'}});assert(/teacher only/.test(page.html));
E.email='teacher@x';page=E.doGet({parameter:{teacher:'1'}});assert.equal(page.file,'Dashboard','owner gets fallback Dashboard file when GitHub is unreachable');
page=E.doGet({parameter:{}});assert.equal(page.file,'Index','plain link still opens the game');
console.log('page: student blocked, owner gets dashboard, game link unchanged');
// menu items: owner only now (other teachers use the dashboard, not the Sheet)
for(const who of ['student.one@x','coteacher@x']){E.email=who;assert.throws(()=>E.makeBackupCodes());assert.throws(()=>E.turnRadioOn());assert.throws(()=>E.updateReports());assert.throws(()=>E.setupTabs());assert.throws(()=>E.newSeason());}
E.email='teacher@x';E.turnRadioOff();console.log('menu: student and Sheet editor blocked, owner allowed');

// 2. Load
E.email='teacher@x';
let d=E.dashLoad();assert.equal(d.owner,'teacher@x');assert.equal(d.sets.length,1);assert.equal(d.sets[0].count,16);assert.equal(d.sets[0].noTeks,16);
assert.equal(d.settings.radio,false);assert(/exec$/.test(d.url));console.log('load ok:',d.sets[0].name,d.sets[0].count,'questions,',d.sets[0].noTeks,'need TEKS');

// 3. Roster
let r=E.dashSaveRoster({adds:[{email:'Avery.Example@x',name:'Avery Example',period:'1',ra:true},{email:'no-email',name:'Bad Row'}]});
assert.equal(r.roster.length,1);assert.equal(r.problems.length,1);assert(r.roster[0].code.length===6,'new student gets a code');assert(r.roster[0].ra);
r=E.dashSaveRoster({edits:[{orig:'avery.example@x',email:'avery.example@x',name:'Avery E.',period:'2',ra:false,et:true,rc:true}]});
assert.equal(r.roster[0].period,'2');assert(!r.roster[0].ra&&r.roster[0].et&&r.roster[0].rc);assert.equal(E.sheets.Roster.data[1][4],'Yes');
E.dashSaveRoster({adds:[{email:'jordan.sample@x',name:'Jordan Sample',period:'1'}]});
r=E.dashSaveRoster({adds:[{email:'jordan.sample@x'}]});assert(/already/.test(r.problems[0]));
E.sheets.Roster.data[2][7]='';let mc=E.dashMakeCodes();assert.equal(mc.made,1);
r=E.dashRemoveStudent('jordan.sample@x');assert.equal(r.roster.length,1);
console.log('roster: add, edit, duplicate check, codes, remove ok');

// 4. Sets
let ns=E.dashNewSet('Cold War: Part 1/2');assert(ns.ok);assert.equal(ns.tab,'Cold War Part 1 2');assert.equal(ns.sets.length,2);assert(!ns.sets[1].open);
E.dashSaveQuestions(ns.tab,[['Q1','A','B','C','D','','tag','113.41(c)(8)(A)'],['','','','','','','',''],['Q2','A','B','C','','','','']]);
let g=E.dashGetSet(ns.tab);assert.equal(g.questions.length,2);
let op=E.dashSetOpen(ns.tab,true);assert(op.sets[1].open);assert.equal(E.readSets_().length,2);
let dup=E.dashNewSet('Cold War: Part 1/2');assert.equal(dup.tab,'Cold War Part 1 2 2');
let imp=E.dashNewSet('Imported',[['Q','A','W1','W2','','','',''],['bad','','W1','W2'],['Q3','A','W1','','','','','']]);assert.equal(imp.added,1);
assert(!E.dashDeleteSet(dup.tab,'nope').ok);let del=E.dashDeleteSet(dup.tab,'delete');assert(del.ok);assert(!E.sheets[dup.tab]);
assert(E.dashTeksChoices_().some(t=>t.code==='113.41(c)(8)(A)'));
console.log('sets: new, save, open, import (bad rows skipped), delete with DELETE, TEKS choices ok');

// 5. Settings
assert(E.dashSetRadio(true).radio);
assert(!E.dashSetDates('2026-12-05','2026-12-01').ok);let sd=E.dashSetDates('2026-11-01','');assert(sd.ok&&/to today/.test(sd.label));E.dashSetDates('','');
assert(!E.dashNewSeason('yes').ok);
E.email='avery.example@x';E.saveProgress({stage:'X',records:3,packs:[],riffs:[],songs:[],data:{}},'');E.shareSong({name:'A B C',sel:{d:1},stage:'X'},'');E.email='teacher@x';
let rl=E.dashRadioList();assert.equal(rl.length,1);assert(E.dashHideSong(rl[0].row,true).ok);assert(E.dashRadioList()[0].hidden);
let season=E.dashNewSeason('new season');assert(season.ok&&season.moved.length===2);assert.equal(E.sheets.Saves.getLastRow(),1);
assert(!E.dashSetWebAppUrl('https://evil.example').ok);assert(E.dashSetWebAppUrl('https://script.google.com/a/macros/x/s/XYZ/exec?test=1').ok);
console.log('settings: radio, dates (bad order refused), hide song, new season needs NEW SEASON, link check ok');

// 6. Reports
E.email='avery.example@x';E.logAnswers([{email:'avery.example@x',set:'S',tab:'T',difficulty:'Medium',question:'Q1',teks:'113.41(c)(8)(A)',result:'Wrong'},
 {email:'avery.example@x',set:'S',tab:'T',difficulty:'Hard',question:'Q2',teks:'113.41(c)(8)(A)',result:'Right'},
 {email:'avery.example@x',set:'S',tab:'T',difficulty:'Easy',question:'Q3',teks:'',result:'Wrong',guess:true}]);E.email='teacher@x';
E.dashAddGoal('avery.example@x','113.41(c)(8)(A), 113.41(c)(9)(B)');E.dashAddGoal('avery.example@x','113.41(c)(8)(A)');
assert.equal(E.readGoals_()['avery.example@x'].length,2);
let rep=E.dashReports();const p2=rep.overview.find(o=>o.period==='2');assert.equal(p2.teacher,'');assert.equal(p2.pct,50);assert.equal(p2.flags[0][1],1);assert.equal(p2.played,1);
assert(rep.teks.some(t=>t.teks==='(no TEKS)'));assert.equal(rep.goals.length,2);
let sr=E.dashStudentReport('avery.example@x');assert(sr.ok);assert.equal(sr.answered,3);assert.equal(sr.pct,50);assert.equal(sr.guesses,1);assert.equal(sr.best,'Hard');assert.equal(sr.goals.length,2);
assert(!E.dashStudentReport('nobody@x').ok);
console.log('reports: overview, TEKS by period, goals, student report ok');
// 7. ONE SHEET, MANY TEACHERS (Build 4). Fake names only.
E.email='teacher@x';
assert(E.sheets.Teachers,'Set up tabs makes the Teachers tab');assert.equal(E.sheets.Roster.data[0][8],'Teacher','Roster column I is Teacher');
let st=E.dashSaveTeachers([{name:'Ms. Lopez',email:'Lopez@x.org'},{name:'',email:'nobody@x.org'}]);assert(!st.ok&&st.problems.length===1,'teacher with no name refused');
st=E.dashSaveTeachers([{name:'Ms. Lopez',email:'lopez@x.org'},{name:'ms. lopez',email:'other@x.org'}]);assert(!st.ok&&/twice/.test(st.problems[0]));
st=E.dashSaveTeachers([{name:'Ms. Lopez',email:'Lopez@x.org'},{name:'Mr. Reed',email:'reed@x.org'},{name:'',email:''}]);assert(st.ok);assert.equal(st.teachers.length,2);assert.equal(st.teachers[0].email,'lopez@x.org');
// game sign-in: teacher list, pick teacher + period, bad teacher refused
E.email='casey.test@x';let sd0=E.getStartupData();assert.deepEqual(Array.from(sd0.teachers),['Ms. Lopez','Mr. Reed']);assert(!sd0.student.onRoster);
assert(!E.registerStudent(3,'Mrs. Nobody').ok,'unknown teacher refused');
let reg=E.registerStudent(3,'ms. lopez');assert(reg.ok);assert.equal(reg.student.teacher,'Ms. Lopez');assert.equal(reg.student.period,'3');
E.email='riley.test@x';reg=E.registerStudent(3,'');assert(reg.ok&&reg.student.teacher==='','"My teacher isn\'t listed" keeps playing with a blank teacher');
assert(!E.setMyTeacher('').ok);let smt=E.setMyTeacher('Mr. Reed');assert(smt.ok&&smt.student.teacher==='Mr. Reed','blank teacher filled at next sign-in');
assert.equal(E.setMyTeacher('Ms. Lopez').student.teacher,'Mr. Reed','setMyTeacher never overwrites a teacher already set');
E.email='nobody.here@x';assert(!E.setMyTeacher('Mr. Reed').ok,'not on roster');
// owner: assign teachers on the Roster
E.email='teacher@x';
let sr7=E.dashSaveRoster({edits:[{orig:'avery.example@x',email:'avery.example@x',name:'Avery E.',period:'3',teacher:'Ms. Lopez',et:true,rc:true}],
  adds:[{email:'morgan.test@x',name:'Morgan Test',period:'3',teacher:'Mr. Reed'},{email:'pat.test@x',name:'Pat Test',period:'3',teacher:'Mrs. Nobody'}]});
assert.equal(sr7.problems.length,1,'unknown teacher on the Roster refused');
const byEm=l=>Object.fromEntries(l.map(s=>[s.email,s]));
let R=byEm(sr7.roster);assert.equal(R['avery.example@x'].teacher,'Ms. Lopez');assert.equal(R['morgan.test@x'].teacher,'Mr. Reed');assert.equal(R['pat.test@x'].teacher,'');
// Radio: same period, different teacher = different Radio
E.dashSetRadio(true);
E.email='casey.test@x';E.shareSong({name:'Lopez Song',sel:{d:1},stage:'C'},'');
E.email='morgan.test@x';E.shareSong({name:'Reed Song',sel:{d:1},stage:'M'},'');
E.email='avery.example@x';assert.deepEqual(E.getRadio('').songs.map(s=>s.name),['Lopez Song'],'Lopez period 3 sees only Lopez period 3');
E.email='riley.test@x';assert.deepEqual(E.getRadio('').songs.map(s=>s.name),['Reed Song'],'Reed period 3 sees only Reed period 3');
E.email='pat.test@x';assert.equal(E.getRadio('').songs.length,0,'no-teacher student does not see either class');
// answers for reports
E.email='morgan.test@x';E.logAnswers([{email:'morgan.test@x',set:'S',tab:'T',difficulty:'Easy',question:'Reed Q',teks:'113.41(c)(9)(B)',result:'Right'}]);
E.email='casey.test@x';E.logAnswers([{email:'casey.test@x',set:'S',tab:'T',difficulty:'Easy',question:'Lopez Q',teks:'113.41(c)(9)(B)',result:'Wrong'}]);
E.email='teacher@x';E.dashAddGoal('morgan.test@x','113.41(c)(9)(B)');
// teacher Ms. Lopez: same ?teacher=1 link, only her students
E.email='lopez@x.org';
page=E.doGet({parameter:{teacher:'1'}});assert.equal(page.file,'Dashboard','listed teacher gets the dashboard');
let L=E.dashLoad();assert.equal(L.role,'teacher');assert.equal(L.teacher,'Ms. Lopez');assert.equal(L.owner,'');assert.equal(L.sets.length,0,'no question sets for teachers');
assert(L.settings.radio===undefined&&L.settings.start===undefined,'no settings for teachers');assert.equal(L.teachers.length,1,'teacher sees only her own name');
assert.deepEqual(L.roster.map(s=>s.email).sort(),['avery.example@x','casey.test@x'],'Lopez sees only her students');
assert.deepEqual(Object.keys(L.goals).sort(),['avery.example@x'],'Lopez sees only her students\' goals');
for(const fn of ownerOnly){assert.throws(()=>E[fn]('x','DELETE'),/Only the teacher who owns/,fn+' refuses a teacher');}
let lr=E.dashReports('Mr. Reed');assert.equal(lr.filter,'','teacher cannot pick another teacher');
assert(lr.overview.every(o=>o.teacher==='Ms. Lopez'),'Lopez reports only Lopez classes');assert(!JSON.stringify(lr).includes('Reed Q'),'no Reed answers in Lopez reports');
assert(!JSON.stringify(lr).includes('morgan'),'no Reed students in Lopez reports');assert.equal(lr.goals.length,2,'only Avery goals');
assert(!E.dashStudentReport('morgan.test@x').ok,'Lopez cannot open a Reed student report');assert(E.dashStudentReport('casey.test@x').ok);
let bad=E.dashSaveRoster({edits:[{orig:'morgan.test@x',email:'morgan.test@x',name:'Hacked',period:'1'}]});assert(bad.problems.length===1);assert.equal(E.readRoster_()['morgan.test@x'].name,'Morgan Test','Reed student unchanged');
let own=E.dashSaveRoster({edits:[{orig:'casey.test@x',email:'casey.test@x',name:'Casey T.',period:'4',teacher:'Mr. Reed',ra:true}],adds:[{email:'jamie.test@x',name:'Jamie Test',period:'4',teacher:'Mr. Reed'}]});
assert(own.ok);R=byEm(own.roster);assert.equal(R['casey.test@x'].teacher,'Ms. Lopez','teacher cannot move a student to another teacher');assert.equal(R['casey.test@x'].period,'4');
assert.equal(R['jamie.test@x'].teacher,'Ms. Lopez','a teacher\'s new student gets her name');assert.equal(R['jamie.test@x'].code.length,6);
assert(!E.dashRemoveStudent('morgan.test@x').ok&&E.readRoster_()['morgan.test@x'],'Lopez cannot remove a Reed student');
E.sheets.Roster.data.forEach((r,i)=>{if(i&&(r[0]==='morgan.test@x'||r[0]==='casey.test@x'))r[7]='';});
assert.equal(E.dashMakeCodes().made,1,'codes made only for her own student');assert.equal(E.readRoster_()['morgan.test@x'].code,'','Reed student code untouched');
assert(!E.dashAddGoal('morgan.test@x','113.41(c)(8)(A)').ok,'Lopez cannot add a goal for a Reed student');assert(E.dashAddGoal('casey.test@x','113.41(c)(8)(A)').ok);
assert(E.dashRemoveStudent('jamie.test@x').ok);
console.log('teacher: own students only (roster, edits, adds, remove, codes, goals, reports, student report); owner-only functions refused');
// Mr. Reed sees only his
E.email='reed@x.org';assert.deepEqual(E.dashLoad().roster.map(s=>s.email).sort(),['morgan.test@x','riley.test@x']);
// a student on the Roster is still blocked even with a teacher picked
E.email='casey.test@x';assert.throws(()=>E.dashLoad(),/Only a teacher on this game/);assert(/teacher only/.test(E.doGet({parameter:{teacher:'1'}}).html));
// owner: everything, with a Teacher filter
E.email='teacher@x';
let all=E.dashReports('');assert(all.overview.some(o=>o.teacher==='Mr. Reed')&&all.overview.some(o=>o.teacher==='Ms. Lopez'));
assert(all.overview.some(o=>o.period==='Ms. Lopez, Period 4')&&all.overview.some(o=>o.period==='Mr. Reed, Period 3'),'classes grouped by teacher and period');
let onlyReed=E.dashReports('Mr. Reed');assert(onlyReed.overview.every(o=>o.teacher==='Mr. Reed'));assert(!JSON.stringify(onlyReed).includes('Lopez Q'));assert.equal(onlyReed.overview.find(o=>o.period==='Mr. Reed, Period 3').played,1);
let none=E.dashReports('(none)');assert(none.overview.every(o=>o.teacher===''));
assert.equal(E.dashLoad().roster.length,5,'owner sees every student');
// rename a teacher: students move with the new name
let rn=E.dashSaveTeachers([{orig:'Ms. Lopez',name:'Mrs. Lopez-Gray',email:'lopez@x.org'},{orig:'Mr. Reed',name:'Mr. Reed',email:'reed@x.org'}]);
assert(rn.ok);assert.equal(byEm(rn.roster)['casey.test@x'].teacher,'Mrs. Lopez-Gray');assert.equal(rn.teachers[0].count,2);
E.email='lopez@x.org';assert.equal(E.dashLoad().roster.length,2,'renamed teacher still sees her students');
// remove a teacher from the list: she is locked out
E.email='teacher@x';E.dashSaveTeachers([{orig:'Mr. Reed',name:'Mr. Reed',email:'reed@x.org'}]);
E.email='lopez@x.org';assert.throws(()=>E.dashLoad());assert(/teacher only/.test(E.doGet({parameter:{teacher:'1'}}).html));
E.email='teacher@x';E.updateReports();const ov=E.sheets['Class Overview'].data.map(r=>r[0]);assert(ov.includes('MR. REED, PERIOD 3'),'Sheet Class Overview groups by teacher too');
console.log('owner: Teacher filter, classes by teacher + period, rename moves students, removed teacher locked out');

// 8. Game link (Build 4.1): broken-order and old links fixed; the owner's pasted link always wins
assert.equal(E.fixWebAppUrl_('https://script.google.com/a/brazosportisd.net/macros/s/AKfyc_OLD-1/exec'),'https://script.google.com/a/macros/brazosportisd.net/s/AKfyc_OLD-1/exec','broken order fixed');
assert.equal(E.fixWebAppUrl_('https://script.google.com/a/macros/brazosportisd.net/s/AKfycNEW/exec?teacher=1&test=1'),'https://script.google.com/a/macros/brazosportisd.net/s/AKfycNEW/exec','extra ?teacher=1 trimmed');
assert.equal(E.fixWebAppUrl_('https://script.google.com/macros/s/AKfycX/exec'),'https://script.google.com/macros/s/AKfycX/exec');
assert.equal(E.fixWebAppUrl_('https://docs.google.com/spreadsheets/d/abc/edit'),'');assert.equal(E.fixWebAppUrl_('https://script.google.com/macros/s/AKfycX/dev'),'');
E.email='teacher@x';
assert(!E.dashSetGameLink('not a link').ok);
let gl=E.dashSetGameLink(' https://script.google.com/a/macros/brazosportisd.net/s/AKfycNEW/exec?teacher=1 ');assert(gl.ok);
E.ScriptApp.getService=()=>({getUrl:()=>'https://script.google.com/a/brazosportisd.net/macros/s/AKfyc_OLD/exec'});
E.doGet({parameter:{teacher:'1'}});assert.equal(E.webAppUrl_(),'https://script.google.com/a/macros/brazosportisd.net/s/AKfycNEW/exec','owner link not overwritten by Google\'s old link');
assert.equal(E.dashLoad().url,'https://script.google.com/a/macros/brazosportisd.net/s/AKfycNEW/exec');
E.email='lopez@x.org';
console.log('game link: broken order fixed, ?teacher=1 trimmed, non-links refused, owner link kept');
// 9. Demo data (Build 4.2): fake students on a WW2 set, only @studio68.demo rows removed
E.email='teacher@x';
let ww=E.dashNewSet('Unit 6: World War 2 test review');
E.dashSaveQuestions(ww.tab,[['What was D-Day?','Allied invasion of Normandy','Pearl Harbor','Battle of Midway','V-E Day','','notes','113.41(c)(7)(D)'],
 ['What was the Lend-Lease Act?','Aid to the Allies','A draft law','A war tax','A treaty','','','113.41(c)(7)(B)'],
 ['Who were the Tuskegee Airmen?','Black U.S. pilots','Navajo code talkers','Army nurses','Marines','','','113.41(c)(7)(C), 113.41(c)(7)(D)']]);
E.dashSetOpen(ww.tab,true);
const realBefore=Object.keys(E.readRoster_()).length, resBefore=E.sheets.Results.getLastRow();
for(const who of ['lopez@x.org','reed@x.org','casey.test@x']){E.email=who;assert.throws(()=>E.addDemoData());assert.throws(()=>E.removeDemoData());}
E.email='teacher@x';E.addDemoData();E.addDemoData();   // twice: no duplicates
let R9=E.readRoster_();const demo=Object.keys(R9).filter(e=>e.endsWith('@studio68.demo'));
assert.equal(demo.length,12,'12 demo students, no duplicates');assert(demo.every(e=>R9[e].teacher==='Demo Teacher'&&R9[e].code.length===6));
const demoRes=E.sheets.Results.data.slice(1).filter(r=>String(r[1]).endsWith('@studio68.demo'));
assert(demoRes.length>150,'plenty of answers: '+demoRes.length);assert(demoRes.every(r=>r[3]==='Unit 6: World War 2 test review'),'answers use the WW2 set');
assert(demoRes.some(r=>r[10]==='Yes'),'some guess flags');assert(demoRes.some(r=>/Read aloud/.test(r[9])),'accommodations recorded');
assert(!E.readTeachers_().some(t=>t.name==='Demo Teacher'),'Demo Teacher is never on the student picker');
let dr=E.dashReports('Demo Teacher');assert.deepEqual(dr.overview.map(o=>o.period),['Demo Teacher, Period 2','Demo Teacher, Period 4']);
assert(dr.overview.every(o=>o.played===5&&o.roster===6),'5 of 6 played in each period');assert(dr.overview.some(o=>o.flags.length));assert.equal(dr.goals.length,3*2);
const sr9=E.dashStudentReport('demo02@studio68.demo');assert(sr9.ok);
// editing a demo student in the dashboard keeps Demo Teacher
let ed=E.dashSaveRoster({edits:[{orig:'demo01@studio68.demo',email:'demo01@studio68.demo',name:'Avery D.',period:'2',teacher:'Demo Teacher'}]});assert(ed.ok,ed.problems);
E.removeDemoData();
assert.equal(Object.keys(E.readRoster_()).length,realBefore,'real students untouched');assert.equal(E.sheets.Results.getLastRow(),resBefore,'real answers untouched');
assert(!JSON.stringify(E.sheets.Goals.data).includes('studio68.demo')&&!JSON.stringify(E.sheets['Song Plays'].data).includes('studio68.demo'));
console.log('demo data: owner only, 12 fake students on the WW2 set, reports filled, removed cleanly');
console.log('ALL DASHBOARD SERVER TESTS PASSED');
