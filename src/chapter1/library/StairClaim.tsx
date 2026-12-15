import { powers } from '../../prologue/DungeonHud';
import { claim, claimInk, claimWords, type ClaimDraft, type ClaimEdit } from './stairs';
import './passage.css';
import './stairs.css';

/** The sheet spans BOX stage px; the struck word starts LEAD px in. */
const BOX = 420, LEAD = 190;
export type ClaimTool = 'W' | 'C' | null;
interface Props {
  draft: ClaimDraft; near: boolean; tool: ClaimTool;
  /** Fragments the priest has actually confessed that fit the blank (ids from memories.fragments). */
  heard: readonly string[];
  edit: (action: ClaimEdit) => void; open: (tool: ClaimTool) => void; engrave: () => void;
}

/** The last false answer at the top of the borrowed stairs (8-5): "이 답은 모두 [제 것]이다." */
export function StairClaim({ draft, near, tool, heard, edit, open, engrave }: Props) {
  const struck = draft !== 'claim';
  const words = ([['insert-original', claim.original, claimWords.original], ['insert-answer', claim.answer, claimWords.answer]] as const)
    .filter(([, id]) => heard.includes(id));
  const ready = { Q: near && draft === 'claim', W: near && draft === 'struck', C: near && draft === 'placed' };
  const hint = !near ? '→　계단 끝의 답안지로'
    : draft === 'claim' ? 'Q 유지　·　‘' + claimWords.original + '’에 가로선 긋기 / Enter'
    : draft === 'struck' ? tool === 'W' ? '빈칸에 넣을 말　·　1 / 2　·　Esc 취소' : 'W　기억 불러오기　　R　복원'
    : 'C　각인 살펴보기　　R　복원';
  return <div className="passage stair-claim-layer" data-tool={tool}>
    {/* The word box sits exactly on claimInk, the rectangle the pen must cross. */}
    <div className="stair-claim" data-near={near} style={{ left: (claimInk.x - LEAD) / 12.8 + '%', top: (claimInk.y - 46) / 7.2 + '%', width: BOX / 12.8 + '%', height: 92 / 7.2 + '%' }}>
      <span className="claim-before" style={{ right: (BOX - LEAD + 8) / BOX * 100 + '%' }}>{claim.before}</span>
      <span className="claim-word" data-state={draft} style={{ left: LEAD / BOX * 100 + '%', width: claimInk.w / BOX * 100 + '%' }}>
        {struck ? <s>{claimWords.original}</s> : claimWords.original}
      </span>
      <span className="claim-after" style={{ left: (LEAD + claimInk.w + 8) / BOX * 100 + '%' }}>
        {draft === 'placed' ? <b className="claim-insert">{claimWords.answer}</b> : draft === 'struck' ? <span className="claim-blank">　　　</span> : null}{claim.after}
      </span>
      {tool === 'W' && <div className="word-fan">
        {words.length ? words.map(([action, , text], i) => <button key={action} onClick={() => edit(action)}>{i + 1}　{text}</button>)
          : <span>아직, 그는 그 말을 고백하지 않았다.</span>}
      </div>}
    </div>
    <aside className="power-seals" aria-label="권능">
      {(['Q', 'W', 'F', 'C'] as const).map((key, i) => {
        const [name, path] = powers[[1, 0, 2, 3][i]];
        return <span key={key} className={key !== 'F' && ready[key] ? 'available' : ''}><svg viewBox="0 0 24 24" aria-hidden><path d={path} /></svg>{key} · {name}</span>;
      })}
    </aside>
    {tool !== 'C' && <div className="archive-help" aria-live="polite">{hint}</div>}
    {tool === 'C' && <div className="seal-preview" role="dialog" aria-label="각인 확인" onKeyDown={e => { if (e.key === 'Escape') open(null); }}>
      <p>{claim.seal}</p>
      <small>이 각인으로 계단 끝의 문이 열립니다.</small>
      <div><button onClick={() => open(null)}>취소 · Esc</button><button onClick={engrave}>각인 · Enter</button></div>
    </div>}
  </div>;
}
