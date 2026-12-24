export interface DragHandlers {
  moveBookmark(placeId: string, groupId: string | null, beforePlaceId: string | null): void;
  moveGroup(groupId: string, beforeGroupId: string | null): void;
}

interface Drag {
  kind: 'tile' | 'group';
  id: string;
}

interface Hit {
  groupId: string | null; // tiles only
  beforeId: string | null;
  markEl: HTMLElement;
  markClass: string;
}

const MARKS = ['rht-drop-before', 'rht-drop-after', 'rht-gdrop-before', 'rht-gdrop-after', 'rht-drop-zone'];

export function enableDragDrop(root: HTMLElement, h: DragHandlers): () => void {
  let drag: Drag | null = null;

  const clearMarks = () => {
    for (const cls of MARKS) {
      root.querySelectorAll(`.${cls}`).forEach((n) => n.classList.remove(cls));
    }
  };

  const finish = () => {
    drag = null;
    clearMarks();
    root.classList.remove('rht-dragging-tile', 'rht-dragging-group');
    root.querySelectorAll('.rht-dragging').forEach((n) => n.classList.remove('rht-dragging'));
  };

  function resolve(e: DragEvent): Hit | null {
    const t = e.target;
    if (!drag || !(t instanceof Element)) return null;

    if (drag.kind === 'tile') {
      const zone = t.closest<HTMLElement>('[data-drop-group]');
      if (!zone) return null;
      const groupId = zone.dataset.dropGroup || null; // '' = ungrouped
      const over = t.closest<HTMLElement>('.rht-tile');
      if (over && zone.contains(over)) {
        if (over.dataset.placeId === drag.id) return null; // dropping on itself
        const tiles = [...zone.querySelectorAll<HTMLElement>('.rht-tile')].filter(
          (x) => x.dataset.placeId !== drag!.id,
        );
        const i = tiles.indexOf(over);
        const r = over.getBoundingClientRect();
        const after = e.clientX > r.left + r.width / 2;
        const next = after ? tiles[i + 1] : over;
        return {
          groupId,
          beforeId: next?.dataset.placeId ?? null,
          markEl: over,
          markClass: after ? 'rht-drop-after' : 'rht-drop-before',
        };
      }
      return { groupId, beforeId: null, markEl: zone, markClass: 'rht-drop-zone' };
    }

    const panel = t.closest<HTMLElement>('.rht-group');
    if (!panel || panel.dataset.groupId === drag.id) return null;
    const panels = [...root.querySelectorAll<HTMLElement>('.rht-group')].filter(
      (p) => p.dataset.groupId !== drag!.id,
    );
    const i = panels.indexOf(panel);
    const r = panel.getBoundingClientRect();
    const after = e.clientY > r.top + r.height / 2;
    const next = after ? panels[i + 1] : panel;
    return {
      groupId: null,
      beforeId: next?.dataset.groupId ?? null,
      markEl: panel,
      markClass: after ? 'rht-gdrop-after' : 'rht-gdrop-before',
    };
  }

  const onDragStart = (e: DragEvent) => {
    const t = e.target;
    if (!(t instanceof Element) || !e.dataTransfer) return;

    const grip = t.closest<HTMLElement>('.rht-group-grip');
    const panel = grip?.closest<HTMLElement>('.rht-group') ?? null;
    const tile = grip ? null : t.closest<HTMLElement>('.rht-tile');

    let d: Drag;
    let source: HTMLElement;
    if (panel?.dataset.groupId) {
      d = { kind: 'group', id: panel.dataset.groupId };
      source = panel;
      e.dataTransfer.setDragImage(panel, 20, 20);
    } else if (tile?.dataset.placeId) {
      d = { kind: 'tile', id: tile.dataset.placeId };
      source = tile;
    } else {
      return;
    }

    drag = d;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', d.id); // Firefox needs data to start a drag
    requestAnimationFrame(() => {
      source.classList.add('rht-dragging');
      root.classList.add(d.kind === 'tile' ? 'rht-dragging-tile' : 'rht-dragging-group');
    });
  };

  const onDragOver = (e: DragEvent) => {
    if (!drag) return; // not our drag
    const hit = resolve(e);
    clearMarks();
    if (!hit) return;
    e.preventDefault(); // marks this as a valid drop target
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    hit.markEl.classList.add(hit.markClass);
  };

  const onDragLeave = (e: DragEvent) => {
    if (!(e.relatedTarget instanceof Node) || !root.contains(e.relatedTarget)) clearMarks();
  };

  const onDrop = (e: DragEvent) => {
    const d = drag;
    const hit = resolve(e);
    if (d && hit) {
      e.preventDefault();
      if (d.kind === 'tile') h.moveBookmark(d.id, hit.groupId, hit.beforeId);
      else h.moveGroup(d.id, hit.beforeId);
    }
    finish();
  };

  root.addEventListener('dragstart', onDragStart);
  root.addEventListener('dragover', onDragOver);
  root.addEventListener('dragleave', onDragLeave);
  root.addEventListener('drop', onDrop);
  root.addEventListener('dragend', finish);

  return () => {
    root.removeEventListener('dragstart', onDragStart);
    root.removeEventListener('dragover', onDragOver);
    root.removeEventListener('dragleave', onDragLeave);
    root.removeEventListener('drop', onDrop);
    root.removeEventListener('dragend', finish);
  };
}