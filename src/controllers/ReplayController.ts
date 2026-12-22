import {
  PhysicsEvent,
  ReplayCameraAngle,
  ReplayFrame,
  ReplayRecording,
  ReplaySpeed,
  ResolvedWeatherId,
  ShotSetupParams,
  Vec2,
  WindState,
} from '../types/game';

const MAX_RECORDING_SECONDS = 8.0;
const MAX_STORED_REPLAYS = 6;

export class ReplayController {
  private recordings: ReplayRecording[] = [];
  private activeRecording: ReplayRecording | null = null;
  private isRecording = false;
  private recElapsed = 0;
  private activeFrames: ReplayFrame[] = [];
  private activeEvents: PhysicsEvent[] = [];
  private recMeta: {
    levelId: number;
    levelTitle: string;
    strikerX: number;
    strikerZ: number;
    strikerAngle: number;
    ballStart: Vec2;
    shotSetup?: ShotSetupParams;
    wind?: WindState;
    weatherId?: ResolvedWeatherId;
  } | null = null;

  // Playback state
  private playing = false;
  private paused = false;
  private playbackTime = 0;
  private speed: ReplaySpeed = 0.5;
  private cameraAngle: ReplayCameraAngle = 'broadcast';

  beginCapture(meta: {
    levelId: number;
    levelTitle: string;
    strikerX: number;
    strikerZ: number;
    strikerAngle: number;
    ballStart: Vec2;
    shotSetup?: ShotSetupParams;
    wind?: WindState;
    weatherId?: ResolvedWeatherId;
  }) {
    this.isRecording = true;
    this.recElapsed = 0;
    this.activeFrames = [];
    this.activeEvents = [];
    this.recMeta = {
      ...meta,
      ballStart: { ...meta.ballStart },
      wind: meta.wind ? { ...meta.wind } : undefined,
    };
  }

  captureFrame(
    dt: number,
    frame: Omit<ReplayFrame, 't'>,
    events?: PhysicsEvent[]
  ) {
    if (!this.isRecording) return;
    if (this.recElapsed >= MAX_RECORDING_SECONDS) return;

    this.recElapsed += dt;
    this.activeFrames.push({
      t: this.recElapsed,
      ...frame,
      obstacleTilts: frame.obstacleTilts.map((ot) => ({ ...ot })),
    });
    if (events && events.length > 0) {
      this.activeEvents.push(...events);
    }
  }

  finishCapture(outcome: 'goal' | 'miss', outcomeLabel: string) {
    if (!this.isRecording || !this.recMeta) return;
    this.isRecording = false;

    if (this.activeFrames.length < 2) return;

    const reboundsCount = this.activeEvents.filter(
      (ev) =>
        ev.type === 'card_hit' ||
        ev.type === 'rail_hit' ||
        ev.type === 'post_hit' ||
        ev.type === 'blocker_hit'
    ).length;

    const recording: ReplayRecording = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      levelId: this.recMeta.levelId,
      levelTitle: this.recMeta.levelTitle,
      outcome,
      outcomeLabel,
      duration: this.activeFrames[this.activeFrames.length - 1].t,
      frames: this.activeFrames,
      events: this.activeEvents,
      strikerX: this.recMeta.strikerX,
      strikerZ: this.recMeta.strikerZ,
      strikerAngle: this.recMeta.strikerAngle,
      ballStart: this.recMeta.ballStart,
      shotSetup: this.recMeta.shotSetup,
      reboundsCount,
      wind: this.recMeta.wind,
      weatherId: this.recMeta.weatherId,
    };

