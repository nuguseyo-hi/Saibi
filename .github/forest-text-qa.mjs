import assert from 'node:assert/strict';
import {chromium} from '/tmp/forest-browser/node_modules/playwright/index.mjs';
import {createPrologueStore, PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {projectInk} from '../src/prologue/strikes.ts';

const storage=new Map();
createPrologueStore({getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)}).getState().start();
const save=JSON.parse(storage.get(PROLOGUE_SAVE_KEY)), s=save.state;
Object.assign(s,{phase:'dungeon',guard:0,cue:null,forest:'call',keywords:['companion']});
s.corridor.bridgeWord='companion';
s.environment=projectInk(s.ink,s.environment,s.corridor,s.chapel);
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
const page=await browser.newPage({viewport:{width:1600,height:900}});
page.setDefaultTimeout(10000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
try {
 await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:PROLOGUE_SAVE_KEY,save});
 await page.goto('http://127.0.0.1:5173/');
 const host=page.locator('.woods');
 await host.waitFor();
 await host.focus();
 await page.keyboard.down('d');
 await page.waitForFunction(()=>Number(document.querySelector('.woods').dataset.x)>=410);
 await page.keyboard.up('d');
 await page.locator('.forest-inscription').getByRole('button').waitFor();
 await page.screenshot({path:'/tmp/forest-text-call.png'});
 await page.locator('.forest-inscription').getByRole('button').click();
 await page.locator('.word-tray').getByRole('button',{name:/동료/}).click();
 await page.keyboard.press('e');
 await page.locator('.woods[data-phase=attack]').waitFor();
 const before=await page.locator('.forest-lines').evaluate(el=>el.style.left);
 await page.keyboard.down('d');
 await page.waitForFunction(()=>Number(document.querySelector('.woods').dataset.x)>=790);
 await page.keyboard.up('d');
 const after=await page.locator('.forest-lines').evaluate(el=>el.style.left);
 assert.notEqual(before,after);
 await page.keyboard.press('w');
 await page.locator('.word-tray').getByRole('button',{name:/공격/}).dragTo(page.locator('.forest-inscription').getByRole('button'));
 await page.locator('.woods[data-phase=climb]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('The forest call and attack parchment panels, camera parallax, click/keyboard insertion, and drag-to-insert passed.');
}finally{
 await page.screenshot({path:'/tmp/forest-text-last.png'}).catch(()=>{});
 console.log('Scene:',await page.locator('#root').innerText({timeout:2000}).then(s=>s.slice(0,350)).catch(()=>''));await browser.close();
}
