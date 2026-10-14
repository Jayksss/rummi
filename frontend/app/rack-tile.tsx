'use client';
import { useEffect, useRef, type DragEvent, type ReactNode } from 'react';

type DragPayload = { ids: string[] };

export default function RackTile({ id, label, selected, disabled, className, children, selection, onToggle, onHold, onDrop, onDragging }: {
  id: string; label: string; selected: boolean; disabled: boolean; className: string; children: ReactNode;
  selection: string[]; onToggle: () => void; onHold: () => string[];
  onDrop: (ids: string[], target: HTMLElement | null, point: { x: number; y: number }) => void; onDragging: (value: boolean) => void;
}) {
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const draggedIds = useRef<string[]>([]);
  const clearHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); holdTimer.current = null; };
  useEffect(() => () => clearHold(), []);

  function startHold() {
    if (disabled) return;
    held.current = false;
    clearHold();
    holdTimer.current = setTimeout(() => { held.current = true; onHold(); }, 480);
  }
  function dragStart(event: DragEvent<HTMLButtonElement>) {
    if (disabled) { event.preventDefault(); return; }
    clearHold();
    draggedIds.current = selection.includes(id) ? selection : [id];
    event.dataTransfer.setData('application/x-rummikub-tiles', JSON.stringify({ ids: draggedIds.current } satisfies DragPayload));
    event.dataTransfer.effectAllowed = 'move';
    onDragging(true);
  }
  function dragEnd(event: DragEvent<HTMLButtonElement>) {
    onDragging(false);
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-rack-tile], [data-drop-zone], [data-meld-index]') ?? null;
    if (!target || !draggedIds.current.length) return;
    onDrop(draggedIds.current, target, { x: event.clientX, y: event.clientY });
    draggedIds.current = [];
  }

  return <button type="button" data-rack-tile={id} className={`${className} draggable-tile`} aria-label={label} aria-pressed={selected} disabled={disabled}
    title="드래그해서 이동 · 꾹 눌러 주변 조합 선택" aria-describedby="rack-gesture-help" draggable={!disabled}
    onContextMenu={event => event.preventDefault()}
    onClick={() => { if (!held.current) onToggle(); held.current = false; }}
    onPointerDown={startHold} onPointerUp={clearHold} onPointerCancel={clearHold} onPointerLeave={clearHold}
    onKeyDown={event => { if (event.key === ' ' && event.shiftKey) { event.preventDefault(); onHold(); } }}
    onDragStart={dragStart} onDragEnd={dragEnd}
  >{children}</button>;
}
