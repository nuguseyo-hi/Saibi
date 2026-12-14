import { useEffect, useRef, useState, type ReactNode } from 'react';
import { chapter1 } from './content';
import './private-room.css';

export function RoomDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog className="pro-paper c1-book room-dialog" ref={ref} aria-label={title} onCancel={close}>
    <h2>{title}</h2>
    {children}
    <button onClick={close}>닫기</button>
  </dialog>;
}

export type RoomSettings = { reduced: boolean; toggleEffects: () => void; onTitle: () => void };
type RoomProps = RoomSettings & {
  day: number; slot: number; openMap: () => void; beginNight: () => void;
  openBook: () => void; openPeople: () => void; openLog: () => void; restart: () => void;
};

export function PrivateRoom(props: RoomProps) {
  const { day, slot, reduced, toggleEffects, onTitle } = props;
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const night = slot >= chapter1.rules.slots.length;
  const room = chapter1.room;
  return <section className="priest-room" aria-label="교회 개인실">
    <div className="room-stage">
      <img className="room-art" src={room.image} alt="" />
      <div className="room-time"><span aria-hidden="true">{night ? '☾' : '☀'}</span>
        {day}일차 · {night ? '해 질 녘' : chapter1.rules.slots[slot]}
      </div>
      <button className="room-target room-go" aria-label={night ? '고해실로' : '외출하기'}
        onClick={night ? props.beginNight : props.openMap}>
        {night && <span>고해실로</span>}
      </button>
      <button className="room-target room-clues" aria-label="단서 수첩" onClick={props.openBook} />
      <button className="room-target room-people" aria-label="인물 수첩" onClick={props.openPeople} />
      <button className="room-target room-log" aria-label="대화 기록" title="대화 기록" onClick={props.openLog} />
      <button className="room-target room-options" aria-label="설정" title="설정" onClick={() => setSettings(true)} />
      <p className="room-line"><span className="sr-only">사제 </span>{night ? room.evening : room.greeting}</p>
    </div>
    {settings && <RoomDialog title="설정" close={() => { setSettings(false); setConfirm(false); }}>
      {confirm ? <>
        <p>제1장 진행을 지우고 첫날부터 다시 시작할까요?</p>
        <button onClick={() => setConfirm(false)}>취소</button>
        <button onClick={() => { setSettings(false); setConfirm(false); props.restart(); }}>처음부터</button>
      </> : <>
        <button aria-pressed={reduced} onClick={toggleEffects}>연출 {reduced ? '약하게' : '보통'}</button>
        <button onClick={onTitle}>타이틀</button>
        <button onClick={() => setConfirm(true)}>제1장 처음부터</button>
      </>}
    </RoomDialog>}
  </section>;
}
