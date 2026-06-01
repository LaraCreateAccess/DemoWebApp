/**
 * Shared TypeScript type definitions for Philly Neon Beats.
 *
 * These interfaces mirror the exact data contracts of the three external APIs:
 *   - Ticketmaster Discovery API (event + venue catalog)
 *   - Geoapify Autocomplete API (geocoded address suggestions)
 *   - Geoapify Routing API (multi-modal route geometry)
 *
 * Keeping all types in one module makes it easy for maintainers to cross-
 * reference the live API documentation alongside the application types.
 */

// ─── Ticketmaster Raw Response Types ─────────────────────────────────────────

/**
 * Nested venue object embedded within each Ticketmaster event. The location
 * fields are intentionally strings in the API response — parseFloat() converts
 * them to numbers when mapping into VenueWithEvents.
 */
export interface TicketmasterVenue {
  id: string;
  name: string;
  location: {
    latitude: string;
    longitude: string;
  };
}

/** A single music event as returned by the Ticketmaster Discovery API */
export interface TicketmasterEvent {
  id: string;
  name: string;
  url: string;
  dates: {
    start: { localDate: string };
  };
  /** The classifications array may contain multiple genre objects per event */
  classifications?: Array<{
    genre?: { name: string };
  }>;
  _embedded?: {
    venues?: TicketmasterVenue[];
  };
}

/** Top-level envelope for a Ticketmaster events search response */
export interface TicketmasterResponse {
  _embedded?: {
    events?: TicketmasterEvent[];
  };
}

// ─── Processed Domain Types ───────────────────────────────────────────────────

/**
 * A concert flattened from a Ticketmaster event — stripped of API-specific
 * nesting for easier rendering in the sidebar event list.
 */
export interface Concert {
  id: string;
  name: string;
  /** Direct link to the Ticketmaster ticket purchase page */
  url: string;
  /** ISO date string (YYYY-MM-DD) from Ticketmaster's start.localDate field */
  date: string;
  genres: string[];
}

/** A geographic venue point as represented in the Cesium entity system */
export interface Venue {
  id: string;
  name: string;
  /** WGS84 latitude in decimal degrees */
  latitude: number;
  /** WGS84 longitude in decimal degrees */
  longitude: number;
}

/**
 * A venue node enriched with its full list of upcoming events and a deduplicated
 * list of genre tags derived from all child events. This is the primary data
 * structure consumed by VenueLayer for entity rendering and Sidebar for display.
 */
export interface VenueWithEvents extends Venue {
  events: Concert[];
  /** Deduplicated union of all genre tags across all child events */
  genres: string[];
}

// ─── Geoapify Autocomplete Types ──────────────────────────────────────────────

/**
 * A resolved address suggestion returned by Geoapify's autocomplete endpoint.
 * The `formatted` string is displayed in the dropdown; lat/lon drive the
 * routing waypoint coordinate.
 */
export interface AutocompleteResult {
  formatted: string;
  lat: number;
  lon: number;
}

/** GeoJSON FeatureCollection envelope from the Geoapify autocomplete endpoint */
export interface AutocompleteResponse {
  type: 'FeatureCollection';
  features: Array<{
    properties: {
      formatted: string;
      lat: number;
      lon: number;
    };
  }>;
}

// ─── Geoapify Routing Types ───────────────────────────────────────────────────

/**
 * Available travel modes for the Geoapify routing API.
 * - 'walk'    → neon-magenta polyline
 * - 'drive'   → electric-blue polyline
 * - 'transit' → toxic-green polyline (SEPTA/PATCO integration)
 */
export type RouteMode = 'walk' | 'drive' | 'transit';

/** [longitude, latitude] pair matching GeoJSON coordinate ordering */
export type LonLat = [number, number];

/**
 * Processed route data stored after a successful routing API response.
 * Coordinates are flattened to a single LineString regardless of whether
 * the API returns LineString or MultiLineString geometry.
 */
export interface RouteData {
  /** Ordered [lon, lat] pairs forming the drawable path */
  coordinates: LonLat[];
  /** Total distance in meters */
  distance: number;
  /** Estimated travel duration in seconds */
  time: number;
  /** The mode that produced this route, used to select polyline color */
  mode: RouteMode;
}

/** GeoJSON FeatureCollection returned by the Geoapify routing endpoint */
export interface RoutingResponse {
  features: Array<{
    geometry: {
      type: 'LineString' | 'MultiLineString';
      coordinates: LonLat[] | LonLat[][];
    };
    properties: {
      distance: number;
      time: number;
    };
  }>;
}

// ─── Utility Types ────────────────────────────────────────────────────────────

/** A latitude/longitude coordinate pair in standard geographic order */
export interface LatLon {
  lat: number;
  lon: number;
}
