// Node 22.18+ with built-in TypeScript support. No chat guard or retrieval here.
import {readFileSync} from 'node:fs';
import {FoldTransformer} from '../../src/ml/transformer.ts';
import {CharTokenizer} from '../../src/ml/tokenizer.ts';
const dir=process.argv[2] || 'build/core';
const read=name=>readFileSync(dir+'/'+name);
const meta=JSON.parse(read('meta.json'));
const b=read('weights.bin');
const model=new FoldTransformer(meta.modelConfig);
model.loadWeightsBinary(new Float32Array(b.buffer,b.byteOffset,b.length/4));
const tokenizer=CharTokenizer.fromSerialized(meta.tokenizer.chars);
const held=JSON.parse(read('held.json'));
const topics=JSON.parse(read('examples.json'));
const known=new Set(Object.values(topics));
const answer=(q,temperature=0.25)=>model.generate('Q: '+q+'\nA: ',tokenizer,{temperature,seed:42,topK:3,maxNewTokens:64,stopToken:'\n'}).completion;
console.log('Step',meta.step,model.parameterCount,'parameters');
for (const q of ['hi','hello','how are you','who are you','can you run offline','how does attention work','how do i build an android screen','what is python','what is the capital of france','give me some tips for my exam']) {
  const t=performance.now();
  console.log(q,answer(q),Math.round(performance.now()-t)+'ms');
}
console.log('Hi at 1.50:',answer('hi',1.5));
for(const data of [held,...(process.argv.includes('--base')?[topics]:[])]){
 let exact=0,wellFormed=0,n=0;
 for(const [q,a] of Object.entries(data)){
  const reply=answer(q);
  n++;
  if (a===reply)exact++;
  else if (process.argv.includes('--errors'))console.log(q,'=>',reply);
  if (known.has(reply))wellFormed++;
 }
 console.log({n,exact,wellFormed});
}
