import type { CharTokenizer } from './tokenizer';
import type { FoldTransformer } from './transformer';

// Use the same normalization for desktop and phone. English only for now.
export function normalizeQuestion(text: string) {
  return text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function readLessons(raw: string) {
  const pairs = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [answer, ...questions] = line.split('|');
    questions.pop(); // The last prompt is reserved for evaluation.
    for (const question of questions) pairs.set(question, answer);
  }
  return pairs;
}

const filler = new Set('a an is the are what does do how can tell about me my you your it i in to on for of and please pls explain define why mean means meaning work works used us would could briefly simple terms simply exactly give'.split(' '));
const terms = (q: string) => new Set(q.split(' ').filter(w => !filler.has(w))
  .map(w => w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
const actions = new Set(['save','export','load','install','remove','delete','write','fix','build','create']);

export function makeSupportIndex(pairs: Map<string, string>) {
  const index = Array.from(pairs, ([question, answer]) => ({ question, answer, words: terms(question) }));
  const frequency = new Map<string, number>();
  for (const row of index) {
    for (const word of row.words) frequency.set(word, 1 + (frequency.get(word) ?? 0));
  }
  const weight = (word: string) => Math.log((index.length + 1) / (1 + (frequency.get(word) ?? 0)));

  // Match only when meaningful terms agree. In particular a plain "what is"
  // or a greeting before an unrelated question must not count as evidence.
  return (question: string) => {
    const plain = question.replace(/^(?:(?:hi|hey|hello|ok) )?(?:fold |please )?/, '')
      .replace(/ (?:pls|please)$/, '');
    for (const q of [question, plain]) {
      const exact = pairs.get(q);
      if (exact) return { question: q, answer: exact };
    }
    const query = terms(plain);
    if (!query.size) return null;
    const verbs = [...query].filter(w => actions.has(w));
    let best = 0;
    let second = 0;
    let result: null | { question: string; answer: string } = null;
    for (const row of index) {
      if (verbs.some(w => !row.words.has(w))) continue;
      let common = 0;
      let total = 0;
      for (const w of query) {
        total += weight(w);
        if (row.words.has(w)) common += weight(w);
      }
      if (!common) continue;
      for (const w of row.words) if (!query.has(w)) total += weight(w);
      const score = common / total;
      if (score > best) {
        if (row.answer !== result?.answer) second = best;
        best = score;
        result = row;
      } else if (row.answer !== result?.answer) second = Math.max(second, score);
    }
    return best >= 0.48 && best - second >= 0.08 ? result : null;
  };
}

export function answerLocal(
  model: FoldTransformer, tokenizer: CharTokenizer, question: string, temperature: number,
  support: ReturnType<typeof makeSupportIndex>,
) {
  const q = normalizeQuestion(question);
  const unsure = { content: "I couldn't match that to a lesson. Try a short question about AI, programming, Android or study skills.", source: 'Topic check' };
  if (!q || q.length > 240) return unsure;
  const match = support(q);
  if (!match) return unsure;
  const generate = (input: string, topK: number) =>
    model.generate('Q: ' + input + '\nA: ', tokenizer, {
      maxNewTokens: 64, temperature, topK, seed: 42, stopToken: '\n',
    }).completion.trim();
  // No stored answer is returned here. Check the generated text against
  // the matched lesson and retry once with the closest known phrasing.
  const first = tokenizer.encode(q).length <= 24 ? generate(q, 3) : null;
  if (first === match.answer) {
    return { content: first, source: 'Model · checked' };
  }
  const retry = generate(match.question, 1);
  if (retry === match.answer) return { content: retry, source: 'Model · guided retry' };
  return { content: "I couldn't generate a reliable reply. Try rephrasing your question.", source: 'Reply check' };
}
