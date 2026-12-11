// Review Game Hub (Code.gs Build 4.5, Dashboard 3): Games tab, All-Time Results, Links from the game list.
// Runs the built dashboard page in jsdom, wired to Code.gs on the fake Sheet (gasmock). Fake names only. Needs jsdom.
const {JSDOM,VirtualConsole}=require(process.env.JSDOM||'jsdom');const fs=require('fs'),path=require('path');
const {makeEnv}=require('./gasmock');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CODE=path.join(__dirname,'../apps-script/Code.gs');
const PAGE=fs.readFileSync(path.join(__dirname,'../dashboard/index.html'),'utf8');
const URL='https://script.google.com/a/macros/school.example/s/ABC123/exec';
const E=makeEnv({code:CODE,email:'owner@x',owner:'owner@x',editors:['owner@x']});
E.setupTabs();E.PropertiesService.getScriptProperties().setProperty('WEB_APP_URL',URL);
E.dashSaveTeachers([{orig:'',name:'Ms. Rivera',email:'rivera@school.example'},{orig:'',name:'Mr. Cole',email:'cole@school.example'}]);
E.dashSaveRoster({adds:[
 {email:'avery.example@x',name:'Avery Example',period:'1',teacher:'Ms. Rivera'},
 {email:'jordan.sample@x',name:'Jordan Sample',period:'1',teacher:'Ms. Rivera'},
 {email:'casey.test@x',name:'Casey Test',period:'3',teacher:'Mr. Cole'},
 {email:'riley.none@x',name:'Riley None',period:'3',teacher:'Mr. Cole'}]});
// answers: two reviews, two games, three days; one guess; one student not on the Roster; one old review name
const day=d=>new Date('2026-12-0'+d+'T15:00:00Z').getTime();
function play(email,set,event,d,list){E.email=email;E.logAnswers(list.map(([res,guess],k)=>({time:day(d)+k,email,set,tab:set,difficulty:'Medium',question:'Q'+k,teks:'113.41(d)(8)(A)',result:res,guess:!!guess,event})));}
play('avery.example@x','Unit 5 Review','',1,[['Right'],['Right'],['Wrong'],['Right']]);
play('avery.example@x','Unit 6 Review','Hold the Keep',3,[['Right'],['Wrong']]);
play('jordan.sample@x','Unit 5 Review','Hold the Keep',2,[['Wrong'],['Wrong',1],['Right']]);
play('casey.test@x','Unit 6 Review','',4,[['Right'],['Right']]);
play('casey.test@x','Old Unit 2','',1,[['Right']]);
play('stray.student@x','Unit 5 Review','',2,[['Right']]);
E.email='owner@x';
E.dashNewSet('Unit 5 Review',[['Q','A','W1','W2','','','','113.41(d)(8)(A)']]);E.dashNewSet('Unit 6 Review',[['Q','A','W1','W2','','','','113.41(d)(8)(A)']]);
E.dashSetDates('2026-12-04','2026-12-04');   // report dates must not change All-Time Results

