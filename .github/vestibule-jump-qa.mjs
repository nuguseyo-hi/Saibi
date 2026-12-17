import assert from 'node:assert/strict';
import {chromium} from '/tmp/jump-browser/node_modules/playwright/index.mjs';
import {createPrologueStore,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
const store=new Map();
createPrologueStore({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}).getState().start();
const save=JSON.parse(store.get(PROLOGUE_SAVE_KEY));
Object.assign(save.state,{phase:'dungeon',guard:0,cue:null,lesson:{stage:'sun',erased:[],shortcut:false}});
save.state.dungeon.roomId='chapel';
save.state.dungeon.position={x:240,y:528};
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:1386,height:772}});
 page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key:PROLOGUE_SAVE_KEY,save});
 await page.goto('http://127.0.0.1:'+(process.env.TEST_PORT??5173)+'/');
 const stage=page.locator('.nave[data-stage=sun]');
 await stage.waitFor();await stage.focus();
 const pilgrim=page.locator('.nave .pilgrim');
 const bottom=()=>pilgrim.evaluate(el=>parseFloat(getComputedStyle(el).bottom));
 const ground=await bottom();
 const measure=t=>page.evaluate(ms=>new Promise(resolve=>{
  const el=document.querySelector('.nave .pilgrim'),end=performance.now()+ms;
  let max=parseFloat(getComputedStyle(el).bottom);
  const frame=()=>{max=Math.max(max,parseFloat(getComputedStyle(el).bottom));if(performance.now()<end)requestAnimationFrame(frame);else resolve(max);};
  frame();
 }),t);
 const waitBottom=(min,max)=>page.waitForFunction(([min,max])=>{
  const y=parseFloat(getComputedStyle(document.querySelector('.nave .pilgrim')).bottom);
  return y>=min&&y<=max;
 },[min,max]);
 if(!process.env.BASELINE){
  await page.keyboard.press('Space');
  await waitBottom(ground+30,ground+150);await waitBottom(ground-1,ground+1);
 }
 await page.keyboard.press('q');
 await page.getByRole('button',{name:'태양',exact:true}).click();
 await page.keyboard.press('Space');assert.ok(Math.abs(await measure(250)-ground)<1);
 await page.keyboard.press('q');await page.locator('.nave.night:not(.gray)').waitFor();
 if(process.env.BASELINE){
  await page.keyboard.press('Space');
  assert.ok(Math.abs(await measure(550)-ground)<1);
  console.log('Deployed source reproduced: after negating 태양 and leaving gray mode, Space did not lift the puppet.');
 }else{
  await page.keyboard.press('Space');
  await waitBottom(ground+30,ground+150);await waitBottom(ground-1,ground+1);
  await page.keyboard.down('d');await page.keyboard.press('Space');
  await waitBottom(ground+30,ground+150);
  await page.waitForFunction(()=>Number(document.querySelector('.nave').dataset.x)>655);
  await page.keyboard.up('d');await waitBottom(ground-1,ground+1);
  await page.reload();await page.locator('.nave.night:not(.gray)').waitFor();await stage.focus();
  await page.keyboard.press('Space');await waitBottom(ground+30,ground+150);
  console.log('Fixed: short Space taps before and after negation, gray-world stop, moving jump, landing, and reload passed.');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
