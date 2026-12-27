import { VOICE_LINES } from '../data/voiceManifest';

type SpriteMap = Record<string, Array<[number, number]>>;
export type VoicePriority = 'ambient' | 'combat' | 'dialogue' | 'story';

const PRIO_RANK: Record<VoicePriority, number> = {
  ambient: 1,
  combat: 2,
  dialogue: 3,
  story: 4,
};

interface QueuedVoice {
  voiceId: string;
  priority: VoicePriority;
  onStart?: (who: string) => void;
  onEnd?: () => void;
}

export class SoundEngine {
  ctx: AudioContext | null = null;
  muted = false;

  voiceVolume = 1.0;
  musicVolume = 0.25;
  sfxVolume = 0.65;

  themeAudio: HTMLAudioElement | null = null;
  activeVoice: HTMLAudioElement | null = null;
  activePriority: VoicePriority = 'ambient';
  activeWho = '';
  inCombat = false;

  private queue: QueuedVoice[] = [];
  private gapTimer: number | null = null;
  private subTimer: number | null = null;
  private lastAmbientAt = 0;

  buffers = new Map<string, AudioBuffer>();
  sprites = new Map<string, SpriteMap>();

  onSubtitle: ((speaker: string, text: string, active: boolean, who: string) => void) | null = null;

  async init() {
    const packs = ['bell', 'bera', 'cries', 'fx', 'hoof', 'whip', 'wild'];
    await Promise.all(
      packs.map(async (name) => {
        try {
          const r = await fetch(`/sound/${name}.json`);
          if (r.ok) this.sprites.set(name, await r.json());
        } catch {}
      })
    );
  }

  ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startTheme() {
    if (!this.themeAudio) {
      this.themeAudio = new Audio('/sound/theme.ogg');
      this.themeAudio.loop = true;
    }
    this.syncMusicGain();
    if (!this.muted) {
      this.themeAudio.play().catch(() => {});
    }
  }