// 1. server: dashHub
let h=E.dashHub();
const si=n=>h.sets.indexOf(n),gi=id=>h.games.findIndex(g=>g.id===id),st=em=>h.students.findIndex(s=>s.email===em);
ok(h.ok&&si('Unit 5 Review')<si('Unit 6 Review')&&si('Unit 6 Review')<si('Old Unit 2')&&h.sets[h.sets.length-1]==='Old Unit 2'&&h.oldSets===1,'reviews: Sets tab order first, then older names: '+h.sets.join(' | '));
ok(h.games[0].id==='studio'&&h.games[1].id==='keep','games come from the built-in list when GitHub cannot be reached');
const ans=(em,f)=>h.rows.filter(r=>r[0]===st(em)&&(!f||f(r))).reduce((a,r)=>a+r[4],0);
ok(ans('avery.example@x')===6&&ans('avery.example@x',r=>r[2]===gi('keep'))===2&&ans('avery.example@x',r=>r[1]===si('Unit 5 Review'))===4,'Avery: 6 answers, 2 in Hold the Keep, 4 in Unit 5 (all dates, report dates ignored)');
const jr=h.rows.filter(r=>r[0]===st('jordan.sample@x'));ok(jr.reduce((a,r)=>a+r[7],0)===1&&jr.reduce((a,r)=>a+r[5],0)===2,'guess-flagged answers counted apart and left out of scored');
ok(st('stray.student@x')>=0&&!h.students[st('stray.student@x')].onRoster,'owner also sees a student not on the Roster');
ok(st('riley.none@x')>=0&&!h.rows.some(r=>r[0]===st('riley.none@x')),'Roster students who never played are listed with no rows');
E.email='rivera@school.example';let hr=E.dashHub();
ok(hr.students.length===2&&hr.students.every(s=>s.teacher==='Ms. Rivera')&&!hr.rows.some(r=>!['avery.example@x','jordan.sample@x'].includes(hr.students[r[0]].email)),'a teacher gets only their own students');
E.email='casey.test@x';let threw=false;try{E.dashHub()}catch(e){threw=/Only a teacher/.test(e.message)}ok(threw,'a student cannot read the hub');
E.email='owner@x';
const L=E.dashLoad();ok(L.games&&L.games.length===2&&L.games[0].plainLink&&!L.games[1].plainLink,'dashLoad sends the game list');