    this.recordings.unshift(recording);
    if (this.recordings.length > MAX_STORED_REPLAYS) {
      this.recordings.length = MAX_STORED_REPLAYS;
    }
    this.activeRecording = recording;
  }

  cancelCapture() {
    this.isRecording = false;
    this.activeFrames = [];
    this.activeEvents = [];
  }

  getRecordings(): ReplayRecording[] {
    return this.recordings;
  }

  getLatestRecording(): ReplayRecording | null {
    return this.recordings[0] ?? null;
  }

  getActiveRecording(): ReplayRecording | null {
    return this.activeRecording;
  }

  loadExternalRecording(recording: ReplayRecording): ReplayRecording {
    this.recordings.unshift(recording);
    if (this.recordings.length > MAX_STORED_REPLAYS) {
      this.recordings.length = MAX_STORED_REPLAYS;
    }
    this.activeRecording = recording;
    this.playing = true;
    this.paused = false;
    this.playbackTime = 0;
    this.speed = 0.5;
    this.cameraAngle = 'broadcast';
    return recording;
  }

  startPlayback(recordingId?: string): ReplayRecording | null {
    const target = recordingId
      ? this.recordings.find((r) => r.id === recordingId) ?? this.recordings[0]
      : this.recordings[0];
    if (!target || target.frames.length < 2) return null;

    this.activeRecording = target;
    this.playing = true;
    this.paused = false;
    this.playbackTime = 0;
    this.speed = 0.5;
    this.cameraAngle = 'broadcast';
    return target;
  }

  stopPlayback() {
    this.playing = false;
    this.paused = false;
    this.playbackTime = 0;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
  }

  togglePaused(): boolean {
    this.paused = !this.paused;
    return this.paused;
  }

  getSpeed(): ReplaySpeed {
    return this.speed;
  }

  setSpeed(speed: ReplaySpeed) {
    this.speed = speed;
  }

  getCameraAngle(): ReplayCameraAngle {
    return this.cameraAngle;
  }

  setCameraAngle(angle: ReplayCameraAngle) {
    this.cameraAngle = angle;
  }

  getProgress(): number {
    if (!this.activeRecording || this.activeRecording.duration <= 0) return 0;
    return Math.max(
      0,
      Math.min(1, this.playbackTime / this.activeRecording.duration)
    );
  }

  seekProgress(progress: number) {
    if (!this.activeRecording) return;
    const p = Math.max(0, Math.min(1, progress));
    this.playbackTime = p * this.activeRecording.duration;
  }

  stepAndSample(dt: number): { frame: ReplayFrame; progress: number } | null {
    if (!this.playing || !this.activeRecording) return null;
    const rec = this.activeRecording;
    const dur = Math.max(0.001, rec.duration);

    if (!this.paused) {
      this.playbackTime += dt * this.speed;
      if (this.playbackTime > dur) {
        // Loop smoothly with slight pause feel at end
        this.playbackTime = 0;
      }
    }

    const frame = this.sampleAtTime(rec, this.playbackTime);
    return {
      frame,
      progress: Math.max(0, Math.min(1, this.playbackTime / dur)),
    };
  }

  private sampleAtTime(rec: ReplayRecording, t: number): ReplayFrame {
    const frames = rec.frames;
    if (t <= frames[0].t) return frames[0];
    const last = frames[frames.length - 1];
    if (t >= last.t) return last;

    // Binary search for bracketing frames
    let lo = 0;
    let hi = frames.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].t <= t) lo = mid;
      else hi = mid;
    }

    const a = frames[lo];
    const b = frames[hi];
    const span = Math.max(1e-5, b.t - a.t);
    const u = Math.max(0, Math.min(1, (t - a.t) / span));

    const lerp = (x: number, y: number) => x + (y - x) * u;

    return {
      t,
      ballX: lerp(a.ballX, b.ballX),
      ballY: lerp(a.ballY, b.ballY),
      ballZ: lerp(a.ballZ, b.ballZ),
      ballRx: lerp(a.ballRx, b.ballRx),
      ballRy: lerp(a.ballRy, b.ballRy),
      ballRz: lerp(a.ballRz, b.ballRz),
      strikerX: lerp(a.strikerX, b.strikerX),
      strikerZ: lerp(a.strikerZ, b.strikerZ),
      strikerAngle: lerp(a.strikerAngle, b.strikerAngle),
      strikerVisible: u < 0.5 ? a.strikerVisible : b.strikerVisible,
      strikerCompression: lerp(a.strikerCompression, b.strikerCompression),
      strikerTilt: lerp(a.strikerTilt, b.strikerTilt),
      strikerLunge: lerp(a.strikerLunge, b.strikerLunge),
      netShake: lerp(a.netShake, b.netShake),
      obstacleTilts: a.obstacleTilts.map((ot, i) => {
        const bt = b.obstacleTilts[i] ?? ot;
        return {
          tiltX: lerp(ot.tiltX, bt.tiltX),
          tiltZ: lerp(ot.tiltZ, bt.tiltZ),
        };
      }),
    };
  }
}
