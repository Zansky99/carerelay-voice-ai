// Vercel adapter — Hobby plan (free, no credit card), Fluid compute.
// Exports the same zero-dependency HTTP+WebSocket server used by `npm start`.
// WebSocket connections live up to the function maxDuration (300s on Hobby),
// which covers a normal CareRelay call. PUBLIC_BASE_URL is derived from the
// request host when not set explicitly.
import { createApp } from '../src/server.js';

export default createApp();
