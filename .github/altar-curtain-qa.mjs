import assert from 'node:assert/strict';
import {chromium} from '/tmp/saibi-browser/node_modules/playwright/index.mjs';
import { createPrologueStore, PROLOGUE_SAVE_KEY } from '../src/prologue/store.ts';
import { DOOR } from '../src/prologue/lastChapel.ts';

const game=new Map();
const storage={getItem:k=>game.get(k)??null,setItem:(k,v)=>game.set(k,v)};
createPrologueStore(storage).getState().start();
const legacy=JSON.parse(game.get(PROLOGUE_SAVE_KEY));
Object.assign(legacy.state,{phase:'dungeon',guard:0,cue:null,keywords:['sun','companion','betrayal']});
Object.assign(legacy.state.dungeon,{roomId:'chapel',position:{x:180,y:534}});
legacy.state.lastChapel={erased:['guideLight','answer','mercyLight','not','lost'],x:DOOR.x,y:DOOR.y,enteredCrypt:true,
 inspected:true,restores:0,seen:['arrival','beneath','darkness','hand'],dialogue:[],ascentSeen:true,done:false};
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-webgl']});
let page;
const errors=[];
try{
 const myth=await browser.newPage({viewport:{width:1250,height:830}});
 await myth.goto(process.env.ALTAR_URL);
 await myth.getByRole('button',{name:'새로 시작',exact:true}).click();
 const mythHouse=myth.locator('.paper-theatre .theatre-house');
 await mythHouse.waitFor();
 await myth.waitForFunction(()=>{
  const house=document.querySelector('.paper-theatre .theatre-house');
  const amount=Number(house?.style.getPropertyValue('--curtain-open'));
  return amount>=1&&house.querySelector('img').naturalWidth>0;
 });
 assert.ok((await mythHouse.locator('img').first().getAttribute('src')).endsWith('/assets/prologue/theatre-v2/house-curtain.webp'));
 const movement=await mythHouse.evaluate(el=>[...el.querySelectorAll('img')].map(img=>new DOMMatrix(getComputedStyle(img).transform).m41));
 assert.ok(movement[0]<-740&&movement[1]>740,movement.join(', '));
 console.log('The opening myth still plays its original house curtain movement.');
 await myth.close();
 page=await browser.newPage({viewport:{width:1538,height:894}});
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key:PROLOGUE_SAVE_KEY,save:legacy});
 await page.goto(process.env.ALTAR_URL??'http://127.0.0.1:5173/');
 await page.locator('.lc-controls button').filter({hasText:'문 열기'}).click();
 const chapelCurtain=page.locator('.lc-host .theatre-house-transition');
 await chapelCurtain.waitFor();
 const curtainArt='/assets/prologue/theatre-v2/house-curtain.webp';
 assert.ok((await chapelCurtain.locator('img').first().getAttribute('src')).endsWith(curtainArt));
 const stage=page.locator('.ar-stage');
 const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,PROLOGUE_SAVE_KEY);
 const phase=value=>page.locator('.ar-stage[data-phase="'+value+'"]').waitFor();
 const mode=value=>page.locator('.ar-stage[data-mode="'+value+'"]').waitFor();
 const say=()=>page.locator('.ar-controls button').filter({hasText:'다음'});
 const drain=async count=>{for(let line=0;line<count;line++)await say().click();};
 const point=(axis,min,max)=>page.waitForFunction(([axis,min,max])=>{const n=Number(document.querySelector('.ar-stage').dataset[axis]);return n>=min&&n<=max;},[axis,min,max]);
 const walk=async(key,min,max)=>{await stage.focus();await page.keyboard.down(key);await point('x',min,max);await page.keyboard.up(key);};
 const press=async key=>{await stage.focus();await page.keyboard.press(key);};
 const deny=id=>page.locator('[data-rite-word="'+id+'"]').click();
 await phase('entrance');
 await page.locator('.ar-actor img').waitFor();
 await point('x',236,245);
 const curtain=stage.locator('.theatre-house-transition');
 await curtain.waitFor();
 await page.waitForFunction(()=>{
  const images=[...document.querySelectorAll('.ar-stage .theatre-house-transition img')];
  return images.length===2&&images.every(img=>img.complete&&img.naturalWidth>0);
 });
 for(const image of await curtain.locator('img').all())assert.ok((await image.getAttribute('src')).endsWith(curtainArt));
 const geometry=()=>curtain.evaluate(el=>{
  const box=el.getBoundingClientRect();
  const left=el.querySelector('.left').getBoundingClientRect(),right=el.querySelector('.right').getBoundingClientRect();
  return {left:left.right-box.left,right:right.left-box.left,width:box.width};
 });
 await page.waitForFunction(()=>{
  const curtain=document.querySelector('.ar-stage .theatre-house-transition');
  const amount=Number(curtain?.style.getPropertyValue('--curtain-open'));
  return amount>.28&&amount<.74;
 });
 await stage.focus();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'계속 탐험하기'}).waitFor();
 const partial=await geometry();
 assert.ok(partial.left<partial.width*.45&&partial.right>partial.width*.55,JSON.stringify(partial));
 await page.waitForTimeout(250);
 assert.deepEqual(await geometry(),partial);
 await page.getByRole('button',{name:'계속 탐험하기'}).click();
 await page.waitForFunction(()=>{
  const curtain=document.querySelector('.ar-stage .theatre-house-transition');
  if(!curtain)return false;
  const box=curtain.getBoundingClientRect();
  return curtain.querySelector('.left').getBoundingClientRect().right<=box.left+1&&
   curtain.querySelector('.right').getBoundingClientRect().left>=box.right-1;
 });
 await curtain.waitFor({state:'detached'});
 await phase('entrance');
 console.log('Both original theatre panels moved outward, paused and resumed, then cleared the altar while it was still in the entrance phase.');
 const entranceSave=await state();
 const reduced=await browser.newPage({viewport:{width:950,height:950},reducedMotion:'reduce'});
 await reduced.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:PROLOGUE_SAVE_KEY,save:{...legacy,state:entranceSave}});
 await reduced.goto(process.env.ALTAR_URL);
 const reducedStage=reduced.locator('.ar-stage');
 await reducedStage.locator('.ar-actor img').waitFor();
 assert.equal(await reducedStage.locator('.theatre-house-transition').count(),0);
 await reducedStage.focus();await reduced.keyboard.down('d');
 await reduced.locator('.ar-stage[data-phase="fight"]').waitFor();
 await reduced.keyboard.up('d');
 await reduced.close();
 await page.bringToFront();
 assert.equal(await curtain.count(),0);
 assert.ok((await state()).keywords.includes('merit'));
 assert.ok((await state()).keywords.includes('darkness'));
 await stage.focus();await page.keyboard.down('d');await say().waitFor();await page.keyboard.up('d');
 await drain(8);console.log('Awakening and the left illustration passed.');
 await press('q');await mode('deny');
 const hearts=(await state()).dungeon.stability;
 await page.waitForTimeout(3600);
 assert.equal((await state()).dungeon.stability,hearts);
 await deny('hand');await deny('hand');await deny('judge');
 await press('w');await mode('insert');
 await page.waitForTimeout(1550);
 assert.equal((await state()).dungeon.stability,hearts);
 await press('w');await mode('walk');
 // Reach the right book first. Take the one-line memory when approaching it.
 await stage.focus();await page.keyboard.down('d');await say().waitFor();await page.keyboard.up('d');await drain(1);
 await press('q');await deny('purify');
 if(!process.env.ALTAR_BASELINE){await press('w');await mode('insert');await press('q');await mode('deny');}
 await drain(2);await deny('sunClaim');
 await press('w');await page.locator('[data-rite-insert=companion]').click();await press('e');
 assert.equal((await state()).altarRite.right,'companion');
 await press('r');assert.equal((await state()).altarRite.right,null);
 await page.locator('[data-rite-insert=darkness]').dragTo(page.locator('[data-rite-slot=right]'));
 await drain(2);
 assert.equal((await state()).altarRite.right,'darkness');console.log('Right-first drag after optional attack silencing passed.');
 await page.screenshot({path:'/tmp/saibi-altar-right.png'});
 await page.reload();await phase('fight');
 await page.locator('.ar-actor img').waitFor();
 assert.equal(await stage.getAttribute('data-cut-right'),'true');
 // Move left after reloading, then insert 공적 from the keyboard.
 await mode('walk');
 await walk('a',350,377);
 if((await state()).altarRite.cue)await drain(1);
 await press('q');await deny('betrayalClaim');await press('w');
 const merit=page.locator('[data-rite-insert=merit]');
 const meritKey=(await merit.locator('kbd').innerText()).trim();
 await press(meritKey);await press('e');
 await drain(3);await phase('collapse');
 await drain(5);
 console.log('Both threads cut and angel fell.');
 await phase('award');
 await drain(5);
 await page.getByRole('button',{name:/Ⅲ. 각인/}).click();
 await phase('approach');
 // Jump onto the first fallen wing, then land on the high paper.
 await walk('d',392,415);
 const jumpTo=async (min,max,expectedY)=>{
  await stage.focus();await page.keyboard.down('d');await page.keyboard.press('Space',{delay:72});
  await point('x',min,max);await page.keyboard.up('d');await point('y',expectedY-3,expectedY+3);
 };
 await jumpTo(472,489,484);
 await jumpTo(549,569,440);
 await jumpTo(632,660,418);
 await press('e');await drain(6);await phase('mission');
 await press('w');await page.locator('[data-rite-insert=apostle]').click();await press('e');
 await press('r');assert.equal((await state()).altarRite.mission,null);
 await press('e');await press('c');await mode('stamp');
 await press('Escape');await mode('walk');assert.equal((await state()).editResult,null);
 await press('c');
 await page.screenshot({path:'/tmp/saibi-altar-stamp.png'});
 const sealButton=page.getByRole('button',{name:'인장 찍기'});
 await sealButton.focus();await page.keyboard.press('Space');
 if(process.env.ALTAR_BASELINE==='1'){
  assert.equal((await state()).altarRite.phase,'mission');
  await sealButton.waitFor();
  console.log('Reproduced on the deployed source: Space on the focused seal button is ignored.');
  await sealButton.click();
 }
 await phase('stamped');console.log('The stamp confirmed.');assert.equal((await state()).playableId,'vessel');
 await page.reload();await phase('stamped');await page.locator('.ar-canvas canvas').waitFor();await drain(5);
 await press('e');await phase('possessed');await drain(4);
 assert.equal((await state()).playableId,'inquisitor');
 await walk('d',1090,1140);await press('e');
 await curtain.waitFor();
 assert.ok((await curtain.locator('img').first().getAttribute('src')).endsWith(curtainArt));
 await page.locator('.pro-dialogue').getByText(/차가운 폐허에서 눈을 떴다/).waitFor();
 await page.screenshot({path:'/tmp/saibi-altar-return.png'});
 const dialogueNext=()=>page.getByRole('button',{name:'다음 대사',exact:true});
 await dialogueNext().click();
 await page.locator('#apostle-name').fill('시험의 사도');
 await page.getByRole('button',{name:'이름을 주다'}).click();
 for(let i=0;i<10&&(await state()).nodeId!=='prologue_end';i++){
  const from=(await state()).nodeId;
  await dialogueNext().click();
  await page.waitForFunction(({key,from})=>JSON.parse(localStorage.getItem(key)).state.nodeId!==from,{key:PROLOGUE_SAVE_KEY,from});
  await page.locator('.pro-curtain').waitFor({state:'detached'});
 }
 const ending=page.getByRole('heading',{name:'최초의 사도'});
 await ending.waitFor();
 await page.locator('.pro-ending-name').getByText('시험의 사도').waitFor();
 await page.keyboard.press('Enter');await page.keyboard.press('Space');
 assert.equal((await state()).nodeId,'prologue_end');
 assert.equal(await page.locator('.c1-app').count(),0);
 await page.screenshot({path:'/tmp/saibi-altar-ending.png'});
 await page.reload();await ending.waitFor();
 await page.getByRole('button',{name:'타이틀로 돌아가기'}).click();
 await page.getByRole('button',{name:'이어하기',exact:true}).click();
 await ending.waitFor();
 const saved=await state();
 assert.equal(saved.name,'시험의 사도');
 assert.equal(saved.altarRite.phase,'returned');
 const resumed=await browser.newPage({viewport:{width:1400,height:910}});
 await resumed.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));
  localStorage.setItem('saibi.chapter1.v1','chapter-checkpoint');
 },{key:PROLOGUE_SAVE_KEY,save:{...legacy,state:{...saved,phase:'village',nodeId:'village'}}});
 await resumed.goto(process.env.ALTAR_URL??'http://127.0.0.1:5173/');
 await resumed.getByRole('heading',{name:'최초의 사도'}).waitFor();
 assert.equal(await resumed.evaluate(()=>localStorage.getItem('saibi.chapter1.v1')),'chapter-checkpoint');
 assert.deepEqual(errors,[]);
 console.log('Altar handoff, named prologue ending, blocked continuation, reload, title/resume, and retained Chapter 1 storage passed.');
}finally{
 if(page){await page.screenshot({path:'/tmp/saibi-altar-last.png'}).catch(()=>{});console.log('Actor:',await page.locator('.ar-stage').evaluate(el=>({...el.dataset})).catch(()=>null));console.log('Page errors:',errors);console.log('Last scene:',await page.locator('#root').innerText({timeout:2000}).then(s=>s.slice(0,540)).catch(()=>''));}
 await browser.close();
}
