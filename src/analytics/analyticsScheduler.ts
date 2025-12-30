import * as cron from 'node-cron';
import { analyticsService } from './analyticsService';

let schedulerTask: cron.ScheduledTask | null = null;

/**
 * Start the analytics scheduler
 * Runs every hour at :00
 */
export function startAnalyticsScheduler(): void {
  if (schedulerTask) {
    console.log('[Analytics] Scheduler already running');
    return;
  }

  // Run every hour at minute 0
  schedulerTask = cron.schedule('0 * * * *', async () => {
    console.log('[Analytics] Running hourly snapshot...');
    try {
      await analyticsService.generateSnapshot();
      console.log('[Analytics] Hourly snapshot completed');
    } catch (error) {
      console.error('[Analytics] Failed to generate snapshot:', error);
    }
  });

  console.log('[Analytics] Scheduler started - will run every hour at :00');

  // Generate initial snapshot on startup
  setTimeout(async () => {
    console.log('[Analytics] Generating initial snapshot...');
    try {
      await analyticsService.generateSnapshot();
      console.log('[Analytics] Initial snapshot completed');
    } catch (error) {
      console.error('[Analytics] Failed to generate initial snapshot:', error);
    }
  }, 5000); // Wait 5 seconds for DB to be ready
}

/**
 * Stop the analytics scheduler
 */
export function stopAnalyticsScheduler(): void {
  if (schedulerTask) {
    schedulerTask.stop();
    schedulerTask = null;
    console.log('[Analytics] Scheduler stopped');
  }
}

/**
 * Manually trigger a snapshot (for testing)
 */
export async function triggerSnapshot(): Promise<void> {
  console.log('[Analytics] Manually triggering snapshot...');
  await analyticsService.generateSnapshot();
  console.log('[Analytics] Manual snapshot completed');
}
