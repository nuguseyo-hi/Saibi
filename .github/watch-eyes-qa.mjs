import assert from 'node:assert/strict';
import {chromium} from '/tmp/watcher-browser/node_modules/playwright/index.mjs';
import {createPrologueStore,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {newTower} from '../src/prologue/bellTower.ts';

const data=new Map();
createPrologueStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}).getState().start();
const save=JSON.parse(data.get(PROLOGUE_SAVE_KEY));
Object.assign(save.state,{phase:'dungeon',guard:0,cue:null,
 lesson:{stage:'passed',erased:['faith'],shortcut:true},
 tower:{...newTower(),checkpoint:1,seen:['intro'],erased:['ring']}});
Object.assign(save.state.dungeon,{roomId:'chapel',position:{x:240,y:528}});
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:1352,height:772}});
 page.setDefaultTimeout(10000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key:PROLOGUE_SAVE_KEY,save});
 await page.goto('http://127.0.0.1:5173/');
 const stage=page.locator('.tower-host');
 const watchers=page.locator('.tower-worshipper').filter({hasNot:page.locator('.tower-held-book')});
 const eyes=i=>watchers.nth(i).locator('.tower-mask-eye');
 const eye=eyes(1);
 const pupil=eye.locator('circle').first();
 await stage.waitFor();await eye.locator('circle').first().waitFor();
 assert.equal(await watchers.nth(0).locator('.tower-mask-eye.open').count(),1);
 assert.equal(await watchers.nth(2).locator('.tower-mask-eye.open').count(),1);
 assert.equal(await watchers.nth(3).locator('.tower-mask-eye.open').count(),1);
 assert.ok(Number(await pupil.getAttribute('cx'))<14);
 assert.equal(await page.locator('.tower-worshipper.awake:not(.guard)').count(),0);
 await stage.focus();await page.keyboard.down('d');
 await page.waitForFunction(()=>Number(document.querySelector('.tower-host').dataset.x)>2730);
 await page.keyboard.up('d');
 assert.ok(Number(await pupil.getAttribute('cx'))>14);
 await page.keyboard.press('Space');
 await page.waitForFunction(()=>Number(document.querySelectorAll('.tower-worshipper')[1].querySelector('circle').getAttribute('cy'))<7.4);
 await page.keyboard.press('q');
 const watch=page.getByRole('button',{name:'주시한다',exact:true});
 await page.getByRole('button',{name:'이방인',exact:true}).click();
 assert.equal(await eye.locator('circle').count(),3);
 assert.equal(await page.locator('.tower-worshipper.hostile:not(.guard)').count(),0);
 await watch.click();await pupil.waitFor({state:'detached'});
 for(let i=0;i<4;i++)assert.equal(await eyes(i).locator('circle').count(),0);
 await watch.click();await pupil.waitFor();
 assert.ok(Number(await pupil.getAttribute('cx'))>14);
 await watch.click();await pupil.waitFor({state:'detached'});
 await page.reload();await stage.waitFor();await eye.waitFor();
 for(let i=0;i<4;i++)assert.equal(await eyes(i).locator('circle').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Unsounded bell: four watcher eyes open, tracking left/right and jump, calm when 이방인 is denied. 주시한다 closes/restores eyes and reload preserves the denial.');
}finally{await browser.close();}
