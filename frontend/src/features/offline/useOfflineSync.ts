import { useEffect, useState } from "react";
import {
  offlineSyncService,
  type OfflineSyncState,
} from "./offlineSync.service";

export function useOfflineSync() {
  const [state, setState] = useState<OfflineSyncState>(() =>
    offlineSyncService.getState()
  );

  useEffect(() => {
    return offlineSyncService.subscribe(setState);
  }, []);

  return {
    ...state,
    syncNow: () => offlineSyncService.syncNow(),
    retryAll: () => offlineSyncService.retryAll(),
  };
}