  setVolumes(voice: number, music: number, sfx: number) {
    this.voiceVolume = Math.max(0, Math.min(1, voice));
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.activeVoice) {
      this.activeVoice.volume = this.muted ? 0 : this.voiceVolume;
    }
    this.syncMusicGain();
  }

  private syncMusicGain() {
    if (!this.themeAudio) return;
    if (this.muted) {
      this.themeAudio.volume = 0;
      return;
    }
    const base = this.inCombat ? Math.min(1, this.musicVolume * 1.45) : this.musicVolume;
    // Duck music to 35% whenever a Sinhala voice line is speaking so every syllable is crystal-clear!
    const duck = this.activeVoice ? 0.35 : 1.0;
    this.themeAudio.volume = Math.max(0, Math.min(1, base * duck));
  }

  setCombatMusicIntensity(inCombat: boolean) {
    if (this.inCombat !== inCombat) {
      this.inCombat = inCombat;
      this.syncMusicGain();
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.themeAudio) {
      if (this.muted) this.themeAudio.pause();
      else {
        this.syncMusicGain();
        this.themeAudio.play().catch(() => {});
      }
    }
    if (this.muted && this.activeVoice) {
      this.activeVoice.volume = 0;
    } else if (!this.muted && this.activeVoice) {
      this.activeVoice.volume = this.voiceVolume;
    }
    return this.muted;
  }

  private async getBuffer(pack: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(pack)) return this.buffers.get(pack)!;
    const ctx = this.ensureContext();
    try {
      const url = pack === 'steps' ? '/sound/feet/steps.ogg' : `/sound/${pack}.ogg`;
      const arr = await fetch(url).then((r) => r.arrayBuffer());
      const buf = await ctx.decodeAudioData(arr);
      this.buffers.set(pack, buf);
      return buf;
    } catch {
      return null;
    }
  }

  async playSprite(pack: string, key?: string, relVolume = 0.7, rate = 1.0) {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    const buf = await this.getBuffer(pack);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1, relVolume * this.sfxVolume * 1.35);
    src.connect(gain);
    gain.connect(ctx.destination);

    const map = this.sprites.get(pack);
    if (map) {
      const list = (key && map[key]) || Object.values(map)[0];
      if (list && list.length > 0) {
        const [offset, dur] = list[Math.floor(Math.random() * list.length)];
        src.start(0, offset, dur);
        return;
      }
    }
    src.start(0, 0, Math.min(0.65, buf.duration));
  }

  isBusy(): boolean {
    return !!this.activeVoice || this.queue.length > 0;
  }

  /**
   * Smart Priority Sinhala Voice System:
   * - 'ambient' lines never interrupt active voices and respect a polite cooldown.
   * - 'combat' lines never interrupt 'dialogue' or 'story'.
   * - 'dialogue' & 'story' sequences chain cleanly with natural 420ms breath pauses!
   */
  speak(
    voiceId: string,
    onEnd?: () => void,
    priority: VoicePriority = 'dialogue',
    onStart?: (who: string) => void
  ) {
    const line = VOICE_LINES[voiceId];
    if (!line) {
      onEnd?.();
      return;
    }

    const now = performance.now();
    if (priority === 'ambient') {
      if (this.isBusy() || now - this.lastAmbientAt < 9000) {
        onEnd?.();
        return;
      }
      this.lastAmbientAt = now;
    }

    if (priority === 'combat' && this.activeVoice && PRIO_RANK[this.activePriority] >= PRIO_RANK.dialogue) {
      return;
    }

    // If a higher-priority dialogue/story arrives while an ambient/combat bark is playing, gently replace it
    if (this.activeVoice && PRIO_RANK[priority] > PRIO_RANK[this.activePriority]) {
      this.stopCurrentVoiceOnly();
      this.queue = this.queue.filter((q) => PRIO_RANK[q.priority] >= PRIO_RANK[priority]);
    }

    this.queue.push({ voiceId, priority, onStart, onEnd });
    if (!this.activeVoice && !this.gapTimer) {
      this.playNextInQueue();
    }
  }

  speakSequence(voiceIds: string[], priority: VoicePriority = 'story', onAllDone?: () => void) {
    // Clear lower-priority chatter before a story sequence
    if (this.activeVoice && PRIO_RANK[priority] > PRIO_RANK[this.activePriority]) {
      this.stopCurrentVoiceOnly();
    }
    this.queue = this.queue.filter((q) => PRIO_RANK[q.priority] > PRIO_RANK[priority]);

    voiceIds.forEach((id, idx) => {
      this.queue.push({
        voiceId: id,
        priority,
        onEnd: idx === voiceIds.length - 1 ? onAllDone : undefined,
      });
    });
    if (!this.activeVoice && !this.gapTimer) {
      this.playNextInQueue();
    }
  }

  private stopCurrentVoiceOnly() {
    if (this.activeVoice) {
      this.activeVoice.onended = null;
      this.activeVoice.onerror = null;
      this.activeVoice.pause();
      this.activeVoice = null;
    }
    if (this.subTimer) {
      clearTimeout(this.subTimer);
      this.subTimer = null;
    }
    if (this.gapTimer) {
      clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    this.activeWho = '';
    this.syncMusicGain();
  }

  private playNextInQueue() {
    const item = this.queue.shift();
    if (!item) {
      this.activeWho = '';
      this.onSubtitle?.('', '', false, '');
      this.syncMusicGain();
      return;
    }

    const line = VOICE_LINES[item.voiceId];
    if (!line) {
      item.onEnd?.();
      this.playNextInQueue();
      return;
    }

    this.activePriority = item.priority;
    this.activeWho = line.who;
    item.onStart?.(line.who);
    this.onSubtitle?.(line.speaker, line.text, true, line.who);

    const advanceAfterBreath = () => {
      this.activeVoice = null;
      this.activeWho = '';
      this.syncMusicGain();
      item.onEnd?.();
      if (this.queue.length > 0) {
        // Natural 420ms human breath pause between consecutive lines!
        this.gapTimer = window.setTimeout(() => {
          this.gapTimer = null;
          this.playNextInQueue();
        }, 420);
      } else {
        this.onSubtitle?.(line.speaker, line.text, false, '');
      }
    };

    if (this.muted || this.voiceVolume <= 0.01) {
      const readMs = Math.max(2600, Math.min(6500, line.text.length * 75));
      this.subTimer = window.setTimeout(advanceAfterBreath, readMs);
      return;
    }

    const audio = new Audio(`/${line.url}`);
    audio.preload = 'auto';
    audio.playbackRate = 1.0; // Strictly natural 1.0x studio human speed!
    audio.volume = this.voiceVolume;
    this.activeVoice = audio;
    this.syncMusicGain();

    audio.onended = advanceAfterBreath;
    audio.onerror = () => {
      this.subTimer = window.setTimeout(advanceAfterBreath, 3400);
    };
    audio.play().catch(() => {
      this.subTimer = window.setTimeout(advanceAfterBreath, 3400);
    });
  }
}
