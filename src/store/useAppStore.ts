/**
 * useAppStore — Unified Zustand Application State
 *
 * ARCHITECTURAL RATIONALE — WHY ZUSTAND vs. REACT QUERY:
 *   This store manages all non-network UI state. The project enforces a strict
 *   separation of concerns between the two state layers:
 *
 *   ZUSTAND (this file) owns:
 *     - selectedVenue    → which pin is focused; drives sidebar content
 *     - activeGenre      → which genre filter is active; controls entity opacity
 *     - routeMode        → walk / drive / transit mode selector state
 *     - sidebarOpen      → whether the venue detail panel is visible
 *     - routingPanelOpen → whether the routing sub-panel is expanded
 *     - startCoords      → resolved geocoded coordinates from autocomplete
 *     - viewerReady      → lifecycle signal that the Cesium WebGL context exists
 *
 *   REACT QUERY (hooks layer) owns:
 *     - All HTTP request lifecycle (loading / error / success)
 *     - Stale-while-revalidate caching and refetch scheduling
 *     - Ticketmaster, Geoapify Autocomplete, and Geoapify Routing responses
 *
 *   This split prevents network state from polluting UI state, eliminates
 *   manual loading-flag management, and makes each hook independently testable.
 *
 * WHY viewerReady in this store:
 *   CesiumJS creates a WebGL context imperatively inside a DOM element during
 *   a useEffect in GlobeViewer. React's ref system (useRef) does not trigger
 *   re-renders when the ref value changes, so child components (VenueLayer,
 *   RouteLayer) cannot reliably depend on viewerRef.current in their own
 *   useEffect dependency arrays. Storing a boolean in Zustand solves this:
 *   GlobeViewer calls setViewerReady(true) after viewer initialization, which
 *   triggers dependent components to re-run their entity-creation effects.
 */

import { create } from 'zustand';
import type { VenueWithEvents, RouteMode, LatLon } from '../types';

interface AppState {
  // ── Venue Selection ───────────────────────────────────────────────────────
  /** Currently focused venue — null means no venue is selected */
  selectedVenue: VenueWithEvents | null;

  // ── Genre Filter ──────────────────────────────────────────────────────────
  /** Active genre string — null means ALL genres are displayed at full opacity */
  activeGenre: string | null;

  // ── Panel Visibility Toggles ──────────────────────────────────────────────
  /** Whether the venue info sidebar is slid into view */
  sidebarOpen: boolean;
  /** Whether the routing sub-panel is expanded within the sidebar */
  routingPanelOpen: boolean;

  // ── Routing State ─────────────────────────────────────────────────────────
  /** Selected travel mode for the Geoapify routing API call */
  routeMode: RouteMode;
  /** Resolved geographic origin selected from the autocomplete dropdown */
  startCoords: LatLon | null;

  // ── Cesium Lifecycle ──────────────────────────────────────────────────────
  /**
   * Set to true by GlobeViewer after Cesium.Viewer is fully initialized.
   * VenueLayer and RouteLayer guard their entity effects behind this flag.
   */
  viewerReady: boolean;

  // ── Actions ───────────────────────────────────────────────────────────────
  setSelectedVenue: (venue: VenueWithEvents | null) => void;
  /**
   * Toggles the active genre filter. Calling with the already-active genre
   * deactivates it (returns to show-all state).
   */
  setActiveGenre: (genre: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  setRoutingPanelOpen: (open: boolean) => void;
  setRouteMode: (mode: RouteMode) => void;
  setStartCoords: (coords: LatLon | null) => void;
  setViewerReady: (ready: boolean) => void;
  /** Resets routing sub-state without touching venue selection */
  resetRouting: () => void;
  /** Fully closes sidebar and clears all selection + routing state */
  closeSidebar: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // ── Initial State ─────────────────────────────────────────────────────────
  selectedVenue: null,
  activeGenre: null,
  sidebarOpen: false,
  routingPanelOpen: false,
  routeMode: 'transit',
  startCoords: null,
  viewerReady: false,

  // ── Action Implementations ─────────────────────────────────────────────────
  setSelectedVenue: (venue) => set({ selectedVenue: venue }),

  setActiveGenre: (genre) =>
    set((state) => ({
      // Toggle: clicking the active genre again clears the filter
      activeGenre: state.activeGenre === genre ? null : genre,
    })),

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setRoutingPanelOpen: (open) => set({ routingPanelOpen: open }),
  setRouteMode: (mode) => set({ routeMode: mode }),
  setStartCoords: (coords) => set({ startCoords: coords }),
  setViewerReady: (ready) => set({ viewerReady: ready }),

  resetRouting: () =>
    set({
      startCoords: null,
      routingPanelOpen: false,
    }),

  closeSidebar: () =>
    set({
      sidebarOpen: false,
      selectedVenue: null,
      routingPanelOpen: false,
      startCoords: null,
    }),
}));
