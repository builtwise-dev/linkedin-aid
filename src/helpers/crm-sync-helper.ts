import { CombinedGraphQLErrors } from '@apollo/client';

export interface CrmSaveFailure {
  reason: string;
  /** The CRM is out of reach, so trying the rest would fail as well. */
  stopsAll: boolean;
}

/** Between two saves; the API allows 20 in 10 seconds. */
export const CRM_SAVE_INTERVAL = 600;

export function getCrmSaveFailure(error: unknown): CrmSaveFailure {
  if (/too many requests|throttler/i.test(String(error))) {
    return { reason: 'the CRM is busy', stopsAll: true };
  }
  return CombinedGraphQLErrors.is(error)
    ? { reason: error.message, stopsAll: false }
    : { reason: 'the CRM could not be reached', stopsAll: true };
}

/** Waits until the next save may start. Each caller keeps its own pace. */
export function createSavePacer(interval = CRM_SAVE_INTERVAL) {
  let lastSaveAt = 0;

  return async () => {
    const pause = lastSaveAt + interval - Date.now();
    if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
    lastSaveAt = Date.now();
  };
}
