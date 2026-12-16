import { useLayoutEffect, useRef, useState } from 'react';
import { chapter1 } from './content';
import { objectParticle, type Chapter1State } from './rules';

/** A line with collectible words: each `[[word]]` is a button that copies the word into the apostle's notes. */
export function WordLine({ text, found, pick }: { text: string; found: readonly string[]; pick: (id: string) => void }) {
  const parts = text.split(/\[\[([^\]]+)\]\]/);
  return <>{parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const word = chapter1.words.find(w => w.text === part)!, have = found.includes(word.id);
    return <button key={i} className="c1-word" data-found={have} disabled={have} onClick={() => pick(word.id)}
      aria-label={have ? `${part} · 이미 적어 둔 단어` : `${part} · 단어로 적어 두기`}>{part}</button>;
  })}</>;
}

/** The general store counter: offering coins buy gifts. Buying never spends time. */
export function ShopDialog({ progress: p, buy, close }: { progress: Chapter1State; buy: (id: string) => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [last, setLast] = useState<string | null>(null);
  // Close while the dialog is still attached so the browser restores focus to the town stage.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className="pro-paper c1-shop" aria-labelledby="c1-shop-title" onCancel={close}>
    <header><h2 id="c1-shop-title">잡화점 진열대</h2><p>주머니의 헌금 동전 <b>{p.coins}</b>닢</p></header>
    <ul>{chapter1.items.map(item => <li key={item.id}>
      <div><b>{item.name}</b><small>{item.text}</small></div>
      <span className="c1-shop-own">{p.items[item.id] ? `가진 것 ${p.items[item.id]}` : ''}</span>
      <button disabled={p.coins < item.price} onClick={() => { buy(item.id); setLast(item.name); }}>
        동전 {item.price}닢 · 사기</button>
    </li>)}</ul>
    <p className="c1-shop-note" role="status">{last ? `${last}${objectParticle(last)} 샀다.` : ''}</p>
    <button className="c1-shop-close" onClick={close}>닫기</button>
  </dialog>;
}
