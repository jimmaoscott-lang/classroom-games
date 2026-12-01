// Teacher dashboard server functions (Code.gs Build 3) against gasmock. Fake names only.
const {makeEnv}=require('./gasmock');const assert=require('assert');const fs=require('fs'),path=require('path');
const CODE=path.join(__dirname,'../apps-script/Code.gs');
const E=makeEnv({code:CODE,email:'teacher@x',owner:'teacher@x',editors:['teacher@x','coteacher@x']});
E.setupTabs();

// 1. OWNER-ONLY: every dash function refuses a student and a co-teacher
const src=fs.readFileSync(CODE,'utf8');
const dashFns=[...src.matchAll(/^function (dash[A-Za-z]+)\(/gm)].map(m=>m[1]);
assert(dashFns.length>=18,'found '+dashFns.length+' dash functions');
for(const who of ['student.one@x','coteacher@x','']){
  E.email=who;
  for(const fn of dashFns){let threw=false;try{E[fn]('x','DELETE')}catch(e){threw=/Only the teacher who owns/.test(e.message)}assert(threw,fn+' must refuse '+(who||'no email'));}
  // each dash function must call requireOwner_ on its first line
}
for(const fn of dashFns){const body=src.split('function '+fn+'(')[1];assert(/^[^{]*\{\s*requireOwner_\(\);/.test(body),fn+' must start with requireOwner_()');}
console.log('owner-only: '+dashFns.length+' dash functions refuse students, co-teachers, and blank emails');
// the page itself
E.email='student.one@x';let page=E.doGet({parameter:{teacher:'1'}});assert(/This page is for the teacher only/.test(page.html),'student sees teacher-only page');
E.email='';page=E.doGet({parameter:{teacher:'1'}});assert(/teacher only/.test(page.html));
E.email='teacher@x';page=E.doGet({parameter:{teacher:'1'}});assert.equal(page.file,'Dashboard','owner gets fallback Dashboard file when GitHub is unreachable');
page=E.doGet({parameter:{}});assert.equal(page.file,'Index','plain link still opens the game');
console.log('page: student blocked, owner gets dashboard, game link unchanged');
// menu items lock students out but allow a co-teacher editor
E.email='student.one@x';assert.throws(()=>E.makeBackupCodes());assert.throws(()=>E.turnRadioOn());assert.throws(()=>E.updateReports());assert.throws(()=>E.setupTabs());
E.email='coteacher@x';E.turnRadioOff();console.log('menu: student blocked, co-teacher allowed');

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
let rep=E.dashReports();const p2=rep.overview.find(o=>o.period==='2');assert.equal(p2.pct,50);assert.equal(p2.flags[0][1],1);assert.equal(p2.played,1);
assert(rep.teks.some(t=>t.teks==='(no TEKS)'));assert.equal(rep.goals.length,2);
let sr=E.dashStudentReport('avery.example@x');assert(sr.ok);assert.equal(sr.answered,3);assert.equal(sr.pct,50);assert.equal(sr.guesses,1);assert.equal(sr.best,'Hard');assert.equal(sr.goals.length,2);
assert(!E.dashStudentReport('nobody@x').ok);
console.log('reports: overview, TEKS by period, goals, student report ok');
console.log('ALL DASHBOARD SERVER TESTS PASSED');
