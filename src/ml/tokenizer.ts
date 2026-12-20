import type { TokenizerSnapshot } from './types';

export const DISPLAY_SPECIAL_MAP: Record<string, string> = {
  '\n': '↵',
  '\t': '⇥',
  ' ': '·',
};

export function formatTokenDisplay(ch: string): string {
  return DISPLAY_SPECIAL_MAP[ch] ?? ch;
}

export class CharTokenizer {
  public readonly useWords: boolean;
  public readonly chars: string[];
  public readonly vocabSize: number;
  public readonly charToId: Map<string, number>;
  public readonly unkId: number;

  constructor(chars: string[]) {
    const unique = Array.from(new Set(chars));
    if (unique.length === 0) {
      unique.push(' ');
    }
    this.useWords = unique.some(token => Array.from(token).length > 1);
    this.chars = unique;
    this.vocabSize = unique.length;
    this.charToId = new Map();
    unique.forEach((ch, idx) => this.charToId.set(ch, idx));
    this.unkId = this.charToId.get(' ') ?? 0;
  }

  static fromCorpus(corpus: string): CharTokenizer {
    const set = new Set<string>();
    for (const ch of corpus) {
      set.add(ch);
    }
    const sorted = Array.from(set).sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
    return new CharTokenizer(sorted);
  }

  static fromSerialized(chars: string[]): CharTokenizer {
    return new CharTokenizer(chars);
  }

  encode(text: string): number[] {
    const ids: number[] = [];
    // Match the ASCII word and number boundaries used during pretraining.
    // Retain the original character mode for custom corpora and old checkpoints.
    const units = this.useWords ? text.match(/[A-Za-z]+|[0-9]+|[^]/gu) ?? [] : text;
    for (const unit of units) {
      const id = this.charToId.get(unit);
      if (id !== undefined) ids.push(id);
      else for (const ch of unit) ids.push(this.charToId.get(ch) ?? this.unkId);
    }
    return ids;
  }

  decode(ids: number[]): string {
    let out = '';
    for (const id of ids) {
      out += this.chars[id] ?? '';
    }
    return out;
  }

  snapshot(corpus: string): TokenizerSnapshot {
    const counts = new Map<string, number>();
    let total = 0;
    for (const token of this.encode(corpus)) {
      const ch = this.chars[token];
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
      total += 1;
    }
    const frequencies = this.chars
      .map((char, id) => {
        const count = counts.get(char) ?? 0;
        return {
          char,
          id,
          count,
          share: total > 0 ? count / total : 0,
        };
      })
      .sort((a, b) => b.count - a.count || a.id - b.id);

    return {
      chars: [...this.chars],
      unkId: this.unkId,
      totalChars: Array.from(corpus).length,
      frequencies,
    };
  }

  toJSON(): { chars: string[] } {
    return { chars: [...this.chars] };
  }
}
