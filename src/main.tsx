/**
 * main.tsx — Application Entry Point
 *
 * WHY React.StrictMode IS DELIBERATELY OMITTED:
 *   React.StrictMode intentionally double-invokes component effects during
 *   development to surface latent side effects and non-idempotent behaviors.
 *   CesiumJS creates a single WebGL rendering context bound to a specific DOM
 *   element reference. The second mount cycle that StrictMode introduces
 *   attempts to attach a second WebGL context to the same element — the first
 *   context is already occupying it. This produces either a silent no-op
 *   (leaving the viewer uninitialized on the second mount) or a WebGL
 *   "context lost" error that corrupts the scene entirely.
 *
 *   Since the WebGL context issue is a fundamental architectural constraint of
 *   Cesium (and WebGL itself, not a Cesium bug), the correct solution is to
 *   mount the application once without StrictMode wrapping.
 *
 *   All React Query and Zustand state management patterns used here are
 *   safe and idempotent regardless of this setting.
 */

import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  // Intentionally not wrapped in <React.StrictMode> — see comment above
  <App />
);
