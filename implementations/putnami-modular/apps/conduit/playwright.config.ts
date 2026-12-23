import brief from './playwright.brief.config';
import evolution from './playwright.evolution.config';

/**
 * `putnami test --projects conduit --e2e` runs this file only, so it picks the
 * suite: the brief's by default, the evolution task's with CONDUIT_E2E=evolution.
 */
export default process.env['CONDUIT_E2E'] === 'evolution' ? evolution : brief;
