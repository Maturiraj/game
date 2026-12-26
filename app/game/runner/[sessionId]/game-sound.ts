export type SoundName = 'good' | 'bad' | 'star' | 'hit' | 'gate'

const PREFERENCE = 'maturiraj:game-sound'
// [frekvencija, početak, trajanje]
const TONES: Record<SoundName, { wave: OscillatorType; volume: number; notes: Array<[number, number, number]> }> = {
  good: { wave: 'triangle', volume: 0.12, notes: [[523, 0, 0.12], [659, 0.09, 0.12], [784, 0.18, 0.22]] },
  bad: { wave: 'sawtooth', volume: 0.06, notes: [[196, 0, 0.16], [147, 0.14, 0.26]] },
  star: { wave: 'sine', volume: 0.09, notes: [[988, 0, 0.07], [1319, 0.06, 0.12]] },
  hit: { wave: 'square', volume: 0.06, notes: [[110, 0, 0.18]] },
  gate: { wave: 'sine', volume: 0.07, notes: [[392, 0, 0.1]] },
}

export function readSoundPreference() {
  try { return localStorage.getItem(PREFERENCE) === 'on' } catch { return false }
}

/** Kratki tonovi iz preglednika, bez zvučnih datoteka. Dok je zvuk isključen, ne stvara se ništa. */
export class GameSound {
  private context: AudioContext | null = null
  private enabled = false

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    try { localStorage.setItem(PREFERENCE, enabled ? 'on' : 'off') } catch { /* privatni način */ }
  }

  play(name: SoundName) {
    if (!this.enabled || typeof AudioContext === 'undefined') return
    this.context ??= new AudioContext()
    const context = this.context
    if (context.state === 'suspended') context.resume().catch(() => {})
    const { wave, volume, notes } = TONES[name]
    for (const [frequency, start, length] of notes) {
      const oscillator = context.createOscillator(), gain = context.createGain(), at = context.currentTime + start
      oscillator.type = wave; oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(volume, at + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(at); oscillator.stop(at + length + 0.02)
    }
  }

  close() { this.context?.close().catch(() => {}); this.context = null }
}
