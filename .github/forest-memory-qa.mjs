import assert from 'node:assert/strict';
import {chromium} from '/tmp/memory-browser/node_modules/playwright/index.mjs';
import {createPrologueStore,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {projectInk} from '../src/prologue/strikes.ts';

const storage=new Map();
createPrologueStore({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}).getState().start();
const game=JSON.parse(storage.get(PROLOGUE_SAVE_KEY));
Object.assign(game.state,{phase:'dungeon',guard:0,keywords:['companion','attack','merit','betrayal']});
game.state.corridor.bridgeWord='companion';
game.state.environment=projectInk(game.state.ink,game.state.environment,game.state.corridor,game.state.chapel);
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
const errors=[];
const gameAt=async(phase)=>{
 const page=await browser.newPage({viewport:{width:1400,height:900}});
 page.setDefaultTimeout(11000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key:PROLOGUE_SAVE_KEY,data:{...game,state:{...game.state,forest:phase}}});
 await page.goto('http://127.0.0.1:5173/');
 await page.locator('.woods').waitFor();
 return page;
};
const go=async(page,to)=>{
 await page.locator('.woods').focus();
 await page.keyboard.down('d');
 await page.waitForFunction(x=>Number(document.querySelector('.woods').dataset.x)>=x,to);
 await page.keyboard.up('d');
};
const put=async(page,label,slot)=>{
 await page.keyboard.press('w');
 await page.locator('.word-tray').getByRole('button',{name:new RegExp(label)}).dragTo(page.locator('.forest-inscription button').nth(slot));
};
try{
 const battle=await gameAt('attack');
 await go(battle,825);await put(battle,'공격',0);
 await battle.locator('.woods[data-phase=climb] .cut').first().waitFor();
 await battle.locator('.woods .cut').first().waitFor({state:'detached'});
 await battle.close();
 for(const order of [['동료','공적'],['공적','동료']]){
  const page=await gameAt('pair');
  await go(page,2530);
  assert.equal(await page.locator('.cut').count(),0);
  for(const [turn,word] of order.entries()){
   await put(page,word,word==='동료'?0:1);
   const next=turn===1?'exit':word==='동료'?'trust':'desire';
   await page.locator('.woods[data-phase="'+next+'"]').waitFor();
   if(word==='동료')await page.locator('.confidant[data-trusted=true]').waitFor();
   else await page.locator('.witness[data-claimed=true] .memory-merit').waitFor();
   assert.equal(await page.locator('.cut, .woods.battle').count(),0);
  }
  await go(page,2990);await page.keyboard.press('e');
  await page.locator('.woods[data-phase=gate]').waitFor();
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Combat slash expired before the climb. Trust and merit acted in both orders without replaying combat, and the gate remained reachable.');
}finally{await browser.close();}
