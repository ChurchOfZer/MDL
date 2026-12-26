import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { Button, Spinner, useToast } from './ui.jsx';
import { Icon } from './Icon.jsx';

/**
 * Saves the order of a list as it changes: one request at a time, and only the latest order is sent.
 * Returns { status, saveOrder(ids) }; `onError` should reload the list.
 */
export function useSavedOrder(path, onError, extra = {}) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const saver = useRef({ running: false, next: null });

  useEffect(() => {
    if (status !== 'saved') return undefined;
    const t = setTimeout(() => setStatus(''), 2500);
    return () => clearTimeout(t);
  }, [status]);

  const saveOrder = async (ids) => {
    const s = saver.current;
    s.next = ids;
    setStatus('saving');
    if (s.running) return;
    s.running = true;
    try {
      while (s.next) {
        const body = { ...extra, ids: s.next };
        s.next = null;
        await api(path, { method: 'PUT', body });
      }
      setStatus('saved');
    } catch (e) {
      s.next = null;
      setStatus('');
      toast(e.message, 'error');
      onError();
    } finally {
      s.running = false;
    }
  };
  return { status, saveOrder };
}

export function SaveStatus({ status }) {
  return (
    <span className="flex items-center gap-1.5 self-center text-sm text-muted" role="status" aria-live="polite">
      {status === 'saving' && <><Spinner size={14} /> Enregistrement…</>}
      {status === 'saved' && <><Icon name="check" size={16} className="text-success" /> Ordre enregistré</>}
    </span>
  );
}

/** Moves the item at `from` so that it ends up at index `to`. */
export function moved(list, from, to) {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

const EDGE = 90; // px from the top or bottom of the window where dragging scrolls the page

/**
 * Items ({ id, title }) in their display order. An item is moved by dragging its handle (mouse or finger),
 * or with its arrow buttons, which also work from the keyboard. `children(item, index)` draws an item.
 * Without `onReorder`, the list only offers to edit and delete.
 */
export function SortableList({ items, onReorder, onEdit, onDelete, children }) {
  const listRef = useRef(null);
  const dragRef = useRef(null);
  const [from, setFrom] = useState(null); // index of the item being dragged
  const sortable = Boolean(onReorder) && items.length > 1;

  // The dragged row follows the pointer and the ones it passes make room. Rows are moved directly, without
  // drawing the list again: with a few hundred rows that would be too slow to follow the pointer.
  const follow = () => {
    const d = dragRef.current;
    if (!d) return;
    const dy = d.y + window.scrollY - d.startY;
    const middle = d.mids[d.from] + dy;
    const to = d.mids.filter((m, i) => i !== d.from && m < middle).length;
    d.rows[d.from].style.transform = `translateY(${dy}px)`;
    if (to === d.to) return;
    d.to = to;
    d.rows.forEach((row, i) => {
      if (i === d.from) return;
      const shift = i > d.from && i <= to ? -d.height : i < d.from && i >= to ? d.height : 0;
      row.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };

  // Near an edge of the window, the page scrolls by itself so that an item can go anywhere in a long list.
  const autoScroll = () => {
    const d = dragRef.current;
    if (!d) return;
    const past = d.y < EDGE ? d.y - EDGE : Math.max(0, d.y - (window.innerHeight - EDGE));
    if (past && d.moved) {
      const before = window.scrollY;
      window.scrollBy(0, Math.max(-30, Math.min(30, past / 3)));
      if (window.scrollY !== before) follow();
    }
    d.frame = requestAnimationFrame(autoScroll);
  };

  const start = (e, index) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const rows = [...listRef.current.children];
    const rects = rows.map((el) => el.getBoundingClientRect());
    dragRef.current = {
      rows,
      from: index,
      to: index,
      y: e.clientY,
      startY: e.clientY + window.scrollY,
      // Middles in page coordinates, so scrolling during the drag does not throw the slots off.
      mids: rects.map((r) => r.top + window.scrollY + r.height / 2),
      height: rects[index].height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setFrom(index);
    dragRef.current.frame = requestAnimationFrame(autoScroll);
  };

  const move = (e) => {
    if (!dragRef.current) return;
    dragRef.current.y = e.clientY;
    dragRef.current.moved = true;
    follow();
  };

  const end = (commit) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    cancelAnimationFrame(d.frame);
    d.rows.forEach((row) => { row.style.transform = ''; });
    setFrom(null);
    if (commit && d.to !== d.from) onReorder(moved(items, d.from, d.to));
  };
  useEffect(() => () => { cancelAnimationFrame(dragRef.current?.frame); dragRef.current = null; }, []);

  const step = (index, delta, id) => {
    onReorder(moved(items, index, index + delta));
    // The button keeps focus as its row moves; at the top or bottom it gets disabled, so hand focus to the other arrow.
    requestAnimationFrame(() => {
      const self = document.querySelector(`[data-move="${id}-${delta < 0 ? 'up' : 'down'}"]`);
      if (self?.disabled) document.querySelector(`[data-move="${id}-${delta < 0 ? 'down' : 'up'}"]`)?.focus();
    });
  };

  return (
    <ul ref={listRef} className={`card divide-y divide-line ${from !== null ? 'select-none' : ''}`}>
      {items.map((r, i) => {
        const dragged = from === i;
        return (
          <li key={r.id}
            className={`relative flex ${from !== null && !dragged ? 'transition-transform duration-150' : ''} items-center gap-2 bg-surface px-2 py-3 first:rounded-t-2xl last:rounded-b-2xl sm:gap-3 sm:px-3 ${sortable ? '' : 'pl-4 sm:pl-5'} ${dragged ? 'z-10 rounded-2xl shadow-xl ring-1 ring-line-strong' : ''}`}>
            {sortable && (
              <span
                onPointerDown={(e) => start(e, i)} onPointerMove={move} onPointerUp={() => end(true)} onPointerCancel={() => end(false)}
                title="Faire glisser pour déplacer"
                className={`flex h-10 w-7 shrink-0 touch-none items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink ${dragged ? 'cursor-grabbing' : 'cursor-grab'}`}>
                <Icon name="grip" />
              </span>
            )}
            {children(r, i)}
            {/* On a phone the buttons sit in two columns (arrows, then edit/delete) to leave room for the text. */}
            <div className="grid shrink-0 grid-flow-col grid-rows-2 gap-x-0.5 sm:flex sm:items-center sm:gap-1">
              {sortable && (
                <>
                  <Button variant="ghost" size="sm" icon="arrow-up" aria-label={`Monter « ${r.title} »`} title="Monter"
                    data-move={`${r.id}-up`} disabled={i === 0} onClick={() => step(i, -1, r.id)} />
                  <Button variant="ghost" size="sm" icon="arrow-down" aria-label={`Descendre « ${r.title} »`} title="Descendre"
                    data-move={`${r.id}-down`} disabled={i === items.length - 1} onClick={() => step(i, 1, r.id)} />
                  <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
                </>
              )}
              <Button variant="ghost" size="sm" icon="edit" aria-label={`Modifier « ${r.title} »`} title="Modifier" onClick={() => onEdit(r)} />
              <Button variant="ghost" size="sm" icon="trash" aria-label={`Supprimer « ${r.title} »`} title="Supprimer" onClick={() => onDelete(r)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
