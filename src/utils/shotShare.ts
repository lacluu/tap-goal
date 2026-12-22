import {
  CustomLevelData,
  ResolvedWeatherId,
  SavedShot,
  ShotTechnique,
  WindState,
} from '../types/game';

interface CompactShotPayload {
  v: 1;
  t: string;
  l: number;
  lt: string;
  c?: CustomLevelData;
  sx: number;
  sz: number;
  a: number;
  p: number;
  pid: string;
  bid: string;
  o: 'goal' | 'miss';
  ol: string;
  rc: number;
  w?: WindState;
  wi?: ResolvedWeatherId;
  tq?: ShotTechnique;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64u: string): string {
  const padLen = (4 - (b64u.length % 4)) % 4;
  const b64 = (b64u + '='.repeat(padLen)).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeShotShareCode(
  shot: Omit<SavedShot, 'id' | 'createdAt'> | SavedShot
): string {
  const payload: CompactShotPayload = {
    v: 1,
    t: shot.title,
    l: shot.levelId,
    lt: shot.levelTitle,
    sx: r3(shot.strikerX),
    sz: r3(shot.strikerZ),
    a: Math.round(shot.angleDeg),
    p: r3(shot.power),
    pid: shot.playerId,
    bid: shot.ballId,
    o: shot.outcome,
    ol: shot.outcomeLabel,
    rc: shot.reboundsCount,
  };
  if (shot.customLevel) {
    payload.c = shot.customLevel;
  }
  if (shot.wind) {
    payload.w = {
      x: r3(shot.wind.x),
      z: r3(shot.wind.z),
      gustStrength: r3(shot.wind.gustStrength),
      gustPhase: r3(shot.wind.gustPhase),
      speedKmh: Math.round(shot.wind.speedKmh),
      angleDeg: Math.round(shot.wind.angleDeg),
    };
  }
  if (shot.weatherId) {
    payload.wi = shot.weatherId;
  }
  if (shot.technique && shot.technique !== 'standard') {
    payload.tq = shot.technique;
  }
  return `PS3D-${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeShotShareCode(rawInput: string): SavedShot | null {
  try {
    let token = rawInput.trim();
    if (!token) return null;

    // Accept full URLs containing ?shot=...
    if (token.includes('shot=')) {
      const match = token.match(/[?&#]shot=([^&#]+)/);
      if (match && match[1]) {
        token = decodeURIComponent(match[1]);
      }
    }

    if (token.startsWith('PS3D-')) {
      token = token.slice(5);
    }

    const parsed = JSON.parse(fromBase64Url(token)) as Partial<CompactShotPayload>;
    if (
      parsed.v !== 1 ||
      typeof parsed.l !== 'number' ||
      typeof parsed.sx !== 'number' ||
      typeof parsed.sz !== 'number' ||
      typeof parsed.a !== 'number' ||
      typeof parsed.p !== 'number' ||
      !Number.isFinite(parsed.sx) ||
      !Number.isFinite(parsed.sz) ||
      !Number.isFinite(parsed.a) ||
      !Number.isFinite(parsed.p)
    ) {
      return null;
    }

    return {
      id: `shot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: typeof parsed.t === 'string' && parsed.t ? parsed.t : 'Shared Shot',
      levelId: parsed.l,
      levelTitle:
        typeof parsed.lt === 'string' && parsed.lt
          ? parsed.lt
          : `Level ${parsed.l}`,
      customLevel: parsed.c,
      strikerX: parsed.sx,
      strikerZ: parsed.sz,
      angleDeg: parsed.a,
      power: Math.max(0.05, Math.min(1, parsed.p)),
      playerId: typeof parsed.pid === 'string' ? parsed.pid : 'classic_10',
      ballId: typeof parsed.bid === 'string' ? parsed.bid : 'classic_pentagon',
      outcome: parsed.o === 'goal' ? 'goal' : 'miss',
      outcomeLabel: typeof parsed.ol === 'string' ? parsed.ol : 'Shared Shot',
      reboundsCount: typeof parsed.rc === 'number' ? parsed.rc : 0,
      wind: parsed.w,
      weatherId: parsed.wi,
      technique: parsed.tq,
      createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function buildShotShareUrl(
  shot: Omit<SavedShot, 'id' | 'createdAt'> | SavedShot
): string {
  const code = encodeShotShareCode(shot);
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return `${base}?shot=${encodeURIComponent(code)}`;
}
