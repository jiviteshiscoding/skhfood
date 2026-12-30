import { useEffect, useState } from 'react';
import { offlineSyncService } from '../services/offlineSyncService';

const read = () => ({ isOffline: offlineSyncService.isOffline(), pending: offlineSyncService.getPendingCount() });

export function useOfflineStatus() {
  const [status, setStatus] = useState(read);
  useEffect(() => {
    setStatus(read());
    return offlineSyncService.subscribe(() => setStatus(read()));
  }, []);
  return status;
}
