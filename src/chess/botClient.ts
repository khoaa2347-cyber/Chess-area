import { chooseBotMove, type BotDecision } from './bot';
import type { BotElo, ChessState } from './types';

let workerInstance: Worker | null = null;
let reqId = 1;
const pending = new Map<
  number,
  { resolve: (d: BotDecision) => void; reject: (err: Error) => void }
>();

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('./bot.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerInstance.onmessage = (e: MessageEvent<{ id: number; decision?: BotDecision; error?: string }>) => {
        const entry = pending.get(e.data.id);
        if (!entry) return;
        pending.delete(e.data.id);
        if (e.data.error || !e.data.decision) {
          entry.reject(new Error(e.data.error || 'Bot worker failed'));
        } else {
          entry.resolve(e.data.decision);
        }
      };
      workerInstance.onerror = () => {
        workerInstance = null;
      };
    } catch {
      return null;
    }
  }
  return workerInstance;
}

export function requestBotMove(
  state: ChessState,
  elo: BotElo,
  lastPredictedReplies: string[]
): Promise<BotDecision> {
  const worker = getWorker();
  if (!worker) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(chooseBotMove(state, elo, lastPredictedReplies));
      }, 60);
    });
  }

  const id = reqId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, state, elo, lastPredictedReplies });
  });
}
