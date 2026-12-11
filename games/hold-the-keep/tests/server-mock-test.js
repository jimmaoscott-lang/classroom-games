// Server mode: the page inside the Studio 68 web app, with a fake google.script.run. Fake names only.
const {JSDOM,VirtualConsole}=require(process.env.JSDOM||'jsdom');const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'../game/index.html'),'utf8');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function run(startup,opts={}){
 const calls=[];const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));
 const server={
  getStartupData:()=>startup,
  getQuestions:tab=>({tab,error:'',questions:[1,2,3,4,5,6].map(i=>({q:'Sample question '+i+' from '+tab+'?',a:'Right '+i,w:['Wrong '+i+'a','Wrong '+i+'b',i===6?'':'Wrong '+i+'c'],w4:'Spare',tag:'',teks:i%2?'113.41(d)(8)(A)':''}))}),
  logAnswers:rows=>rows.length,
  registerStudent:(p,t)=>({ok:true,student:Object.assign({},startup.student,{period:String(p),teacher:t})})
 };
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  const fn=function(){return P};const P=new Proxy(fn,{get(t,k){if(k==='measureText')return()=>({width:10});if(k==='getImageData'||k==='createImageData')return()=>({data:new Uint8ClampedArray(16)});if(k===Symbol.toPrimitive)return()=>0;if(k==='canvas')return w.document.createElement('div');return P;},set(){return true},apply(){return P}});
  w.HTMLCanvasElement.prototype.getContext=function(){return P};
  function runner(s,f){return new Proxy({},{get(_,k){if(k==='withSuccessHandler')return h=>runner(h,f);if(k==='withFailureHandler')return h=>runner(s,h);return(...a)=>{calls.push({fn:k,args:JSON.parse(JSON.stringify(a))});setTimeout(()=>{try{s&&s(server[k](...a))}catch(e){f&&f(e)}},5);};}});}
  w.google={script:{run:runner(null,null)}};
 }});
 return {w:dom.window,d:dom.window.document,calls,errs};
}
(async()=>{
 // 1. student on the roster, two sets turned on
 let {w,d,calls,errs}=run({email:'pat.sample@x',student:{onRoster:true,name:'Pat Sample',period:'3',teacher:'Teacher A',reduced:false},sets:[{number:1,name:'Fall Semester Exam Review',questionTab:'Fall Semester Exam Review'},{number:2,name:'Cold War',questionTab:'Cold War'}],teachers:['Teacher A']});
 await sleep(300);
 ok(d.getElementById('nm').value==='Pat Sample','name filled from the roster');
 ok(d.querySelectorAll('#keepset option').length===3,'set menu lists both turned-on sets');
 d.getElementById('startbtn').click();await sleep(50);
 ok(!w.__game.S&&/Pick a question set/.test(d.getElementById('nmerr').textContent),'cannot start before picking a set');
 const sel=d.getElementById('keepset');sel.value='0';sel.dispatchEvent(new w.Event('change'));await sleep(200);
 ok(calls.some(c=>c.fn==='getQuestions'&&c.args[0]==='Fall Semester Exam Review'),'loads the picked set from the sheet');
 const QS=w.__game.QS;ok(QS.length===6&&QS[0].a.length===4&&QS[5].a.length===3,'questions loaded (4 choices, blank wrong answer skipped)');
 ok(QS[0].tag==='8A'&&QS[1].tag==='no TEKS','TEKS shown short in the report');
 ok(d.getElementById('keepreg').style.display==='none','no class picker for a student on the roster');
 d.getElementById('startbtn').click();await sleep(300);ok(!!w.__game.S,'game starts');
 const g=w.__game;
 for(let k=0;k<6;k++){g.S.qOpen=false;d.getElementById('qm').classList.remove('on');g.openQ(g.NODES[0]);const q=QS[g.S.cur.qi];const b=[...d.querySelectorAll('#qcard button.ch')];const r=b.find(x=>x.querySelector('span').textContent===q.a[0]);(k<3?b.find(x=>x!==r):r).click();}
 await sleep(100);
 let logged=calls.filter(c=>c.fn==='logAnswers').flatMap(c=>c.args[0]);
 ok(logged.length===4,'answers sent in small batches (last 2 held) ['+logged.length+']');
 g.S.qOpen=false;d.getElementById('qm').classList.remove('on');g.S.over=true;g.S.won=false;g.S.overT=0.05;await sleep(600);
 logged=calls.filter(c=>c.fn==='logAnswers').flatMap(c=>c.args[0]);
 ok(logged.length===6,'all 6 answers sent by the end of the game');
 const r0=logged[0];
 ok(r0.set==='Fall Semester Exam Review'&&r0.tab==='Fall Semester Exam Review'&&r0.event==='Hold the Keep'&&r0.difficulty==='Normal'&&/Sample question/.test(r0.question)&&['Right','Wrong'].includes(r0.result),'Results row has set, tab, difficulty, question, result and Event tag "Hold the Keep"');
 ok(logged.filter(x=>x.result==='Wrong').length===3&&logged.slice(0,3).every(x=>x.guess),'3 fast wrong answers in a row are flagged as guesses');
 ok(/Hold the Keep: Fall Semester Exam Review/.test(d.getElementById('report').value),'copy report still made');
 ok(errs.length===0,'no page errors '+JSON.stringify(errs));w.close();

 // 2. new student, not on the roster, one set, reduced choices
 ({w,d,calls,errs}=run({email:'new.kid@x',student:{onRoster:false,name:'',period:'',reduced:true},sets:[{number:1,name:'Fall Semester Exam Review',questionTab:'Fall Semester Exam Review'}],teachers:['Teacher A','Teacher B']}));
 await sleep(300);
 ok(w.__game.QS.length===6&&w.__game.QS[0].a.length===3,'only one set: loads by itself; Reduced choices gives 3 choices');
 ok(d.getElementById('keepreg').style.display===''&&d.querySelectorAll('#keepteacher option').length===4,'class picker shows teachers and "not listed"');
 d.getElementById('nm').value='New Kid';d.getElementById('startbtn').click();await sleep(50);
 ok(!w.__game.S&&/class period/.test(d.getElementById('nmerr').textContent),'must pick a class period first');
 d.getElementById('keepteacher').value='Teacher B';d.getElementById('keepperiod').value='5';d.getElementById('startbtn').click();await sleep(200);
 ok(calls.some(c=>c.fn==='registerStudent'&&c.args[0]==='5'&&c.args[1]==='Teacher B'),'saves the class to the Roster');
 ok(!!w.__game.S,'game starts after the class is saved');
 g.S=null;w.close();
 // 3. no sets turned on
 ({w,d,calls,errs}=run({email:'x@x',student:{onRoster:true,name:'A B',period:'1'},sets:[],teachers:[]}));await sleep(300);
 ok(/No question sets are turned on/.test(d.getElementById('keepmsg').textContent),'clear message when no set is turned on');
 d.getElementById('startbtn').click();await sleep(50);ok(!w.__game.S,'cannot start with no set');w.close();
})();