// 2. the page
function open(who,opts){
 opts=opts||{};
 const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));
 const dom=new JSDOM(PAGE,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  function runner(s,f){return new Proxy({},{get(_,k){if(k==='withSuccessHandler')return x=>runner(x,f);if(k==='withFailureHandler')return x=>runner(s,x);
   return(...a)=>{setTimeout(()=>{E.email=who;let r;try{if(opts.old&&k==='dashHub')throw new Error('Script function not found: dashHub');if(opts.apply&&k==='dashHub')throw new TypeError("Cannot read properties of undefined (reading 'apply')");r=JSON.parse(JSON.stringify(E[k](...JSON.parse(JSON.stringify(a)))??null));if(opts.v44&&k==='dashLoad'&&r)r.version='Build 4.4';}catch(e){f&&f(e);return;}s&&s(r);},5);};}});}
  w.google={script:{run:runner(null,null)}};w.print=()=>{};w.scrollTo=()=>{};
 }});
 return {w:dom.window,d:dom.window.document,errs};
}
const txt=(d,sel)=>d.querySelector(sel)?d.querySelector(sel).textContent:'';
const rowsOf=(d,root)=>[...d.querySelectorAll(root+' table.hubTable tbody tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim()));
(async()=>{
 let {w,d,errs}=open('owner@x');await sleep(400);
 ok(/Review Game Hub/.test(txt(d,'header h1'))&&/Dashboard 3/.test(txt(d,'#verLine')),'header says Review Game Hub');
 ok(!d.getElementById('tab-games').classList.contains('hidden')&&d.getElementById('tab-roster').classList.contains('hidden')&&d.querySelector('#tabs button.on').dataset.tab==='games','the Games tab is the home tab');
 const cards=[...d.querySelectorAll('#hubGamesBody .gameCard')];
 ok(cards.length===2&&/Studio 68/.test(cards[0].textContent)&&/Hold the Keep/.test(cards[1].textContent),'one card per game');
 ok(/^3students played/.test(cards[0].querySelector('.gstats').textContent)&&/^2students played/.test(cards[1].querySelector('.gstats').textContent),'cards count students per game (Studio 68: 3 incl. the student not on the Roster; Hold the Keep: 2)');
 ok(d.getElementById('hPick').value===URL+'?game=pick','hub home has the one link for every game');
 ok(cards[1].querySelector('button').dataset.u===URL+'?game=keep','Copy student link on the Hold the Keep card');
 let R=rowsOf(d,'#hubGamesBody');const head=[...d.querySelectorAll('#hubGamesBody table.hubTable th')].map(t=>t.textContent);
 ok(head.join('|')==='Student|Class|Studio 68|Hold the Keep|All games|Last played','who-is-playing-what columns: '+head.join('|'));
 const av=R.find(r=>r[0]==='Avery Example');ok(av&&av[2]==='4 (last 12/1/2026)'&&av[3]==='2 (last 12/3/2026)'&&av[4]==='6'&&av[1]==='Ms. Rivera, Period 1','Avery: 4 in Studio 68, 2 in Hold the Keep: '+JSON.stringify(av));
 ok(/Not played any game yet:.*Riley None/.test(txt(d,'#hubGamesBody')),'students who have not played are listed');
 // class filter on the Games tab
 let sel=d.getElementById('gfClass');sel.value='t:Mr. Cole';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(30);
 R=rowsOf(d,'#hubGamesBody');ok(R.length===1&&R[0][0]==='Casey Test','class filter: All of Mr. Cole\'s classes');
 sel=d.getElementById('gfClass');sel.value='';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(30);

 // All-Time Results
 d.querySelector('[data-tab=alltime]').click();await sleep(30);
 ok(!d.getElementById('tab-alltime').classList.contains('hidden'),'All-Time Results tab opens');
 R=rowsOf(d,'#hubResultsBody');let av2=R.find(r=>r[0]==='Avery Example');
 ok(av2&&av2[2]==='2'&&av2[3]==='6'&&/67%/.test(av2[4])&&av2[6]==='2'&&av2[7]==='12/3/2026'&&av2[8]==='Studio 68, Hold the Keep','combined: Avery 2 reviews, 6 answers, 67%, 2 days, both games: '+JSON.stringify(av2));
 let jo=R.find(r=>r[0]==='Jordan Sample');ok(jo&&/50%/.test(jo[4])&&jo[5]==='1','guess left out of % correct (1 of 2 = 50%), 1 guess-flagged');
 ok(R.some(r=>r[0]==='Riley None'&&r[8]==='Not played yet'),'Roster students who have not played show as Not played yet');
 ok(/4 of 4/.test(txt(d,'#hubResultsBody .kpis'))===false&&/3 of 4/.test(txt(d,'#hubResultsBody .kpis')),'3 of 4 Roster students played');
 // one review
 sel=d.getElementById('hfSet');sel.value=String([...sel.options].findIndex(o=>o.textContent==='Unit 5 Review')-1);sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(30);
 R=rowsOf(d,'#hubResultsBody');av2=R.find(r=>r[0]==='Avery Example');
 ok(/Unit 5 Review/.test(txt(d,'#hubResultsBody h2:not(:first-child), #hubResultsBody .panel:nth-child(2) h2'))&&av2&&av2[3]==='4'&&/75%/.test(av2[4]),'single review: Avery 4 answers, 75% in Unit 5');
 ok(!R.some(r=>r[0]==='Casey Test'&&r[3]!=='0'),'single review: Casey has no Unit 5 answers');
 ok([...sel.options].some(o=>o.textContent==='Old Unit 2 (older review)'),'older review names are still in the Review list');
 // game filter
 sel=d.getElementById('hfSet');sel.value='';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(30);
 sel=d.getElementById('hfGame');sel.value=String([...sel.options].findIndex(o=>o.textContent==='Hold the Keep')-1);sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(30);
 R=rowsOf(d,'#hubResultsBody');av2=R.find(r=>r[0]==='Avery Example');ok(av2&&av2[3]==='2'&&av2[8]==='Hold the Keep','game filter: Avery has 2 Hold the Keep answers');
 sel=d.getElementById('hfGame');sel.value='';sel.dispatchEvent(new w.Event('change',{bubbles:true}));await sleep(30);
 // review by review
 d.querySelector('#hubResultsBody [data-view=review]').click();await sleep(30);
 const mh=[...d.querySelectorAll('#hubResultsBody table.hubTable th')].map(t=>t.textContent);
 ok(mh.join('|')==='Student|Class|Unit 5 Review|Unit 6 Review|Old Unit 2|All reviews','review by review: one column per review: '+mh.join('|'));
 R=rowsOf(d,'#hubResultsBody');av2=R.find(r=>r[0]==='Avery Example');ok(av2&&/75%/.test(av2[2])&&/50%/.test(av2[3])&&/not played/.test(av2[4]),'review by review: Avery 75% Unit 5, 50% Unit 6, did not play Old Unit 2');
 // copy table
 ok(w.HUBTABLE.head[2]==='Unit 5 Review'&&w.HUBTABLE.rows.some(r=>r[0]==='Avery Example'&&r[2]==='75% (4)'),'Copy table copies what is on screen as plain text');
 // links from the game list
 d.querySelector('[data-tab=links]').click();await sleep(30);
 ok(d.getElementById('lPick').value===URL+'?game=pick'&&d.getElementById('lStudent').value===URL&&d.getElementById('lKeep').value===URL+'?game=keep','Links: one link for every game, then each game');
 ok(d.getElementById('lPickTest').value===URL+'?game=pick&test=1'&&d.getElementById('lTest').value===URL+'?test=1'&&d.getElementById('lKeepTest').value===URL+'?game=keep&test=1'&&d.getElementById('lDash').value===URL+'?teacher=1','owner test links and hub link');
 // other tabs still there
 d.querySelector('[data-tab=roster]').click();await sleep(30);ok(d.querySelectorAll('#rosterTable tbody tr').length===4,'Roster tab still works');
 d.querySelector('[data-tab=reports]').click();await sleep(80);ok(/Class Overview/.test(txt(d,'#r-overview')),'Reports tab still works');
 ok(errs.length===0,'no page errors (owner) '+JSON.stringify(errs));w.close();

 // teacher view
 ({w,d,errs}=open('rivera@school.example'));await sleep(400);
 R=rowsOf(d,'#hubGamesBody');ok(R.length===2&&R.every(r=>/Period 1/.test(r[1])&&!/Rivera/.test(r[1])),'teacher: only their 2 students, labeled by period');
 d.querySelector('[data-tab=links]').click();await sleep(30);ok(d.getElementById('lPick')&&!d.getElementById('lPickTest')&&!d.getElementById('lTest'),'teacher: no test links');
 ok(!d.querySelector('[data-tab=sets]')&&d.querySelector('[data-tab=alltime]'),'teacher: All-Time Results yes, Question Sets no');
 ok(errs.length===0,'no page errors (teacher) '+JSON.stringify(errs));w.close();

 // older Code.gs (no dashHub): clear message, rest of the page works
 ({w,d,errs}=open('owner@x',{old:true}));await sleep(400);
 ok(/needs Code.gs Build 4.5/.test(txt(d,'#hubGamesBody'))&&d.querySelectorAll('#hubGamesBody .gameCard').length===2,'older Code.gs: Games tab says to paste Build 4.5 and still shows the games');
 d.querySelector('[data-tab=roster]').click();await sleep(30);ok(d.querySelectorAll('#rosterTable tbody tr').length===4,'older Code.gs: Roster still works');
 ok(errs.length===0,'no page errors (older Code.gs) '+JSON.stringify(errs));w.close();

 // Code.gs Build 4.4 still deployed (page from main is newer): says to paste 4.5, never shows the raw error
 ({w,d,errs}=open('owner@x',{v44:true,apply:true}));await sleep(400);
 ok(/needs Code.gs Build 4.5/.test(txt(d,'#hubGamesBody'))&&!/apply/.test(txt(d,'#hubGamesBody')),'Build 4.4 deployed: Games tab says to paste Build 4.5');
 ok(/needs Code.gs Build 4.5/.test(txt(d,'#hubResultsBody')),'Build 4.4 deployed: All-Time Results says the same');
 ok(errs.length===0,'no page errors (Build 4.4) '+JSON.stringify(errs));w.close();

 // the Apps Script "reading 'apply'" error alone also counts as an old Code.gs
 ({w,d,errs}=open('owner@x',{apply:true}));await sleep(400);
 ok(/needs Code.gs Build 4.5/.test(txt(d,'#hubGamesBody')),"missing dashHub error (reading 'apply') reads as old Code.gs");
 w.close();
})();
