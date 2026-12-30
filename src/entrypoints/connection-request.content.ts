import { handleConnectionRequest } from '@/scripts/handle-connection-request';

/**
 * Runs on every regular LinkedIn page, as profiles also open without a page load. The handler
 * checks for a profile page when a request is sent.
 */
export default defineContentScript({
  matches: ['*://*.linkedin.com/*'],
  excludeMatches: ['*://*.linkedin.com/sales/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    handleConnectionRequest();
  },
});
