import AsyncStorage from '@react-native-async-storage/async-storage';

const QUEUE_STORAGE_KEY = '@CAMS_VISIT_QUEUE';

export interface QueuedVisit {
  id: string;
  caseId: string;
  customerId: string;
  type: 'FIELD_VISIT' | 'PAYMENT' | 'PTP';
  outcome: string;
  notes?: string;
  amount?: number; // for payment logs
  paymentMethod?: string; // for payment logs
  promisedDate?: string; // for promise logs
  gpsLocation: { lat: number; lng: number };
  timestamp: string;
}

export const SyncQueueService = {
  /**
   * Enqueues a visit activity or payment to local storage when offline
   */
  async enqueueVisit(visit: Omit<QueuedVisit, 'id' | 'timestamp'>): Promise<void> {
    try {
      const queueJson = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      const queue: QueuedVisit[] = queueJson ? JSON.parse(queueJson) : [];

      const newVisit: QueuedVisit = {
        ...visit,
        id: Math.random().toString(36).substring(2, 9),
        timestamp: new Date().toISOString(),
      };

      queue.push(newVisit);
      await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
      console.log(`[Offline Sync] Enqueued item successfully. Queue size: ${queue.length}`);
    } catch (error) {
      console.error('[Offline Sync] Failed to enqueue visit:', error);
      throw error;
    }
  },

  /**
   * Gets the list of all currently queued offline items
   */
  async getQueue(): Promise<QueuedVisit[]> {
    try {
      const queueJson = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      return queueJson ? JSON.parse(queueJson) : [];
    } catch (error) {
      console.error('[Offline Sync] Failed to retrieve queue:', error);
      return [];
    }
  },

  /**
   * Pushes all local queued records to the Next.js server API
   * Cleans up synced items only upon a successful HTTP 200/201 response.
   */
  async syncQueue(backendUrl: string): Promise<{ successCount: number; failedCount: number }> {
    let successCount = 0;
    let failedCount = 0;

    try {
      const queue = await this.getQueue();
      if (queue.length === 0) {
        console.log('[Offline Sync] Queue is empty. Nothing to sync.');
        return { successCount, failedCount };
      }

      console.log(`[Offline Sync] Starting sync process for ${queue.length} items to ${backendUrl}...`);

      const remainingQueue: QueuedVisit[] = [];

      for (const item of queue) {
        try {
          let response;

          if (item.type === 'PAYMENT') {
            // Log collected payment
            response = await fetch(`${backendUrl}/api/payments`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                caseId: item.caseId,
                customerId: item.customerId,
                amount: item.amount,
                paymentDate: item.timestamp,
                method: item.paymentMethod || 'CASH',
              }),
            });
          } else {
            // Log case activities (Field visit details, call logs, PTP details)
            response = await fetch(`${backendUrl}/api/activities`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                caseId: item.caseId,
                type: item.type,
                outcome: item.outcome,
                notes: item.notes,
                gpsLocation: item.gpsLocation,
              }),
            });
          }

          if (response && response.ok) {
            successCount++;
            console.log(`[Offline Sync] Synced item ${item.id} successfully.`);
          } else {
            failedCount++;
            remainingQueue.push(item);
            console.warn(`[Offline Sync] Server rejected item ${item.id}. Keeping in queue.`);
          }
        } catch (itemError) {
          failedCount++;
          remainingQueue.push(item);
          console.error(`[Offline Sync] Network failure syncing item ${item.id}:`, itemError);
        }
      }

      // Update local storage with remaining items
      await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(remainingQueue));
      console.log(`[Offline Sync] Sync complete. Success: ${successCount}, Remaining in Queue: ${remainingQueue.length}`);

    } catch (error) {
      console.error('[Offline Sync] Critical failure during sync queue routine:', error);
    }

    return { successCount, failedCount };
  },

  /**
   * Resets and clears the local queue (e.g. on user logout/cache reset)
   */
  async clearQueue(): Promise<void> {
    try {
      await AsyncStorage.removeItem(QUEUE_STORAGE_KEY);
      console.log('[Offline Sync] Local visit queue cleared.');
    } catch (error) {
      console.error('[Offline Sync] Failed to clear queue:', error);
    }
  }
};
