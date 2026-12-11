// Hold the Keep inside the Studio 68 web app: Code.gs (on the in-memory Sheet from studio-68/tests/gasmock.js)
// serves the page for ?game=keep, the teacher imports and opens a set, a student plays it, and the answers
// land in the same Results tab the dashboard reports read. Fake names only. Needs jsdom.
const {JSDOM,VirtualConsole}=require(process.env.JSDOM||'jsdom');const fs=require('fs'),path=require('path');
const {makeEnv}=require('../../studio-68/tests/gasmock');
const CODE=path.join(__dirname,'../../studio-68/apps-script/Code.gs');
const PAGE=fs.readFileSync(path.join(__dirname,'../game/index.html'),'utf8');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const E=makeEnv({code:CODE,email:'teacher@x',owner:'teacher@x',editors:['teacher@x']});
E.setupTabs();
// 1. the link
let fetched=[];E.UrlFetchApp.fetch=url=>{fetched.push(url);return {getResponseCode:()=>200,getContentText:()=>/hold-the-keep/.test(url)?PAGE:'<html>'};};
E.email='pat.sample@x';
let page=E.doGet({parameter:{game:'keep'}});
ok(/HOLD_THE_KEEP_PAGE/.test(page.html)&&/\/live\/games\/hold-the-keep\/game\/index.html$/.test(fetched[0]),'?game=keep serves Hold the Keep from the live branch');
fetched=[];page=E.doGet({parameter:{game:'keep',test:'1'}});ok(/\/main\/games\/hold-the-keep/.test(fetched[0]),'?game=keep&test=1 uses the main branch');
E.UrlFetchApp.fetch=()=>({getResponseCode:()=>404,getContentText:()=>''});
page=E.doGet({parameter:{game:'keep'}});ok(/could not load/.test(page.html),'clear message if GitHub cannot be reached');
page=E.doGet({parameter:{}});ok(page.file==='Index'||/STUDIO68_PAGE/.test(page.html||''),'plain link still opens Studio 68');
// 2. teacher imports the Fall Semester Exam Review set and turns it on
E.email='teacher@x';
const rows=fs.readFileSync(path.join(__dirname,'../questions/fall-semester-exam-review-studio68.tsv'),'utf8').trim().split('\n').slice(1).map(l=>l.split('\t'));
const ns=E.dashNewSet('Fall Semester Exam Review',rows);ok(ns.ok,'set imported ('+rows.length+' rows)');
E.dashSetOpen(ns.tab,true);
const qs=E.getQuestions(ns.tab).questions;ok(qs.length===79,'all 79 questions read back from the sheet');
// 3. a student plays it
E.email='pat.sample@x';
const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));
const dom=new JSDOM(PAGE,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
 const fn=function(){return P};const P=new Proxy(fn,{get(t,k){if(k==='measureText')return()=>({width:10});if(k==='getImageData'||k==='createImageData')return()=>({data:new Uint8ClampedArray(16)});if(k===Symbol.toPrimitive)return()=>0;if(k==='canvas')return w.document.createElement('div');return P;},set(){return true},apply(){return P}});
 w.HTMLCanvasElement.prototype.getContext=function(){return P};
 function runner(s,f){return new Proxy({},{get(_,k){if(k==='withSuccessHandler')return h=>runner(h,f);if(k==='withFailureHandler')return h=>runner(s,h);
  return(...a)=>{const args=JSON.parse(JSON.stringify(a));setTimeout(()=>{let r;try{r=JSON.parse(JSON.stringify(E[k](...args)));}catch(e){f&&f(e);return;}s&&s(r);},5);};}});}
 w.google={script:{run:runner(null,null)}};
}});
const w=dom.window,d=w.document;
(async()=>{
 await sleep(400);
 ok(d.getElementById('keepreg').style.display==='','new student is asked for a class');
 const opts=[...d.querySelectorAll('#keepset option')].map(o=>o.textContent);
 ok(opts.includes('Sample: Vietnam Era')&&opts.includes('Fall Semester Exam Review'),'student sees both open sets: '+opts.join(' | '));
 const sel=d.getElementById('keepset');sel.value=String(w.KEEP.sets.findIndex(x=>x.name==='Fall Semester Exam Review'));sel.dispatchEvent(new w.Event('change'));await sleep(300);
 ok(w.__game.QS.length===79&&w.KEEP.ready&&w.__game.QS[0].teks==='113.41(d)(8)(A)','picked set loads from the sheet: 79 questions with TEKS');
 d.getElementById('nm').value='Pat Sample';d.getElementById('keepperiod').value='2';d.getElementById('startbtn').click();await sleep(300);
 ok(!!w.__game.S,'game starts '+d.getElementById('nmerr').textContent);
 const roster=E.sheets.Roster.data.find(r=>r&&r[0]==='pat.sample@x');ok(roster&&String(roster[2])==='2','student added to the Roster in period 2');
 const g=w.__game;
 for(let k=0;k<10;k++){g.S.qOpen=false;d.getElementById('qm').classList.remove('on');g.openQ(g.NODES[0]);const q=g.QS[g.S.cur.qi];const b=[...d.querySelectorAll('#qcard button.ch')];const r=b.find(x=>x.querySelector('span').textContent===q.a[0]);(k%4===0?b.find(x=>x!==r):r).click();}
 g.S.qOpen=false;d.getElementById('qm').classList.remove('on');g.S.over=true;g.S.won=false;g.S.overT=0.05;await sleep(800);
 const res=E.sheets.Results.data.slice(1).filter(r=>r&&r[1]==='pat.sample@x');
 ok(res.length===10,'10 answers in the Results tab ['+res.length+']');
 ok(res.every(r=>r[3]==='Fall Semester Exam Review'&&r[11]==='Hold the Keep'&&String(r[2])==='2'),'rows carry set name, class period and Event tag "Hold the Keep"');
 ok(res.some(r=>/^113\.41\(d\)/.test(r[7]))&&res.filter(r=>r[8]==='Wrong').length===3,'TEKS codes and Right/Wrong recorded');
 ok(/^Hold the Keep: Fall Semester Exam Review/.test(d.getElementById('report').value),'copy report names the set');
 ok(errs.length===0,'no page errors '+JSON.stringify(errs));
 w.close();
})();
