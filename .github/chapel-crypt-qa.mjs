import assert from 'node:assert/strict';
import {chromium} from '/tmp/chapel-browser/node_modules/playwright/index.mjs';
import {createPrologueStore,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {freshLastChapel,UPPER} from '../src/prologue/lastChapel.ts';

const data=new Map();
createPrologueStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}).getState().start();
const save=JSON.parse(data.get(PROLOGUE_SAVE_KEY));
Object.assign(save.state,{phase:'dungeon',guard:0,cue:null,lesson:{stage:'passed',erased:['faith'],shortcut:true},
 lastChapel:{...freshLastChapel(),x:1350,y:UPPER,seen:['arrival']}});
Object.assign(save.state.dungeon,{roomId:'chapel',position:{x:180,y:570}});
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:732,height:838},reducedMotion:'reduce'});
 await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:PROLOGUE_SAVE_KEY,save});
 await page.goto('http://127.0.0.1:5173/');
 const host=page.locator('.lc-host');
 await host.focus();
 assert.equal(await page.locator('.lc-sun-statue').count(),0);
 assert.equal(await page.locator('.lc-gilded-path').count(),1);
 const word=id=>page.locator('[data-word="'+id+'"]');
 await page.keyboard.press('q');
 await word('guidePath').click();
 await word('exists').click();
 assert.equal(await page.locator('.lc-gilded-path').count(),0);
 await page.keyboard.press('q');
 const waitX=(x,goingRight)=>page.waitForFunction(([x,right])=>{
   const pos=Number(document.querySelector('.lc-host').dataset.x);
   return right?pos>=x:pos<=x;
 },[x,goingRight]);
 await page.keyboard.down('d');
 await waitX(2115,true);
 await page.keyboard.press('Space');
 await waitX(3270,true);
 await page.waitForTimeout(420);
 await page.keyboard.up('d');
 assert.equal(await host.getAttribute('data-y'),String(UPPER));
 assert.equal(await page.locator('.lc-discovered').count(),0);
 await page.keyboard.down('a');
 await waitX(1380,false);
 await page.keyboard.up('a');
 await page.keyboard.press('q');
 await word('guideLight').click();
 await page.keyboard.press('q');
 for(let i=0;i<5;i++)await page.keyboard.press('Enter');
 await page.keyboard.press('q');
 await word('lost').click();
 assert.equal(await host.getAttribute('data-y'),String(UPPER));
 await page.keyboard.press('q');
 await page.locator('.lc-discovered .lc-sun-statue').waitFor();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('saibi.prologue.v1')).state.lastChapel.enteredCrypt);
 console.log('The gallery remains sealed until the player negates lost, then the crypt is revealed and recorded.');
}finally{await browser.close();}
