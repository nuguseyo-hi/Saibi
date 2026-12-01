import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTheatre,theatre,theatreCue} from '../src/prologue/theatre.ts';
import {scenario,meta} from '../src/prologue/content.ts';
test('staging covers theatre dialogue without targeting other scenes',()=>{
 const ids=scenario.nodes.filter(n=>meta[n.id].scene==='theatre').map(n=>n.id).sort();
 assert.deepEqual(Object.keys(theatre.nodes).sort(),ids);
 assert.equal(theatreCue('myth_5'),'sunset');assert.equal(theatreCue('prayer'),'prayer');
});
test('malformed animation data fails before display',()=>{
 assert.throws(()=>parseTheatre({...theatre,nodes:{myth_0:'execute'}}));
 assert.throws(()=>parseTheatre({...theatre,timing:{...theatre.timing,opening:-1}}));
 assert.throws(()=>parseTheatre({...theatre,timing:{}}));
});
