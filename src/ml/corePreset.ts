import raw from '../../scripts/core/lessons.txt?raw';
import { makeSupportIndex, readLessons } from './localChat';
import type { DatasetPreset } from './types';

const lessons = readLessons(raw);
export const support = makeSupportIndex(lessons);
export const CORE_PRESET: DatasetPreset = {
  id: 'fold-chat',
  name: 'Fold Chat',
  domain: 'Offline',
  description: 'Restore the bundled model. These base prompts were expanded with greetings and polite variants for training.',
  text: Array.from(lessons, ([q, a]) => 'Q: ' + q + '\nA: ' + a).join('\n\n'),
  samplePrompt: 'Q: hi\nA: ',
};
