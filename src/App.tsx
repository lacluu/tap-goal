import React, { useEffect, useRef, useState } from 'react';
import { UIManager } from './components/UIManager';
import { EditorDraft, GameController } from './controllers/GameController';
import { LEVELS } from './levels/levels';
import { GameSnapshot } from './managers/GameStateManager';
import { LocalStorageManager } from './managers/LocalStorageManager';
import { LevelData, MAX_REPOSITIONS, SaveData } from './types/game';

const INITIAL_SNAPSHOT: GameSnapshot = {
  levelId: 1,
  customLevelId: null,
  levelTitle: 'First Strike',
  levelCategory: 'Straight Shot',
  mode: 'challenge',
  state: 'PLACING',
  hasPlacedStriker: false,
  hasUsedInitialPlacement: false,
  repositionsLeft: MAX_REPOSITIONS,
  repositionsUsed: 0,
  chargePower: 0.68,
  strikerAngleDeg: 0,
  strikerEdgeOffset: 0,
  placementFaceMode: 'ball',
  shotTechnique: 'standard',
  loftRatio: 0,
  isSlingDragging: false,
  weatherMode: 'dynamic',
  activeWeather: 'breezy',
  lightingPresetId: 'daylight',
  wind: {
    x: 2.2,
    z: -0.4,
    gustStrength: 0.55,
    gustPhase: 0,
    speedKmh: 16,
    angleDeg: 100,
  },
  outcomeReason: '',
  shotBonusBanner: '',
  dailyDateKey: '',
  dailyScore: 0,
  shootout: null,
  cup: null,
  fullMatch: null,
  hasReplayAvailable: false,
  replayCount: 0,
  replayPaused: false,
  replaySpeed: 0.5,
  replayAngle: 'broadcast',
  replayProgress: 0,
  replayOutcomeLabel: '',
  replayDuration: 0,
  returnStateFromReplay: 'AIMING',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameController | null>(null);
  const [controllerReady, setControllerReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [currentLevel, setCurrentLevel] = useState<LevelData>(LEVELS[0]);
  const [editorDraft, setEditorDraft] = useState<EditorDraft | null>(null);
  const [saveData, setSaveData] = useState<SaveData>(() =>
    new LocalStorageManager().load()
  );

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new GameController(el, {
      onSaveDataChange: (nextSave) => setSaveData(nextSave),
      onWebglError: () => setWebglError(true),
      onEditorDraftChange: (draft) => setEditorDraft(draft),
      onLevelChange: (lvl) => setCurrentLevel(lvl),
    });

    const unsub = controller.stateManager.subscribe((nextSnap) => {
      setSnapshot(nextSnap);
    });

    const ok = controller.init();
    if (ok) {
      controllerRef.current = controller;
      setCurrentLevel(controller.getCurrentLevel());
      setControllerReady(true);
    }

    return () => {
      unsub();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#181B20] p-6 text-center text-[#F4F5F7]">
        <div className="max-w-md rounded-xl border border-white/12 bg-[#16191F] p-6">
          <h1 className="font-display text-3xl font-bold text-white">
            Paper Strike 3D
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            WebGL rendering is currently unavailable in this browser session.
            Please enable hardware acceleration or reload to play.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#CFD4DC]">
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full touch-none"
        aria-label="Paper Strike 3D tabletop stadium pitch"
      />

      {controllerReady && (
        <UIManager
          controller={controllerRef.current}
          snapshot={snapshot}
          saveData={saveData}
          levels={LEVELS}
          currentLevel={currentLevel}
          editorDraft={editorDraft}
        />
      )}
    </main>
  );
}
