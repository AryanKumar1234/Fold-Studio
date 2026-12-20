import StudioWorker from './studio.worker.ts?worker&inline';
import type { Actions } from './studio.worker';

export class StudioClient {
  private worker = new StudioWorker();
  private serial = 0;
  private pending = new Map<number, {resolve:(value:any)=>void; reject:(reason:Error)=>void}>();
  private closed = false;

  constructor() {
    this.worker.onmessage = ({data}) => {
      const task = this.pending.get(data.id);
      if (!task) return;
      this.pending.delete(data.id);
      if (data.error) task.reject(new Error(data.error));
      else task.resolve(data.value);
    };
    this.worker.onerror = () => this.close();
  }

  run<K extends keyof Actions>(op:K, payload:Parameters<Actions[K]>[0], transfer:Transferable[] = []) {
    return new Promise<ReturnType<Actions[K]>>((resolve,reject) => {
      if (this.closed) return reject(new Error('Model worker unavailable. Reload Studio.'));
      const id = ++this.serial;
      this.pending.set(id, {resolve,reject});
      this.worker.postMessage({id, op, payload}, transfer);
    });
  }

  close() {
    this.closed = true;
    this.worker.terminate();
    for (const task of this.pending.values()) task.reject(new Error('Model replaced'));
    this.pending.clear();
  }
}
