import assert from 'node:assert/strict';
import {chromium} from '/tmp/caption-browser/node_modules/playwright/index.mjs';
import {createPrologueStore,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {newTower,towerScript} from '../src/prologue/bellTower.ts';

const data=new Map();
createPrologueStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}).getState().start();
const save=JSON.parse(data.get(PROLOGUE_SAVE_KEY));
Object.assign(save.state,{phase:'dungeon',guard:0,cue:null,lesson:{stage:'passed',erased:['faith'],shortcut:true},
 tower:{...newTower(),checkpoint:2,memory:0,seen:['intro'],erased:['ring','watch','guard']}});
Object.assign(save.state.dungeon,{roomId:'chapel',position:{x:240,y:528}});
const browser=await chromium.launch({headless:true,args:['--disable-webgl']});
try{
 for(const viewport of [{width:1172,height:1056},{width:1440,height:810}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:PROLOGUE_SAVE_KEY,save});
  await page.goto('http://127.0.0.1:5173/');
  const stage=page.locator('.tower-host');
  const caption=page.locator('.tower-monologue');
  const next=page.getByRole('button',{name:/Enter.*다음/});
  const verify=async expected=>{
   await page.getByText(expected,{exact:true}).waitFor();
   const text=await caption.boundingBox(),body=await stage.boundingBox();
   assert.ok(text.y>=body.y&&text.x>=body.x&&text.x+text.width<=body.x+body.width);
   for(const selector of ['.tower-actor','.tower-apostle','.tower-gateway','.tower-prayer.votive']){
    const item=await page.locator(selector).boundingBox();
    assert.ok(text.x+text.width<=item.x||text.x>=item.x+item.width||text.y+text.height<=item.y||text.y>=item.y+item.height,expected+' covered '+selector);
   }
   if(viewport.width===1172&&expected===towerScript.apostle[0]){
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));});
    await next.waitFor();
    await page.screenshot({path:'/tmp/tower-monologue-layout.png',animations:'disabled'});
   }
   await next.click();
  };
  for(const line of towerScript.apostle)await verify(line);
  await caption.waitFor({state:'hidden'});
  await next.click();
  for(const line of towerScript.answer)await verify(line);
  await caption.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Every memory caption and guide response cleared the characters, door and prayer in both the supplied and widescreen aspect ratios.');
}finally{await browser.close();}
