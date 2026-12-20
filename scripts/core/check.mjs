// Exercise the exact weights and vocabulary embedded in the offline build.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {FoldTransformer} from '../../src/ml/transformer.ts';
import {CharTokenizer} from '../../src/ml/tokenizer.ts';
import {answerLocal, makeSupportIndex, readLessons} from '../../src/ml/localChat.ts';

const raw = readFileSync('scripts/core/lessons.txt', 'utf8');
const pairs = readLessons(raw);
const support = makeSupportIndex(pairs);
const meta = JSON.parse(readFileSync('src/ml/pretrained-meta.json'));
const weights = readFileSync('public' + meta.weightsUrl);
const tok = CharTokenizer.fromSerialized(meta.tokenizer.chars);
const model = new FoldTransformer(meta.modelConfig);
assert.equal(tok.vocabSize, meta.modelConfig.vocabSize);
assert.equal(meta.parameterCount, model.parameterCount);
assert.equal(pairs.size, meta.basePrompts);
const floats = new Float32Array(weights.buffer, weights.byteOffset, weights.length / 4);
assert.ok(floats.every(Number.isFinite));
model.loadWeightsBinary(floats);
for (const q of ['hi','hello','how are you','who are you','can you run offline','how does attention work','how do i build an android screen','what is python']) {
  const reply = model.generate('Q: '+q+'\nA: ',tok,{temperature:0.25,topK:3,seed:42,stopToken:'\n'});
  console.log(q, reply.completion);
  assert.equal(reply.completion,pairs.get(q));
}
for (const temp of [.25,1.5]) {
  const result = answerLocal(model,tok,'Hi!',temp,support);
  assert.equal(result.content,pairs.get('hi'));
  console.log(temp,result);
}
for (const input of ['hi what is the capital of france','what is quasar spectroscopy','!!!','how to make pancakes','what is 83 + 127']) {
  assert.equal(answerLocal(model,tok,input,.25,support).source,'Topic check');
}
if (process.argv.includes('--held')) {
  let correct = 0, incorrect = 0, abstained = 0;
  const counts = {};
  for (const line of raw.trim().split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const fields = line.split('|');
    const q = fields.at(-1);
    assert(!pairs.has(q));
    const {source,content} = answerLocal(model,tok,q,.25,support);
    counts[source] = (counts[source] || 0)+1;
    if (content === fields[0]) correct++;
    else if (source.endsWith('check')) abstained++;
    else { incorrect++; console.log('Mismatch',q,content); }
  }
  console.log({correct,incorrect,abstained,counts});
}
