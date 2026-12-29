import { Tone } from '../components/core/tone';

const toneColors = {
  [Tone.Neutral]: 'var(--text-2)',
  [Tone.Accent]: 'var(--accent-text)',
  [Tone.Brand]: 'var(--brand)',
  [Tone.Success]: 'var(--success)',
  [Tone.Warning]: 'var(--warning)',
  [Tone.Danger]: 'var(--danger)',
  [Tone.Info]: 'var(--info)',
  [Tone.Spell]: 'var(--spell)',
  [Tone.Monster]: 'var(--monster)',
  [Tone.Item]: 'var(--item)',
  [Tone.Rule]: 'var(--rule)',
  [Tone.World]: 'var(--world)',
  [Tone.Npc]: 'var(--npc)',
  [Tone.Doc]: 'var(--doc)',
  [Tone.Dm]: 'var(--dm)',
} as Record<Tone, string>;

export function toneColor(tone: Tone): string {
  return toneColors[tone];
}

export function toneText(tone: Tone): string {
  if (tone === Tone.Neutral) {
    return toneColors[tone];
  }

  return `color-mix(in srgb, ${toneColors[tone]} 70%, var(--text))`;
}

export function toneSoft(tone: Tone, percent = 14): string {
  if (tone === Tone.Neutral) {
    return 'var(--surface-3)';
  }

  return `color-mix(in srgb, ${toneColors[tone]} ${percent}%, transparent)`;
}
