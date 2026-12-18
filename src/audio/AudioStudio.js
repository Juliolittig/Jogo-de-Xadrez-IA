import { readStorage, writeStorage } from '../storage.js';

const KEY = 'xadrez3d.audio.v1';
const defaults = { sounds: true, music: false, volume: 0.45, musicVolume: 0.25, track: 'calm', effects: true };
const tracks = {
  calm: {
    melody: [261.63, 329.63, 392, 493.88, 392, 329.63, 293.66, 392],
    roots: [130.81, 110, 146.83, 123.47], beat: 0.48
  },
  night: {
    melody: [293.66, 349.23, 440, 392, 349.23, 293.66, 261.63, 220],
    roots: [146.83, 123.47, 110, 130.81], beat: 0.65
  },
  focus: {
    melody: [329.63, 392, 493.88, 392, 349.23, 440, 523.25, 440],
    roots: [164.81, 130.81, 146.83, 123.47], beat: 0.36
  }
};

// No Ubuntu, a saída nativa evita depender da ativação do WebKit.
export class AudioStudio {
  constructor() {
    this.settings = { ...defaults, ...readStorage(KEY) };
    this.context = null;
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
    this.musicBus = null;
    this.status = 'Áudio aguardando reprodução.';
    this.nativeInvoke = window.__TAURI__?.core?.invoke?.bind(window.__TAURI__.core);
    this.nativeQueue = Promise.resolve();
    this.unlock = async () => {
      if (this.nativeInvoke) return true;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) { this.report('Áudio indisponível neste navegador.'); return false; }
      try {
        if (!this.context) {
          this.context = new AudioContext();
          this.musicBus = this.context.createGain();
          this.musicBus.connect(this.context.destination);
        }
        if (this.context.state !== 'running') await this.context.resume();
        this.updateMusic();
        return this.context.state === 'running';
      } catch {
        this.report('Não foi possível iniciar o áudio. Tente clicar em Testar som.');
        return false;
      }
    };
    this.visibility = () => {
      if (this.nativeInvoke) this.syncNative();
      else if (document.hidden) this.stopMusic();
      else if (this.context?.state === 'running') this.updateMusic();
    };
    for (const event of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(event, this.unlock);
    document.addEventListener('visibilitychange', this.visibility);
    if (this.nativeInvoke && this.settings.music) this.syncNative();
  }

  report(message) {
    this.status = message;
    document.dispatchEvent(new CustomEvent('xadrez-audio-status', { detail: message }));
  }

  nativeCommand(command, args) {
    const result = this.nativeQueue.then(() => this.nativeInvoke(command, args)).then(() => {
      this.report('Saída de áudio nativa disponível.');
      return true;
    }).catch((error) => {
      this.report(typeof error === 'string' ? error : 'Não foi possível reproduzir o áudio.');
      return false;
    });
    this.nativeQueue = result.then(() => {});
    return result;
  }

  syncNative() {
    return this.nativeCommand('desktop_audio_configure', {
      music: Boolean(this.settings.music && !document.hidden),
      track: this.settings.track,
      musicVolume: this.settings.musicVolume
    });
  }

  configure(settings) {
    if (settings.track && settings.track !== this.settings.track) {
      this.step = 0;
      if (this.context) this.nextTime = this.context.currentTime + 0.04;
    }
    this.settings = { ...this.settings, ...settings };
    writeStorage(KEY, this.settings);
    if (this.nativeInvoke) this.syncNative();
    else this.updateMusic();
  }

  tone(frequency, start, duration, volume, type = 'sine', destination = this.context?.destination) {
    if (!this.context || !destination || volume <= 0) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(0.06, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  async play(event = 'move', force = false) {
    if (!force && !this.settings.sounds) return false;
    const volume = Math.max(0, Math.min(1, this.settings.volume));
    if (!volume) { if (force) this.report('Aumente o volume dos sons para testar.'); return false; }
    if (this.nativeInvoke) return this.nativeCommand('desktop_audio_play', { event, volume });
    if (!await this.unlock()) return false;
    const now = this.context.currentTime + 0.01;
    const notes = {
      move: [[330, 0, 0.09], [495, 0.025, 0.12]],
      capture: [[220, 0, 0.13], [330, 0.045, 0.15]],
      check: [[440, 0, 0.16], [659, 0.10, 0.2]],
      end: [[392, 0, 0.23], [523, 0.13, 0.23], [659, 0.26, 0.38]],
      select: [[440, 0, 0.07]],
      success: [[523, 0, 0.13], [659, 0.1, 0.2]],
      retry: [[294, 0, 0.15]]
    };
    for (const [frequency, offset, duration] of notes[event] ?? notes.move) {
      this.tone(frequency, now + offset, duration, volume * 0.22, 'sine');
    }
    if (force) this.report('Som de teste enviado.');
    return true;
  }

  updateMusic() {
    if (!this.context || !this.musicBus) return;
    const enabled = this.settings.music && !document.hidden;
    this.musicBus.gain.setTargetAtTime(enabled ? Math.max(0, Math.min(1, this.settings.musicVolume)) : 0, this.context.currentTime, 0.06);
    if (!enabled) { this.stopMusic(); return; }
    if (this.timer || this.context.state !== 'running') return;
    this.nextTime = this.context.currentTime + 0.06;
    const schedule = () => {
      const now = this.context.currentTime;
      if (this.nextTime < now) this.nextTime = now + 0.03;
      while (this.nextTime < now + 0.3) {
        const track = tracks[this.settings.track] ?? tracks.calm;
        const root = track.roots[Math.floor(this.step / 8) % track.roots.length];
        if (this.step % 8 === 0) {
          for (const note of [root, root * 1.5, root * 2]) {
            this.tone(note, this.nextTime, track.beat * 7.8, 0.035, 'sine', this.musicBus);
          }
        }
        this.tone(track.melody[this.step % track.melody.length] * (root / track.roots[0]), this.nextTime, track.beat * 1.8, 0.035, 'sine', this.musicBus);
        this.nextTime += track.beat;
        this.step++;
      }
    };
    schedule();
    this.timer = setInterval(schedule, 100);
  }

  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.musicBus && this.context) this.musicBus.gain.setTargetAtTime(0, this.context.currentTime, 0.05);
  }

  dispose() {
    this.stopMusic();
    for (const event of ['pointerdown', 'pointerup', 'click', 'keydown']) document.removeEventListener(event, this.unlock);
    if (this.nativeInvoke) this.nativeQueue.then(() => this.nativeInvoke('desktop_audio_stop')).catch(() => {});
    document.removeEventListener('visibilitychange', this.visibility);
    this.context?.close().catch(() => {});
  }
}
