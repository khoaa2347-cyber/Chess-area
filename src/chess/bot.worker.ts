import { chooseBotMove, type BotDecision } from './bot';
import type { BotElo, ChessState } from './types';

interface WorkerRequest {
  id: number;
  state: ChessState;
  elo: BotElo;
  lastPredictedReplies: string[];
}

interface WorkerResponse {
  id: number;
  decision?: BotDecision;
  error?: string;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, state, elo, lastPredictedReplies } = event.data;
  try {
    const decision = chooseBotMove(state, elo, lastPredictedReplies);
    const response: WorkerResponse = { id, decision };
    self.postMessage(response);
  } catch (err) {
    const response: WorkerResponse = {
      id,
      error: err instanceof Error ? err.message : 'Bot error',
    };
    self.postMessage(response);
  }
};
