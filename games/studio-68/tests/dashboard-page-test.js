// Teacher dashboard page in headless Chrome, wired to Code.gs running on the fake Sheet (gasmock).
// Fake names only. Screenshots go to /tmp/dash-shots (never into the repo).
const {chromium}=require('/opt/npm-tools/node_modules/playwright');
const {makeEnv}=require('./gasmock');const assert=require('assert');const path=require('path'),fs=require('fs');
const SHOTS='/tmp/dash-shots';fs.mkdirSync(SHOTS,{recursive:true});
const E=makeEnv({code:path.join(__dirname,'../apps-script/Code.gs'),email:'teacher@x',owner:'teacher@x'});
E.setupTabs();
E.dashSaveRoster({adds:[{email:'avery.example@x',name:'Avery Example',period:'1',ra:true},{email:'jordan.sample@x',name:'Jordan Sample',period:'1'},{email:'casey.demo@x',name:'Casey Demo',period:'5',et:true}]});
E.email='avery.example@x';E.logAnswers([{question:'Q1',teks:'113.41(c)(8)(A)',result:'Right',difficulty:'Medium'},{question:'Q2',teks:'113.41(c)(8)(A)',result:'Wrong',difficulty:'Easy'},{question:'Q3',teks:'',result:'Wrong',guess:true}]);
E.email='teacher@x';
const page_url='file://'+path.join(__dirname,'../dashboard/index.html');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 async function open(asWho){
  const p=await b.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__gas',(fn,args)=>{E.email=asWho;try{return {ok:true,v:JSON.parse(JSON.stringify(E[fn](...args)??null))}}catch(e){return {ok:false,m:e.message}}});
  await p.addInitScript(()=>{const mk=(ok,bad)=>new Proxy({},{get:(t,k)=>k==='withSuccessHandler'?(f=>mk(f,bad)):k==='withFailureHandler'?(f=>mk(ok,f)):(...a)=>{window.__gas(k,a).then(r=>{setTimeout(()=>r.ok?ok&&ok(r.v):bad&&bad(new Error(r.m)),20)})}});window.google={script:{run:mk(null,null)}};});
  await p.goto(page_url);return {p,errs};
 }
 // 1. a student opening the page file gets the error on screen, never the data
 let {p,errs}=await open('student.one@x');
 await p.waitForSelector('#bootErr:not(.hidden)');const msg=await p.textContent('#bootErr');assert(/Only a teacher on this game/.test(msg),msg);
 assert(await p.isHidden('#app'));console.log('student: page shows teacher-only error, no data');await p.close();

 // 2. owner
 ({p,errs}=await open('teacher@x'));
 await p.waitForSelector('#app:not(.hidden)');await p.screenshot({path:SHOTS+'/0-games.png',fullPage:true});await p.click('[data-tab=roster]');await p.screenshot({path:SHOTS+'/1-roster.png',fullPage:true});
 assert.equal(await p.locator('#rosterTable tbody tr').count(),3);
 // edit a name and a checkbox -> yellow + save bar -> save
 await p.fill('#rosterTable tbody tr:nth-child(1) input[data-k=name]','Avery Q. Example');
 await p.click('#rosterTable tbody tr:nth-child(2) input[data-k=rc]');
 assert(await p.isVisible('#saveBar'));assert.equal(await p.textContent('#saveCount'),'2 unsaved changes');
 assert.equal(await p.locator('td.changed').count(),2);
 // leaving the tab warns
 await p.click('[data-tab=sets]');await p.waitForSelector('#modalBack[style*=flex]');assert(/unsaved changes/.test(await p.textContent('#modal')));
 await p.click('#modal >> text=Save and go');await p.waitForSelector('#tab-sets:not(.hidden)');await p.waitForTimeout(150);
 assert.equal(E.sheets.Roster.data[1][1],'Avery Q. Example');assert.equal(E.sheets.Roster.data[2][5],'Yes');assert(await p.isHidden('#saveBar'));
 console.log('roster: edit, yellow cells, leave warning, save to Sheet ok');
 // add student via modal, then save
 await p.click('[data-tab=roster]');await p.click('text=+ Add a student');await p.fill('#nName','Riley Testcase');await p.fill('#nEmail','riley.testcase@x.org');await p.fill('#nPer','7');await p.click('#modal >> text=Add to the list');
 await p.click('#saveBtn');await p.waitForTimeout(200);assert.equal(E.sheets.Roster.getLastRow(),5);assert(String(E.sheets.Roster.data[4][7]).length===6);
 // remove with confirm
 await p.click('[data-p="7"]');await p.click('#rosterTable >> text=Remove');await p.click('#modal button.danger');await p.waitForTimeout(200);assert.equal(E.sheets.Roster.getLastRow(),4);
 await p.click('[data-p="All"]');await p.click('text=Print code cards');assert.equal(await p.locator('#cards .card').count(),3);
 console.log('roster: add, remove with confirm, code cards ok');

 // 3. sets
 await p.click('[data-tab=sets]');await p.waitForSelector('#qTable tbody tr textarea');
 assert.equal(await p.locator('#qTable tbody tr').count(),16);assert(/16 questions need a TEKS/.test(await p.textContent('#tekWarn')));
 await p.fill('#qTable tbody tr:nth-child(1) input[data-j="7"]','113.41(c)(8)(C)');await p.click('#qTable tbody tr:nth-child(2) >> text=Delete');await p.click('#modal button.danger');
 assert.equal(await p.textContent('#saveCount'),'2 unsaved changes');
 await p.click('text=+ Add a question');await p.fill('#qTable tbody tr:last-child textarea','New Q?');await p.fill('#qTable tbody tr:last-child input[data-j="1"]','Yes');await p.fill('#qTable tbody tr:last-child input[data-j="2"]','No');await p.fill('#qTable tbody tr:last-child input[data-j="3"]','Maybe');
 await p.screenshot({path:SHOTS+'/2-sets.png',fullPage:true});
 await p.click('#saveBtn');await p.waitForTimeout(250);
 const tab=E.sheets['Sample Vietnam Era'];assert.equal(tab.getLastRow()-1,16);assert.equal(tab.data[1][7],'113.41(c)(8)(C)');assert.equal(tab.data[16][0],'New Q?');
 console.log('sets: TEKS edit, delete, add, save to Sheet ok');
 // undo
 await p.fill('#qTable tbody tr:nth-child(1) textarea','oops');await p.click('text=Undo changes');assert(await p.isHidden('#saveBar'));
 // new set, open guard, import
 await p.click('text=+ New set');await p.fill('#nsName','Unit 7 Review');await p.click('#modal >> text=Make the set');await p.waitForTimeout(250);
 assert(E.sheets['Unit 7 Review']);await p.click('#openSwitch');assert(/Add questions first/.test(await p.textContent('#modal')));await p.click('#modal >> text=OK');
 await p.click('text=Import a set');await p.fill('#impName','Great Depression');
 await p.fill('#impBox','Question\tCorrect answer\tWrong answer 1\tWrong answer 2\tWrong answer 3\tWrong answer 4\tResource tag\tTEKS\nWhat was the Dust Bowl?\tDust storms\tFlood\tStock term\tNew Deal\t\tReading\t113.41(c)(6)(D)\nWhat did the FDIC do?\tInsured deposits\tBuilt dams\tPaid farmers\t\t\t\t\nWho started the New Deal?\t\tHoover\tTruman');
 await p.dispatchEvent('#impBox','input');assert(/3 questions found/.test(await p.textContent('#impPrev')));assert.equal(await p.textContent('#impGo'),'Add this set (2 questions)');
 await p.screenshot({path:SHOTS+'/3-import.png'});
 await p.click('#impGo');await p.waitForTimeout(300);assert.equal(E.sheets['Great Depression'].getLastRow()-1,2);
 await p.click('#openSwitch');await p.waitForTimeout(150);assert.equal(E.readSets_().length,2);
 await p.click('text=Delete this set');assert(await p.isDisabled('#delGo'));await p.fill('#delType','delete');await p.click('#delGo');await p.waitForTimeout(200);assert(!E.sheets['Great Depression']);
 console.log('sets: new set, empty-set open guard, import with preview, open, delete with DELETE ok');

 // 4. reports
 await p.click('[data-tab=reports]');await p.waitForSelector('#r-overview .kpi');
 assert(/Period 1/.test(await p.textContent('#r-overview')));assert(/Jordan Sample/.test(await p.textContent('#r-overview')));
 await p.screenshot({path:SHOTS+'/4-overview.png',fullPage:true});
 await p.click('[data-r=teks]');assert(/\(no TEKS\)/.test(await p.textContent('#r-teks')));
 await p.click('[data-r=goals]');await p.click('#r-goals >> text=+ Add a goal TEKS');await p.selectOption('#gWho','avery.example@x');await p.fill('#gTeks','113.41(c)(8)(A)');await p.click('#modal button.main');await p.waitForTimeout(300);
 assert(/113.41\(c\)\(8\)\(A\)/.test(await p.textContent('#r-goals')));
 await p.click('#r-goals >> text=Student Report');await p.waitForSelector('#printArea .sr');assert(/Avery Q. Example/.test(await p.textContent('#printArea')));
 await p.screenshot({path:SHOTS+'/5-student.png',fullPage:true});
 await p.emulateMedia({media:'print'});const pdf=await p.pdf({format:'Letter'});const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;assert.equal(pages,1,'student report prints on one page, got '+pages);await p.emulateMedia({media:'screen'});
 console.log('reports: overview, TEKS (no TEKS row), add goal, student report, one-page print ok');

 // 5. settings + links + guide
 await p.click('[data-tab=settings]');await p.click('#radioSwitch');await p.waitForTimeout(150);assert(E.radioOpen_());
 await p.fill('#dStart','2026-11-01');await p.click('text=Save dates');await p.waitForTimeout(150);assert(/to today/.test(E.reportDates_().label));
 await p.click('text=Start a new season...');assert(await p.isDisabled('#nsGo'));await p.fill('#nsWord','new season');await p.click('#nsGo');await p.waitForTimeout(150);
 await p.click('text=See and hide shared songs');await p.waitForSelector('#radioListBody .empty');
 await p.click('[data-tab=links]');assert(/exec\?test=1/.test(await p.inputValue('#lTest')));assert(/exec\?teacher=1/.test(await p.inputValue('#lDash')));
 await p.click('[data-tab=guide]');assert.equal(await p.locator('#toc button').count(),8,'owner guide has 8 sections');
 for(let i=1;i<=8;i++){await p.click(`#toc button:nth-of-type(${i})`);assert((await p.textContent('#guideBody')).length>400,'guide '+i);}
 assert(!/Make a copy/.test(await p.evaluate(()=>GUIDE.map(g=>g[2]).join(' '))),'no copy-the-Sheet steps left');
 await p.screenshot({path:SHOTS+'/6-guide.png',fullPage:true});
 console.log('settings, links, guide ok');

 // 6. owner: Teachers tab, Teacher column on Roster, Teacher filter on Reports
 await p.click('[data-tab=teachers]');assert(await p.isVisible('#teachersEmpty'));
 await p.click('text=+ Add a teacher');await p.fill('#teachersTable tbody tr:nth-child(1) input[data-k=name]','Ms. Lopez');await p.fill('#teachersTable tbody tr:nth-child(1) input[data-k=email]','Lopez@x.org');
 await p.click('text=+ Add a teacher');await p.fill('#teachersTable tbody tr:nth-child(2) input[data-k=name]','Mr. Reed');await p.fill('#teachersTable tbody tr:nth-child(2) input[data-k=email]','reed@x.org');
 assert(await p.isVisible('#saveBar'));await p.screenshot({path:SHOTS+'/7-teachers.png',fullPage:true});
 await p.click('#saveBtn');await p.waitForTimeout(250);assert.deepEqual(E.readTeachers_().map(t=>t.email),['lopez@x.org','reed@x.org']);assert(await p.isHidden('#saveBar'));
 // bad row refused
 await p.click('text=+ Add a teacher');await p.fill('#teachersTable tbody tr:nth-child(3) input[data-k=name]','No Email');await p.click('#saveBtn');await p.waitForSelector('#modalBack[style*=flex]');
 assert(/not saved/.test(await p.textContent('#modal')));await p.click('#modal >> text=OK');await p.click('text=Undo changes');assert.equal(E.readTeachers_().length,2);
 await p.click('[data-tab=roster]');assert(await p.isVisible('#rosterTable th:has-text("Teacher")'));
 await p.selectOption('#rosterTable tbody tr:has(input[value="avery.example@x"]) select[data-k=teacher]','Ms. Lopez');
 await p.selectOption('#rosterTable tbody tr:has(input[value="jordan.sample@x"]) select[data-k=teacher]','Ms. Lopez');
 await p.selectOption('#rosterTable tbody tr:has(input[value="casey.demo@x"]) select[data-k=teacher]','Mr. Reed');
 assert.equal(await p.textContent('#saveCount'),'3 unsaved changes');await p.click('#saveBtn');await p.waitForTimeout(250);
 assert.equal(E.readRoster_()['avery.example@x'].teacher,'Ms. Lopez');assert.equal(E.readRoster_()['casey.demo@x'].teacher,'Mr. Reed');
 await p.selectOption('#rosterTeacher','Mr. Reed');assert.equal(await p.locator('#rosterTable tbody tr').count(),1);
 await p.selectOption('#rosterTeacher','');assert.equal(await p.locator('#rosterTable tbody tr').count(),3);
 await p.screenshot({path:SHOTS+'/8-roster-teachers.png',fullPage:true});
 await p.click('[data-tab=reports]');await p.click('text=Refresh');await p.waitForTimeout(300);
 assert(/Ms. Lopez, Period 1/.test(await p.textContent('#r-overview'))&&/Mr. Reed, Period 5/.test(await p.textContent('#r-overview')));
 await p.selectOption('#repTeacher','Mr. Reed');await p.waitForTimeout(300);const ro=await p.textContent('#r-overview');assert(/Period 5/.test(ro)&&!/Period 1/.test(ro)&&!/Lopez/.test(ro),'Teacher filter on reports');
 await p.screenshot({path:SHOTS+'/9-reports-filter.png',fullPage:true});
 console.log('owner: Teachers list saved (bad row refused), Teacher column on Roster, Roster and Reports Teacher filters ok');
 // dropdown names readable (dark text on light list), Game link saves and feeds the Links tab
 const optColors=await p.$$eval('#rosterTeacher option, #rosterTable select option, #repTeacher option',os=>os.map(o=>{const c=getComputedStyle(o);return c.color+'|'+c.backgroundColor;}));
 assert(optColors.length>3&&optColors.every(c=>c==='rgb(34, 34, 34)|rgb(255, 255, 255)'),'dropdown options readable: '+[...new Set(optColors)]);
 await p.click('[data-tab=settings]');assert(await p.isVisible('#gameLinkPanel'));
 await p.fill('#gameLink','https://script.google.com/a/brazosportisd.net/macros/s/AKfycTEST/exec?teacher=1');await p.click('text=Save link');await p.waitForTimeout(200);
 assert.equal(await p.inputValue('#gameLink'),'https://script.google.com/a/macros/brazosportisd.net/s/AKfycTEST/exec');
 await p.click('[data-tab=links]');assert.equal(await p.inputValue('#lDash'),'https://script.google.com/a/macros/brazosportisd.net/s/AKfycTEST/exec?teacher=1');
 await p.screenshot({path:SHOTS+'/13-game-link.png'});
 console.log('owner: dropdown names readable, Game link saved and fixed, Links tab uses it');
 assert.deepEqual(errs,[],'page errors: '+errs.join('; '));

 // 7. a teacher (Ms. Lopez): same page, only her students, owner tabs gone
 const T=await open('lopez@x.org');const tp=T.p;
 await tp.waitForSelector('#app:not(.hidden)');
 assert.deepEqual(await tp.$$eval('#tabs button',bs=>bs.map(b=>b.dataset.tab)),['games','alltime','roster','reports','links','guide'],'teacher tabs');
 await tp.click('[data-tab=roster]');
 assert(/Signed in as teacher: Ms. Lopez/.test(await tp.textContent('header')));
 assert.equal(await tp.locator('#rosterTable tbody tr').count(),2,'two Lopez students');assert(!/Casey/.test(await tp.textContent('#rosterTable')));
 assert(await tp.isHidden('#rosterTable th:has-text("Teacher")'));assert(await tp.isHidden('#rosterTeacher'));
 await tp.screenshot({path:SHOTS+'/10-teacher-roster.png',fullPage:true});
 await tp.click('#rosterTable tbody tr:nth-child(1) input[data-k=et]');await tp.click('#saveBtn');await tp.waitForTimeout(250);
 await tp.click('text=+ Add a student');assert(await tp.isHidden('#nTeacher').catch(()=>true));await tp.fill('#nName','Sam Newkid');await tp.fill('#nEmail','sam.newkid@x.org');await tp.fill('#nPer','2');await tp.click('#modal >> text=Add to the list');
 await tp.click('#saveBtn');await tp.waitForTimeout(250);assert.equal(E.readRoster_()['sam.newkid@x.org'].teacher,'Ms. Lopez','teacher\'s new student gets her name');
 await tp.click('[data-tab=reports]');await tp.waitForSelector('#r-overview .kpi');const tr=await tp.textContent('#r-overview');
 assert(/Period 1/.test(tr)&&!/Period 5/.test(tr)&&!/Casey/.test(tr),'teacher reports only hers');assert(await tp.isHidden('#repTeacher'));
 await tp.click('[data-r=student]');await tp.waitForSelector('#printArea .sr');assert.equal(await tp.locator('#srPick option').count(),3);assert(/Teacher:/.test(await tp.textContent('#printArea')));
 await tp.screenshot({path:SHOTS+'/11-teacher-report.png',fullPage:true});
 await tp.click('[data-tab=links]');assert.equal(await tp.locator('#linksBody input').count(),2,'student link and dashboard link only');assert(!/test=1/.test(await tp.textContent('#linksBody')+await tp.inputValue('#lStudent')));
 await tp.click('[data-tab=guide]');assert.equal(await tp.locator('#toc button').count(),5,'teacher guide sections');assert(/Getting started/.test(await tp.textContent('#guideBody')));
 const tg=await tp.textContent('#toc');assert(!/owner only/.test(tg));
 await tp.screenshot({path:SHOTS+'/12-teacher-guide.png',fullPage:true});
 assert.deepEqual(T.errs,[],'teacher page errors: '+T.errs.join('; '));
 console.log('teacher: 4 tabs, only her students, add keeps her name, reports filtered, 2 links, 5 guide sections ok');
 await tp.close();
 // narrow screen check
 await p.setViewportSize({width:400,height:800});await p.click('[data-tab=roster]');const w=await p.evaluate(()=>document.documentElement.scrollWidth);assert(w<=410,'no sideways scroll at 400px, got '+w);
 console.log('ALL DASHBOARD PAGE TESTS PASSED');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
