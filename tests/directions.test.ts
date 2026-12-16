import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canSpeak, cross, cues, limit, podiumHeight, vaultMark, type Cue, type Cut} from '../src/chapter1/library/directions.ts';

test('방별 취소선 한도와 기존 각본의 사용량을 함께 계산한다',()=>{
  for(const id of Object.keys(cues) as Cue[]){
    let cuts:Cut[]=[];
    assert.equal(cross(id,cuts,-1),cuts);
    for(let i=0;i<cues[id].length;i++) {
      cuts=cross(id,cuts,i);
      assert.equal(cross(id,cuts,i),cuts);
    }
    assert.equal(cuts.length,limit(id));
  }
  assert.deepEqual(cross('stairs',['alone'],2,1),['alone']);
  assert.deepEqual(cross('vault',[],0,2),['never']);
  assert.deepEqual(cross('vault',['never'],1,2),['never']);
});

test('객석부터 연단까지 자원을 공유하며 서로 다른 경로로 연단에 오를 수 있다',()=>{
  const seats=cross('audience',[],3);
  const jury=cross('jury',seats,4);
  assert.equal(podiumHeight(jury),0);
  assert.equal(podiumHeight(['high']),48);
  assert.equal(podiumHeight(['perfect']),100);
  assert.equal(podiumHeight(['student','perfect']),210);
  const speech=cross('speech',jury,0);
  assert.ok(canSpeak(speech));
  assert.ok(!canSpeak(jury));
  assert.ok(canSpeak(['proud']));
  assert.ok(!canSpeak(['proud','paper']));
  assert.ok(!canSpeak(['self','read']));
  assert.equal(cross('speech',speech,4),speech);
});

test('금서고의 마지막 취소선만 마지막 고해의 변주로 남는다',()=>{
  assert.equal(vaultMark([]),-1);
  assert.equal(vaultMark(['never','solo']),2);
  assert.equal(vaultMark(['depend']),1);
});
