import { useEffect, useRef, useState } from 'react';
import { GameController } from '../controllers/GameController';
import type { CustomLevelData } from '../types/game';

export function useCustomMapPreviews(levels: CustomLevelData[], visible: boolean) {
  const cache = useRef(new Map<string, { updatedAt: number; image: string }>());
  const [, refresh] = useState(0);

  useEffect(() => {
    const previews = cache.current;
    const ids = new Set(levels.map((level) => level.customId));
    for (const id of previews.keys()) {
      if (!ids.has(id)) previews.delete(id);
    }
    if (!visible) return;

    const pending = levels.filter((level) => previews.get(level.customId)?.updatedAt !== level.updatedAt);
    if (!pending.length) return;
    let renderer: ReturnType<typeof GameController.createMapPreviewRenderer> = null;
    let frame = 0;

    function renderNext() {
      renderer ??= GameController.createMapPreviewRenderer();
      if (!renderer) return;
      const level = pending.shift()!;
      try {
        const image = renderer.render(level);
        previews.set(level.customId, { updatedAt: level.updatedAt, image });
        refresh((n) => n + 1);
      } finally {
        if (pending.length) frame = requestAnimationFrame(renderNext);
        else release();
      }
    }

    function release() {
      renderer?.dispose();
      renderer = null;
    }

    frame = requestAnimationFrame(renderNext);
    return () => {
      cancelAnimationFrame(frame);
      release();
    };
  }, [levels, visible]);

  return (level: CustomLevelData) => {
    const preview = cache.current.get(level.customId);
    return preview?.updatedAt === level.updatedAt ? preview.image : undefined;
  };
}
