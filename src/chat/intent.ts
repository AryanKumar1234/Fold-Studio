import {analyse,labels} from './features.ts';
import {weights} from './intentWeights.ts';

// Class scores only suggest a topic. The chat planner validates the slots,
// privacy, previous turn and online preference before any lookup can run.
export function predict(text:string) {
  const {features,found,tokens}=analyse(text);
  const scores=labels.map((_,i)=>features.reduce((s,f)=>s+(weights[f]?.[i]??0),0)/100);
  const best=Math.max(...scores);
  const confidence=1/scores.reduce((sum,n)=>sum+Math.exp(n-best),0);
  return {intent:labels[scores.indexOf(best)],confidence,found,tokens};
}
