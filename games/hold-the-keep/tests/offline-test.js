// Hold the Keep played on its own (artifact copy): every question, choice counts, marking, report with TEKS. Needs jsdom.
const {JSDOM,VirtualConsole}=require(process.env.JSDOM||'jsdom');const fs=require('fs');
const file=process.argv[2]||require('path').join(__dirname,'../game/index.html');
const html=fs.readFileSync(file,'utf8');
const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e).slice(0,200)));vc.on('error',e=>errs.push('console.error '+String(e).slice(0,200)));
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
 const fn=function(){return P};const P=new Proxy(fn,{get(t,k){if(k==='measureText')return()=>({width:10});if(k==='getImageData'||k==='createImageData')return()=>({data:new Uint8ClampedArray(16),width:2,height:2});if(k===Symbol.toPrimitive)return()=>0;if(k==='canvas')return w.document.createElement('div');return P;},set(){return true},apply(){return P}});
 w.HTMLCanvasElement.prototype.getContext=function(){return P};w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:,';
 w.matchMedia=w.matchMedia||(()=>({matches:false,addListener(){},addEventListener(){}}));
 w.speechSynthesis={speak(){},cancel(){},getVoices:()=>[]};
}});
const w=dom.window,d=w.document;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{
 await sleep(500);
 ok(d.title==='Hold the Keep: Fall Semester Exam Review','title: '+d.title);
 ok(/Fall Semester Exam Review/.test(d.querySelector('#start .sub').textContent),'start subtitle');
 ok(d.querySelectorAll('#start [data-exit]').length>=1,'Exit / Start over on start screen');
 d.getElementById('nm').value='Test Student';d.getElementById('startbtn').click();await sleep(400);
 const g=w.__game,QS=g.QS;ok(!!g.S,'game started');
 ok(QS.length===79,'79 questions loaded');
 ok(QS.every(q=>q.a.length>=3&&q.a.length<=4),'every question has 3 or 4 choices');
 const seen=new Set(),bad=[];let wrongs=0;
 for(let k=0;k<300&&seen.size<QS.length;k++){
  g.S.qOpen=false;d.getElementById('qm').classList.remove('on');
  g.openQ(g.NODES[0]);const qi=g.S.cur.qi,q=QS[qi];seen.add(qi);
  const btns=[...d.querySelectorAll('#qcard button.ch')];
  if(btns.length!==q.a.length)bad.push('count '+q.n);
  if(btns.map(x=>x.querySelector('i').textContent).join('')!=='ABCD'.slice(0,q.a.length))bad.push('labels '+q.n);
  if(d.querySelector('#qcard .qtext').textContent!==q.q)bad.push('qtext '+q.n);
  const right=btns.find(x=>x.querySelector('span').textContent===q.a[0]);if(!right){bad.push('noright '+q.n);continue;}
  if(q.n%10===2&&!g.S.stats[qi]){const wb=btns.find(x=>x!==right);wb.click();wrongs++;if(!wb.classList.contains('wrong')||!right.classList.contains('right'))bad.push('wrongmark '+q.n);}
  else{right.click();if(!right.classList.contains('right'))bad.push('rightmark '+q.n);}
 }
 ok(seen.size===QS.length,'every question came up ('+seen.size+')');
 ok(bad.length===0,'buttons, labels and marking correct '+JSON.stringify(bad));
 // shuffle check: correct answer not always in slot A
 const pos=[];for(let k=0;k<40;k++){g.S.qOpen=false;g.openQ(g.NODES[0]);const q=QS[g.S.cur.qi];pos.push([...d.querySelectorAll('#qcard button.ch')].findIndex(x=>x.querySelector('span').textContent===q.a[0]));}
 ok(new Set(pos).size>=3,'correct answer position is shuffled');
 const i49=QS.findIndex(q=>q.n===49);g.S.qOpen=false;g.S.deck.unshift(i49);g.openQ(g.NODES[0]);
 ok(!!d.querySelector('#qcard img.qimg')&&/^data:image\/jpeg/.test(d.querySelector('#qcard img.qimg').src),'Q49 shows the postcard image');
 g.S.qOpen=false;d.getElementById('qm').classList.remove('on');g.S.over=true;g.S.won=false;g.S.overT=0.05;
 for(let k=0;k<40&&!d.getElementById('end').classList.contains('on');k++)await sleep(100);
 ok(d.getElementById('end').classList.contains('on'),'end screen shows');
 const rep=d.getElementById('report').value;console.log('--- report ---\n'+rep+'\n---');
 ok(/^Hold the Keep: Fall Semester Exam Review/.test(rep),'report header');
 ok(/Need to review: #2 \(TEKS 3B\)/.test(rep),'missed list has TEKS');
 ok(/TEKS to review: /.test(rep)&&!/TEKS to review: None/.test(rep),'TEKS to review line');
 ok(d.querySelectorAll('#end [data-exit]').length>=1,'Exit / Start over on end screen');
 ok(wrongs===8,'missed '+wrongs+' on purpose');
 ok(errs.length===0,'no page errors '+JSON.stringify(errs.slice(0,5)));
 w.close();
})();
