'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Check, ChevronRight, CircleHelp, Clock3, Coffee, Flag, Grid2X2, History, House, Layers, Lightbulb, LoaderCircle, Plus, RotateCcw, ArrowDown01, Palette, Sparkles, Trophy, Users, X } from 'lucide-react';

import RackTile from './rack-tile';
import { nearbyMeld, moveTiles } from '../lib/gestures';
import { arrangeSelection, suggestMelds, type Arrangement, type Tile } from '../lib/selection';
type Game = { id: string; version: number; round: number; status: string; winner: number; poolCount: number; rack: Tile[]; opponentCounts: number[]; board: Tile[][]; opened: boolean[]; logs: string[] };
const names = ['나', '루나', '모카', '리오'];
const colors: Record<string, string> = { red: '빨강', blue: '파랑', orange: '주황', black: '검정' };
const TURN_SECONDS = 60;
async function api(path: string, data?: unknown): Promise<Game> {
  const response = await fetch(`/api${path}`, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data) });
  if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.message || '서버에 연결할 수 없어요. Spring Boot 서버 실행을 확인해 주세요.'); }
  return response.json();
}
function TileView({ tile, small, selected, motion, disabled, available, onClick }: { tile: Tile; small?: boolean; selected?: boolean; motion?: string; disabled?: boolean; available?: boolean; onClick?: () => void }) {
  const content = <><span>{tile.value || '☺'}</span><i /></>;
  const cls = `tile ${tile.color} ${small ? 'small' : ''} ${selected ? 'selected' : ''} ${motion || ''} ${available ? 'tile-available' : ''}`;
  const label = tile.value ? `${colors[tile.color]} ${tile.value}` : '조커';
  return onClick ? <button className={cls} aria-label={label} title={available ? '가능한 조합에 포함된 타일' : undefined} aria-pressed={!!selected} disabled={disabled} onClick={onClick}>{content}</button> : <div className={cls} aria-label={label}>{content}</div>;
}
export default function Home() {
  const [game, setGame] = useState<Game | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [stagedIds, setStagedIds] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(TURN_SECONDS);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [arrivals, setArrivals] = useState<string[]>([]);
  const [newMeldsFrom, setNewMeldsFrom] = useState<number | null>(null);
  const [opponentMove, setOpponentMove] = useState(false);
  const [invalidAttempt, setInvalidAttempt] = useState(0);
  const inFlight = useRef(false);
  const timedOut = useRef(false);
  const [sort, setSort] = useState<'color' | 'number' | 'manual'>('color');
  const [manualOrder, setManualOrder] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [modal, setModal] = useState<'rules' | 'new' | 'history' | null>(null);
  const [notice, setNotice] = useState('타일을 선택해서 나만의 첫 조합을 만들어 보세요.');
  function accept(next: Game) { if(game?.id !== next.id) setManualOrder([]); setGame(next); localStorage.setItem('rummikub-game', next.id); setSelected([]); setStagedIds([]); }
  async function load() {
    setBusy(true); setError('');
    try { const id = localStorage.getItem('rummikub-game'); accept(await api(id ? `/games/${id}` : '/games', id ? undefined : {})); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  // Mount once: this also restores the server-saved game after a browser refresh.
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function newGame() { setModal(null); setBusy(true); setError(''); try { accept(await api('/games', {})); setNotice('새로운 테이블이 준비됐어요. 행운을 빌어요!'); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }
  const rack = useMemo(() => [...(game?.rack || [])].sort((a,b) => {
    if(sort==='manual') { const ai=manualOrder.indexOf(a.id),bi=manualOrder.indexOf(b.id); return (ai<0?999:ai)-(bi<0?999:bi); }
    return sort === 'color' ? a.color.localeCompare(b.color) || a.value-b.value : a.value-b.value || a.color.localeCompare(b.color);
  }), [game, sort, manualOrder]);
  const suggestions = useMemo(() => suggestMelds(game?.rack || [], game?.opened[0] || false), [game]);
  const availableIds = useMemo(() => new Set(suggestions.options.flatMap(o => o.melds.flat().map(t => t.id))), [suggestions]);
  const activeIds = stagedIds.length ? stagedIds : selected;
  const stagedTiles = useMemo(() => stagedIds.map(id => game?.rack.find(tile => tile.id === id)!).filter(Boolean), [stagedIds, game]);
  const chosen = useMemo(() => activeIds.map(id => rack.find(t => t.id === id)!).filter(Boolean), [activeIds, rack]);
  const arrangement = useMemo(() => arrangeSelection(chosen), [chosen]);
  const validation = !chosen.length ? '' : !arrangement ? '낼 수 있는 조합이 없어요. 선택한 타일 모두가 올바른 조합이어야 해요.' : !game?.opened[0] && arrangement.score < 30 ? `첫 등록은 30점 이상이어야 해요. 현재 ${arrangement.score}점이에요.` : '';
  const playable = !!game && game.status === 'PLAYING' && !busy;
  useEffect(() => {
    const timer = setTimeout(() => { setArrivals([]); setNewMeldsFrom(null); }, 800);
    return () => clearTimeout(timer);
  }, [game?.version, game?.id]);
  useEffect(() => {
    if (!opponentMove) return;
    const timer = setTimeout(() => setOpponentMove(false), 1100);
    return () => clearTimeout(timer);
  }, [opponentMove]);
  useEffect(() => { setSecondsLeft(TURN_SECONDS); timedOut.current = false; }, [game?.id, game?.version]);
  useEffect(() => {
    if (!playable) return;
    if (secondsLeft === 0) {
      if (!timedOut.current) { timedOut.current = true; setNotice('시간이 끝나 타일 1개를 가져왔어요.'); void turn(true); }
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft(left => Math.max(0, left - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, playable]); // The deadline resets only after the server advances the turn.
  async function turn(draw: boolean, tileIds = activeIds) {
    if (!game || !playable || inFlight.current) return;
    const submitted = arrangeSelection(tileIds.map(id => game.rack.find(t=>t.id===id)!).filter(Boolean));
    const reason = !submitted ? '낼 수 있는 조합이 없어요. 유효한 조합을 선택해 주세요.' : !game.opened[0] && submitted.score<30 ? `첫 등록은 30점 이상이어야 해요. 현재 ${submitted.score}점이에요.` : '';
    if (!draw && reason) { setSelected(tileIds); setInvalidAttempt(n => n+1); setError(reason); return; }
    inFlight.current = true; setBusy(true); setError('');
    try {
      const next = await api(`/games/${game.id}/${draw ? 'draw' : 'play'}`, draw ? { version: game.version } : { version: game.version, melds: submitted!.melds.map(m => m.map(t => t.id)) });
      if (!draw) {
        setLeaving(tileIds);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise(resolve => setTimeout(resolve, 180));
      }
      setArrivals(next.rack.filter(t => !game.rack.some(old => old.id === t.id)).map(t => t.id));
      setNewMeldsFrom(game.board.length);
      setOpponentMove(draw && next.board.length > game.board.length);
      accept(next);
      setNotice(draw ? '타일을 가져왔어요. 다시 내 차례예요.' : '타일을 냈어요. 다음 조합도 찾아볼까요?');
    } catch(e) { setError((e as Error).message); } finally { setLeaving([]); setBusy(false); inFlight.current = false; }
  }
  function toggle(id: string) {
    if (!playable) return;
    setError('');
    if (stagedIds.length) setStagedIds(s => { const next=s.includes(id) ? s.filter(i => i !== id) : [...s, id]; setSelected(next); return next; });
    else setSelected(s => s.includes(id) ? s.filter(i => i !== id) : [...s, id]);
  }
  function holdTile(id: string): string[] {
    if(!playable)return [id];
    const option=nearbyMeld(rack,suggestions.options,id);
    if(option){selectSuggestion(option);return option.melds.flat().map(t=>t.id);}
    setSelected([id]);setError('');setNotice('이 타일을 포함하는 유효한 조합이 없어요.');return [id];
  }
  function dropTiles(ids: string[], target: HTMLElement | null) {
    if(!playable || !target)return;
    if(target.dataset.dropZone==='board' || target.dataset.dropZone==='workspace') {
      setStagedIds(previous => { const next=[...previous, ...ids.filter(id=>!previous.includes(id))]; setSelected(next); return next; });
      setNotice(`${ids.length}개 타일을 테이블 작업대에 올렸어요. 조합을 확인한 뒤 타일 내기를 눌러 주세요.`); return;
    }
    setManualOrder(moveTiles(rack.map(t=>t.id),ids,target.dataset.rackTile ?? null));setSort('manual');
    setNotice('손패 순서를 바꿨어요. 정렬 버튼으로 다시 정리할 수 있어요.');
  }
  function dropOnWorkspace(raw: string) {
    try { const ids = (JSON.parse(raw) as { ids: string[] }).ids; dropTiles(ids, document.querySelector<HTMLElement>('[data-drop-zone="workspace"]')); } catch { setError('타일을 작업대로 옮기지 못했어요. 다시 드래그해 주세요.'); }
  }
  function resetSelection() { setSelected([]); setError(''); setInvalidAttempt(0); setNotice('선택한 타일을 모두 초기화했어요.'); }
  function returnAllTiles() { setStagedIds([]); setSelected([]); setError(''); setInvalidAttempt(0); setNotice('테이블 작업대의 타일을 모두 손패로 되돌렸어요.'); }
  function returnStagedTile(id: string) { setStagedIds(previous => { const next=previous.filter(tileId=>tileId!==id); setSelected(next); return next; }); setError(''); }
  function selectSuggestion(option: Arrangement) {
    if (!playable) return;
    const ids = option.melds.flat().map(tile => tile.id);
    const alreadySelected = !stagedIds.length && ids.length === selected.length && ids.every(id => selected.includes(id));
    setStagedIds([]); setSelected(alreadySelected ? [] : ids); setError(''); setInvalidAttempt(0);
    setNotice(alreadySelected ? '조합 선택을 취소했어요.' : `${option.melds.length}개 조합 · ${option.score}점을 선택했어요. 확인 후 타일 내기를 눌러 주세요.`);
  }
  function hint() {
    if (suggestions.recommended) selectSuggestion(suggestions.recommended);
    else { setError(''); setNotice(suggestions.options.length ? '조합은 있지만 첫 등록 30점을 충족하는 추천은 없어요. 타일을 더 가져와 보세요.' : '현재 손패에 가능한 조합이 없어요. 타일을 가져와 보세요.'); }
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="루미큐브 클럽 홈"><span className="brand-icon"><Grid2X2 size={23}/></span><span>rummikub<span className="brand-sub">C L U B</span></span></a>
      <div className="nav-label">PLAY TOGETHER</div>
      <nav><button className="nav-item" onClick={()=>setModal('new')}><House size={19}/>새로운 게임</button><button className="nav-item active" onClick={()=>setModal(null)}><Grid2X2 size={19}/>연습 테이블<span className="live-dot"/></button><button className="nav-item" onClick={()=>setModal('history')}><History size={19}/>이번 게임 기록</button><button className="nav-item" onClick={()=>setModal('rules')}><CircleHelp size={19}/>플레이 가이드</button></nav>
      <div className="sidebar-bottom"><div className="club-note"><Coffee size={25}/><h3>잠깐, 한 판 어때요?</h3><p>숫자를 잇고, 생각을 나누는<br/>우리만의 작은 테이블.</p><span>TAKE A LITTLE PLAY BREAK</span></div><div className="profile"><div className="avatar me">J</div><div><strong>플레이어</strong><small>오늘도 즐거운 한 판</small></div><span className="online-dot"/></div></div>
    </aside>
    <main>
      <header className="topbar"><div className="breadcrumb">플레이 공간<ChevronRight size={14}/><strong>연습 테이블</strong></div><div className="top-actions"><span className="prototype">PROTOTYPE</span><button className="icon-button" aria-label="도움말" onClick={()=>setModal('rules')}><CircleHelp size={20}/></button><div className="mini-avatar">J</div></div></header>
      <div className="page-content">
        <section className="heading"><div><div className="eyebrow">A LITTLE STRATEGY, A LOT OF FUN</div><h1>오늘의 한 수, 시작해 볼까요<span>?</span></h1><p>부담 없이 연습하고, 나만의 멋진 조합을 발견해 보세요.</p></div><button className="secondary" onClick={()=>setModal('new')} disabled={busy}><Plus size={17}/>새 게임</button></section>
        <div className="game-layout"><section className="game-column">
          <div className="table-toolbar"><div><span className="room-icon"><Grid2X2 size={17}/></span><strong>나만의 연습 테이블</strong><span className="badge">AI 연습</span></div><span className="players-label"><Users size={15}/> 4명의 플레이어</span></div>
          <div className={`game-table ${dragging ? 'drop-ready' : ''}`} data-drop-zone="board">{dragging && <div className="drop-instruction">여기에 놓으면 테이블 작업대에 올립니다</div>}
            <div className="table-topline"><span><i className="live-dot"/> {game?.status === 'FINISHED' ? '게임 종료' : '클래식 · 연습 모드'}</span><div className="table-topline-right"><span>ROUND {String(game?.round || 1).padStart(2,'0')}</span><div className={`table-turn-timer ${secondsLeft <= 10 ? 'urgent' : secondsLeft <= 25 ? 'warning' : ''}`} aria-label={`남은 턴 시간 ${secondsLeft}초`}><svg viewBox="0 0 42 42" aria-hidden="true"><circle className="timer-track" cx="21" cy="21" r="17"/><circle className="timer-progress" cx="21" cy="21" r="17" pathLength="100" style={{strokeDasharray:100,strokeDashoffset:100-(secondsLeft/TURN_SECONDS)*100}}/></svg><strong>{String(secondsLeft).padStart(2,'0')}</strong></div></div></div>
            <div className="opponents">{['L','M','R'].map((letter,i)=><div className="opponent" key={letter}><div className={`avatar bot bot-${i}`}>{letter}<span>AI</span></div><div><strong>{names[i+1]}</strong><small><Layers size={12}/>{game?.opponentCounts[i] ?? 14}개 <em>{game?.opened[i+1] ? '등록 완료' : '등록 전'}</em></small></div></div>)}</div>
            <div className={`board ${game?.board.length ? 'has-melds' : ''}`}>
              {opponentMove && <div className="opponent-play-animation" role="status"><span className="avatar bot bot-0">L<i>AI</i></span><div><strong>루나가 조합을 냈어요</strong><small>테이블에 타일을 놓는 중</small></div><div className="flying-tiles"><b>7</b><b>8</b><b>9</b></div></div>}
              {game?.board.length ? <div className="meld-grid">{game.board.map((meld,i)=>{const owner=i%4;return <div className={`meld meld-owner-${owner} ${newMeldsFrom !== null && i >= newMeldsFrom ? 'meld-arrive' : ''}`} key={i} aria-label={`${names[owner]}의 조합`}><span className="meld-owner-label">{names[owner]}</span>{meld.map(tile=><TileView key={tile.id} tile={tile} small/>)}</div>;})}</div> : <div className="empty-board"><div className="demo-tiles"><TileView tile={{id:'d1',color:'blue',value:7}}/><TileView tile={{id:'d2',color:'red',value:7}}/><TileView tile={{id:'d3',color:'orange',value:7}}/></div><h2>가능성은, 첫 타일에서 시작돼요.</h2><p>타일을 하나씩 끌어 작업대에 올린 뒤<br/>원하는 조합인지 확인해 보세요.</p><span>첫 등록 합계 30점 이상</span></div>}
              <section className={`table-workspace ${stagedTiles.length ? 'has-tiles' : ''}`} data-drop-zone="workspace" aria-label="테이블 작업대" onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();dropOnWorkspace(event.dataTransfer.getData('application/x-rummikub-tiles'));}}>
                <div><strong>내 작업대</strong><span>{stagedTiles.length}개 임시 배치</span></div>
                {stagedTiles.length ? <div className="workspace-tiles">{stagedTiles.map(tile=><TileView key={tile.id} tile={tile} small selected onClick={()=>returnStagedTile(tile.id)}/>)}</div> : <p>손패 타일을 이곳에 드래그해 한 개씩 조합해 보세요.</p>}
              </section>
            </div>
            <div className="table-footer"><span><span className="table-dot"/> {game?.status==='FINISHED' ? `${names[game.winner]} 승리!` : '당신의 차례예요'}</span><span><Layers size={15}/> 남은 타일 <strong className="pool-count" key={game?.poolCount}>{game?.poolCount ?? 50}</strong></span></div>
          </div>
          <section className="rack-panel"><div className="rack-title"><div><span className="avatar me small-avatar">J</span><strong>내 타일</strong><span className="count">{game?.rack.length ?? 0}</span><span className="register-status">{game?.opened[0] ? '첫 등록 완료' : '첫 등록 전'}</span></div><div className="rack-top-actions"><div className="undo-actions"><button className="secondary reset-selection" onClick={resetSelection} disabled={!playable || (!selected.length && !stagedIds.length)}><RotateCcw size={15}/>선택 초기화</button><button className="secondary return-all" onClick={returnAllTiles} disabled={!playable || !stagedIds.length}><RotateCcw size={15}/>전부 되돌리기 ({stagedIds.length})</button></div><div className="sort-controls" role="group" aria-label="타일 정렬"><button aria-pressed={sort==='number'} disabled={busy} onClick={()=>setSort('number')}><ArrowDown01 size={14}/>숫자순 정렬</button><button aria-pressed={sort==='color'} disabled={busy} onClick={()=>setSort('color')}><Palette size={14}/>색상별 정렬</button></div><button className="secondary draw-top" onClick={()=>turn(true)} disabled={!playable}><ArrowDownToLine size={16}/>{game?.poolCount===0?'패스':'타일 가져오기'}</button><button className="primary play-top" onClick={()=>turn(false)} disabled={!playable || !activeIds.length}>{busy?<LoaderCircle className="spin" size={16}/>:<Check size={17}/>}타일 내기<ArrowRight size={15}/></button></div></div>
            <p className="gesture-help" id="rack-gesture-help">드래그: 손패 순서 변경 / 작업대에 올리기 · 꾹 누르기: 근처 유효 조합 선택 · Shift+Space: 조합 선택{sort==='manual' ? ' · 수동 정렬 중' : ''}</p>
            <div className="rack rack-sort" data-drop-zone="rack">{rack.map(tile=><RackTile key={tile.id} id={tile.id} label={tile.value ? `${colors[tile.color]} ${tile.value}` : '조커'} selected={selected.includes(tile.id)} selection={selected} disabled={!playable} className={`tile ${tile.color} ${selected.includes(tile.id)?'selected':''} ${availableIds.has(tile.id)?'tile-available':''} ${leaving.includes(tile.id)?'tile-leave':arrivals.includes(tile.id)?'tile-arrive':''}`} onToggle={()=>toggle(tile.id)} onHold={()=>holdTile(tile.id)} onDrop={dropTiles} onDragging={setDragging}><span>{tile.value || '☺'}</span><i/></RackTile>)}{!game && <p className="loading-text">{busy ? '테이블을 준비하고 있어요…' : '서버에 연결하면 타일이 표시돼요.'}</p>}</div>
            {game?.status === 'PLAYING' && <section className="suggestions-panel" aria-label="현재 가능한 조합">
              <div className="suggestions-heading"><div><strong><Sparkles size={15}/>가능한 조합 <span>{suggestions.options.length}</span></strong><p>점 표시가 있는 타일은 조합에 쓸 수 있어요. 조합을 누르면 선택됩니다.</p></div><button className="secondary recommend-button" disabled={!playable} onClick={hint}><Lightbulb size={15}/>현재 추천 조합</button></div>
              {suggestions.recommended && <button className="recommended-summary" disabled={!playable} onClick={()=>selectSuggestion(suggestions.recommended!)}><Sparkles size={14}/><span>추천: {suggestions.recommended.melds.length}개 조합 · {suggestions.recommended.melds.flat().length}개 타일 · {suggestions.recommended.score}점{!game.opened[0] ? ' · 첫 등록 가능' : ''}</span><ChevronRight size={15}/></button>}
              {suggestions.options.length ? <><div className="suggestion-list">{suggestions.options.slice(0,8).map((option,i)=><button className="suggestion-card" key={option.melds[0].map(t=>t.id).join(',')} disabled={!playable} aria-label={`조합 ${i+1}, ${option.score}점 선택`} onClick={()=>selectSuggestion(option)}><span className="suggestion-card-title">조합 {i+1}<b>{option.score}점</b></span><span className="suggestion-tiles">{option.melds[0].map(t=><TileView tile={t} key={t.id} small/>)}</span><span className="suggestion-caption">{game.opened[0] || option.score>=30 ? '바로 내기 가능' : '첫 등록 시 다른 조합과 합계 30점 필요'}</span></button>)}</div><p className="suggestion-note">{suggestions.options.length>8 ? '상위 8개 후보 표시 · ' : ''}후보끼리 같은 타일을 공유할 수 있어요.{!game.opened[0] && !suggestions.recommended ? ' 현재는 첫 등록 30점을 충족하는 조합이 없어요.' : ''}</p></> : <p className="suggestion-empty">아직 가능한 조합이 없어요. 타일을 가져오면 다시 찾아드릴게요.</p>}
            </section>}
            {chosen.length>0 && <div key={invalidAttempt} className={`selection-summary ${validation ? 'invalid' : 'valid'} ${invalidAttempt ? 'selection-feedback' : ''}`} role="status"><span>{validation ? <CircleHelp size={16}/> : <Check size={16}/>}</span><div><strong>{chosen.length}개 선택{arrangement ? ` · ${arrangement.melds.length}개 조합 · ${arrangement.score}점` : ''}</strong><p>{validation || '올바른 조합이에요. 바로 타일을 낼 수 있어요.'}</p></div></div>}
            <div className="rack-actions"><div/></div>
          </section>
          {error ? <div className="error" role="alert">{error}<button onClick={()=>void load()} disabled={busy}>다시 연결</button><button onClick={()=>setModal('new')} disabled={busy}>새 게임</button></div> : <div className="notice" role="status"><Lightbulb size={16}/>{notice}</div>}
        </section>
        <aside className="right-column"><section className="turn-card"><div className="turn-card-top"><span className="pulse-dot"/>{game?.status==='FINISHED'?'좋은 한 판이었어요':'YOUR TURN'}<Sparkles size={18}/></div><h2>{game?.status==='FINISHED'?`${names[game.winner]} 승리!`:'어떤 수를 둘까요?'}</h2><p>{game?.opened[0]?'멋진 조합을 이어 나가 보세요.':'첫 조합의 합계가 30점 이상이면\n테이블에 등록할 수 있어요.'}</p><div className="turn-meta"><span>나의 차례</span><strong>{String(game?.round || 1).padStart(2,'0')} <small>ROUND</small></strong></div><button onClick={hint} disabled={!playable}><Lightbulb size={16}/>현재 추천 조합<ChevronRight size={15}/></button></section>
          <section className="guide-card"><div className="card-title"><h3>이렇게 플레이해요</h3><CircleHelp size={16}/></div><div className="guide-step"><span>01</span><div><strong>타일을 골라요</strong><p>내 타일을 클릭해서 선택하세요.</p></div></div><div className="guide-step"><span>02</span><div><strong>조합을 자동으로 확인해요</strong><p>같은 숫자 3개 또는 연속 숫자 3개!</p></div></div><div className="guide-step"><span>03</span><div><strong>바로 타일을 내요</strong><p>낼 타일이 없다면 1개 가져오세요.</p></div></div><button className="guide-link" onClick={()=>setModal('rules')}>자세한 게임 규칙<ArrowRight size={14}/></button></section>
          <section className="activity-card"><div className="card-title"><h3>테이블 소식</h3><span className="live-pill">LIVE</span></div><div className="activity-list">{(game?.logs.slice(0,4) || ['테이블에 오신 것을 환영해요.']).map((log,i)=><div className="activity" key={`${i}-${log}`}><span className={i===0?'activity-dot fresh':'activity-dot'}/><p>{log}</p></div>)}</div></section>
          <div className="fair-play"><Flag size={15}/><span>조합을 천천히 살펴보세요.<br/>각 턴에는 60초가 주어져요.</span></div>
        </aside></div>
        <footer className="page-footer"><span>RUMMIKUB CLUB</span><span>작은 타일, 무한한 가능성.</span><span>Next.js + Spring Boot</span></footer>
      </div>
    </main>
    {modal && <div className="modal-backdrop" onClick={()=>setModal(null)}><section className="modal" role="dialog" aria-modal="true" aria-label={modal==='new'?'새 게임':modal==='rules'?'게임 규칙':'게임 기록'} onClick={e=>e.stopPropagation()}><button className="modal-close icon-button" onClick={()=>setModal(null)} aria-label="닫기"><X size={20}/></button>{modal==='new'?<><div className="modal-symbol"><Plus/></div><h2>새로운 한 판을 시작할까요?</h2><p>현재 화면의 게임 대신 새 게임을 시작합니다.<br/>AI 3명과 각각 14개의 타일로 출발해요.</p><button className="primary" onClick={newGame}>새 게임 시작<ArrowRight size={16}/></button></>:modal==='rules'?<><div className="modal-symbol"><Grid2X2/></div><h2>작은 타일로 만드는 큰 재미</h2><p><strong>그룹</strong> · 같은 숫자, 서로 다른 색 3~4개<br/><strong>런</strong> · 같은 색의 연속된 숫자 3개 이상 (1~13)<br/><strong>조커</strong> · 원하는 타일 대신 사용 가능</p><p>내고 싶은 타일을 선택하고 ‘타일 내기’를 누르세요. 선택 순서와 관계없이 런·그룹·조커를 자동으로 조합합니다. 여러 조합을 한 번에 낼 수도 있지만, 선택한 타일은 모두 유효한 조합에 포함되어야 해요. 첫 등록은 합계 30점 이상이어야 합니다. 잘못된 조합은 타일을 내지 않고 이유를 알려줘요.</p><p>타일을 모두 내려놓으면 승리! 더미가 소진되고 모두 패스하면 남은 타일 점수가 가장 낮은 플레이어가 이깁니다. 동점은 플레이어 순서로 결정됩니다.</p><div className="prototype-note">프로토타입 범위: AI 연습 · 서버 저장 · 기본 조합 등록. 기존 조합 재배치, 조커 회수, 실시간 멀티플레이는 지원하지 않습니다.</div></>:<><div className="modal-symbol"><Trophy/></div><h2>이번 게임의 발자취</h2><div className="history-list">{game?.logs.map((log,i)=><p key={i}>{log}</p>) || <p>게임이 시작되면 기록이 표시돼요.</p>}</div></>}</section></div>}
  </div>;
}
