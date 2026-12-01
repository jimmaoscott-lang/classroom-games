// Build 4 sign-in: "Who is your history teacher?" then period, wired to Code.gs on the fake Sheet. Fake names only.
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const {makeEnv}=require('./gasmock');const assert=require('assert');
(async()=>{
 const E=makeEnv({code:require('path').join(__dirname,'../apps-script/Code.gs'),email:'teacher@x'});
 E.setupTabs();E.AUDIO_BASE_URLS=['http://localhost:8768/audio/'];
 E.dashSaveTeachers([{name:'Ms. Lopez',email:'lopez@x.org'},{name:'Mr. Reed',email:'reed@x.org'}]);
 E.dashSaveRoster({adds:[{email:'old.student@x',name:'Old Student',period:'2'}]});   // on the Roster before Build 4, no teacher
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 const allErrs=[];
 async function session(email){
  const p=await b.newPage({viewport:{width:1366,height:768}});p.on('pageerror',e=>allErrs.push(e.message));
  await p.exposeFunction('__gas',(fn,args)=>{E.email=email;const r=E[fn](...args);return JSON.parse(JSON.stringify(r===undefined?null:r));});
  await p.addInitScript(()=>{const mk=(ok,fail)=>new Proxy({},{get(_,name){if(name==='withSuccessHandler')return h=>mk(h,fail);if(name==='withFailureHandler')return h=>mk(ok,h);
   return (...args)=>{window.__gas(name,args).then(r=>ok&&ok(r)).catch(e=>fail&&fail(e));};}});window.google={script:{run:mk(null,null)}};});
  await p.goto('http://localhost:8768/game/index.html');return p;
 }
 // 1. brand-new student: teacher, then period
 let p=await session('new.student@x');
 await p.waitForSelector('#teacherCard',{state:'visible'});
 assert.deepEqual(await p.$$eval('#teacherGrid button',bs=>bs.map(b=>b.textContent)),['Ms. Lopez','Mr. Reed']);
 assert(!(await p.isVisible('#periodCard')));await p.screenshot({path:'/tmp/signin-1-teacher.png'});
 await p.click('#teacherGrid button:nth-child(2)');await p.waitForSelector('#periodCard',{state:'visible'});
 assert(/Teacher: Mr. Reed/.test(await p.textContent('#pickedTeacher')));await p.screenshot({path:'/tmp/signin-2-period.png'});
 await p.click('#pickedTeacher button');await p.waitForSelector('#teacherCard',{state:'visible'});   // change
 await p.click('#teacherGrid button:nth-child(1)');await p.click('#periodGrid button:nth-child(4)');await p.waitForSelector('#setpick.active');
 let s=E.readRoster_()['new.student@x'];assert.equal(s.teacher,'Ms. Lopez');assert.equal(s.period,'4');await p.close();
 console.log('new student: picked Ms. Lopez, then period 4 (change button works)');
 // 2. new student, teacher not listed: still plays, teacher blank
 p=await session('new.two@x');await p.waitForSelector('#teacherCard',{state:'visible'});
 await p.click('#noTeacherBtn');await p.waitForSelector('#periodCard',{state:'visible'});assert(/not listed/.test(await p.textContent('#pickedTeacher')));
 await p.click('#periodGrid button:nth-child(1)');await p.waitForSelector('#setpick.active');
 s=E.readRoster_()['new.two@x'];assert.equal(s.teacher,'');assert.equal(s.period,'1');await p.close();
 console.log('new student: "My teacher isn\'t listed" goes to period, plays with a blank teacher');
 // 3. student already on the Roster with no teacher: asked; "not listed" skips this time; asked again next sign-in
 p=await session('old.student@x');await p.waitForSelector('#teacherCard',{state:'visible'});
 await p.click('#noTeacherBtn');await p.waitForSelector('#setpick.active');assert.equal(E.readRoster_()['old.student@x'].teacher,'');await p.close();
 p=await session('old.student@x');await p.waitForSelector('#teacherCard',{state:'visible'});
 await p.click('#teacherGrid button:nth-child(1)');await p.waitForSelector('#setpick.active');
 s=E.readRoster_()['old.student@x'];assert.equal(s.teacher,'Ms. Lopez');assert.equal(s.period,'2','period untouched');await p.close();
 // 4. next sign-in: straight to set pick
 p=await session('old.student@x');await p.waitForSelector('#setpick.active');await p.close();
 console.log('existing student: asked until a teacher is picked, then never again');
 // 5. no Teachers listed: old flow (period only)
 E.email='teacher@x';E.dashSaveTeachers([]);
 p=await session('new.three@x');await p.waitForSelector('#periodCard',{state:'visible'});assert(!(await p.isVisible('#teacherCard')));
 await p.click('#periodGrid button:nth-child(3)');await p.waitForSelector('#setpick.active');await p.close();
 console.log('empty Teachers tab: period only, same as before');
 assert.deepEqual(allErrs,[]);console.log('ERRORS none');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
