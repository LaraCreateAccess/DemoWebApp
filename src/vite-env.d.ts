/// <reference types="vite/client" />

/**
 * Augments Vite's built-in ImportMetaEnv interface with all project-specific
 * environment variables. TypeScript will enforce correct key names and provide
 * autocomplete throughout the codebase.
 *
 * All variables are prefixed with VITE_ so Vite exposes them to the browser
 * bundle via import.meta.env. Variables without this prefix remain server-only
 * and are NOT accessible from client code.
 */
interface ImportMetaEnv {
  /** Cesium Ion access token — enables 3D Buildings and Ion asset streaming */
  readonly VITE_CESIUM_ION_TOKEN: string;
  /** Ticketmaster Discovery API key — fetches live music events for Philadelphia */
  readonly VITE_TICKETMASTER_API_KEY: string;
  /** Geoapify API key — powers address autocomplete and multi-modal routing */
  readonly VITE_GEOAPIFY_API_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
