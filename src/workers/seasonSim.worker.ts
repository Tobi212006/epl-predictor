import type { SeasonContextData } from '../types/tactical';
import { runSeasonMonteCarlo } from '../engine/seasonMonteCarlo';

interface WorkerRequest {
  ctx: SeasonContextData;
  simulations: number;
  seed: number;
  homeAdvantageBoost?: number;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  try {
    const result = runSeasonMonteCarlo(event.data.ctx, {
      simulations: event.data.simulations,
      seed: event.data.seed,
      homeAdvantageBoost: event.data.homeAdvantageBoost ?? 0,
    });
    self.postMessage({ ok: true, result });
  } catch (err) {
    self.postMessage({ ok: false, error: (err as Error).message });
  }
};
