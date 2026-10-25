/*
 * Ward 13 runtime config.
 * aiEndpoint: URL of the deployed AI proxy (worker/ai-proxy.js). Leave empty to run the
 * Night Nurse in offline grounded mode (deterministic, cites sources, never calls a model).
 * Never put an API key in this file — the key lives only in the worker's secret.
 */
window.W13_CONFIG = {
  aiEndpoint: ''
};
