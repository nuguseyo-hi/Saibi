import assert from 'node:assert/strict';
import {chromium} from '/tmp/bell-browser/node_modules/playwright/index.mjs';
import {createPrologueStore,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {newTower} from '../src/prologue/bellTower.ts';
const data=new Map();
createPrologueStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}).getState().start();
const save=JSON.parse(data.get(PROLOGUE_SAVE_KEY));
Object.assign(save.state,{phase:'dungeon',guard:0,cue:null,lesson:{stage:'passed',erased:['faith'],shortcut:true},tower:newTower()});
Object.assign(save.state.dungeon,{roomId:'chapel',position:{x:240,y:528}});
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:1352,height:772}});
 page.setDefaultTimeout(10000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,save})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
   window.firstBellAudio??=this.context;
   return start.apply(this,args);
  };
  const observe=new MutationObserver(()=>{
   const wave=document.querySelector('.tower-wave');
   if(wave&&!window.firstBellFrame){
    const words=document.querySelector('.tower-host .bk-speech')?.textContent;
    window.firstBellFrame={words,audio:window.firstBellAudio?.state};
   }
  });
  window.addEventListener('DOMContentLoaded',()=>observe.observe(document.body,{subtree:true,childList:true}));
 },{key:PROLOGUE_SAVE_KEY,save});
 await page.goto('http://127.0.0.1:5173/');
 const stage=page.locator('.tower-host');
 await stage.waitFor();await stage.focus();
 await page.keyboard.down('d');
 await page.waitForFunction(()=>Number(document.querySelector('.tower-host').dataset.x)>=510);
 await page.keyboard.up('d');
 await page.getByText('이런, 귀가 따갑군요!',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.firstBellFrame),{words:'이런, 귀가 따갑군요!',audio:'running'});
 await page.waitForTimeout(300);
 assert.equal(await page.evaluate(()=>window.firstBellAudio?.state),'running');
 for(let i=0;i<3;i++)await stage.press('Enter');
 await page.waitForFunction(()=>!document.querySelector('.tower-host .bk-speech'));
 await page.reload();await stage.waitFor();await stage.focus();
 await page.keyboard.down('d');
 await page.waitForFunction(()=>Number(document.querySelector('.tower-host').dataset.x)>=510);
 await page.keyboard.up('d');
 await page.locator('.tower-wave').first().waitFor();
 assert.equal(await page.getByText('이런, 귀가 따갑군요!',{exact:true}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('The guide line and bell audio started on the first shockwave frame. Audio continued under the line, and the intro did not repeat after reloading.');
}finally{await browser.close();}
