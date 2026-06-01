/**
 * useConcerts — React Query hook for Ticketmaster Discovery API
 *
 * FETCH STRATEGY:
 *   Requests are routed through Vite's dev proxy at /api/ticketmaster to
 *   bypass the CORS restriction that Ticketmaster enforces on browser-origin
 *   requests. The proxy rewrites the path to the real API endpoint at
 *   https://app.ticketmaster.com/discovery/v2 (see vite.config.ts).
 *
 * CACHING (staleTime: 10 minutes):
 *   The Ticketmaster free tier allows only 5 requests per second and 5,000
 *   per day. Caching for 10 minutes per the spec prevents redundant fetches
 *   during a typical user session and stays well within rate limit budgets.
 *
 * DATA TRANSFORMATION:
 *   The raw API response embeds individual concert events with a nested venue
 *   object per event. This hook reduces that flat array into a Map keyed by
 *   venue.id, so each venue node aggregates all of its upcoming events. The
 *   resulting VenueWithEvents[] array is what VenueLayer consumes to place
 *   Cesium entities on the map.
 *
 * DEMO DATA FALLBACK:
 *   When no valid API key is configured, the hook returns a set of realistic
 *   Philadelphia venue records so the 3D map remains functional for developers
 *   evaluating the project without credentials.
 */

import { useQuery } from '@tanstack/react-query';
import type {
  TicketmasterResponse,
  TicketmasterEvent,
  VenueWithEvents,
} from '../types';

// ─── Philadelphia Demo Data ───────────────────────────────────────────────────
// Used when VITE_TICKETMASTER_API_KEY is absent or still set to the placeholder.
// Coordinates are real Philadelphia venue locations.

const DEMO_VENUES: VenueWithEvents[] = [
  {
    id: 'demo-jb',
    name: "Johnny Brenda's",
    latitude: 39.9678,
    longitude: -75.1349,
    genres: ['Rock', 'Indie'],
    events: [
      { id: 'e1', name: 'Local Indie Showcase', url: '#', date: '2026-06-15', genres: ['Indie'] },
      { id: 'e2', name: 'Punk Revival Night', url: '#', date: '2026-06-22', genres: ['Rock'] },
    ],
  },
  {
    id: 'demo-wfc',
    name: 'Wells Fargo Center',
    latitude: 39.9012,
    longitude: -75.1720,
    genres: ['Pop', 'Rock', 'Hip-Hop'],
    events: [
      { id: 'e3', name: 'Arena Pop Summer Tour', url: '#', date: '2026-06-18', genres: ['Pop'] },
      { id: 'e4', name: 'Hip-Hop Summit 2026', url: '#', date: '2026-07-04', genres: ['Hip-Hop'] },
    ],
  },
  {
    id: 'demo-fillmore',
    name: 'The Fillmore Philadelphia',
    latitude: 39.9554,
    longitude: -75.1356,
    genres: ['Rock', 'Electronic'],
    events: [
      { id: 'e5', name: 'Electronic Dreams', url: '#', date: '2026-06-20', genres: ['Electronic'] },
      { id: 'e6', name: 'Alt-Rock Revival', url: '#', date: '2026-06-27', genres: ['Rock'] },
    ],
  },
  {
    id: 'demo-ardmore',
    name: 'Ardmore Music Hall',
    latitude: 40.0053,
    longitude: -75.2966,
    genres: ['Jazz', 'Blues'],
    events: [
      { id: 'e7', name: 'Jazz Under the Stars', url: '#', date: '2026-06-25', genres: ['Jazz'] },
    ],
  },
  {
    id: 'demo-underground',
    name: 'Underground Arts',
    latitude: 39.9467,
    longitude: -75.1614,
    genres: ['Electronic', 'Hip-Hop'],
    events: [
      { id: 'e8', name: 'Techno Thursday', url: '#', date: '2026-06-19', genres: ['Electronic'] },
      { id: 'e9', name: 'Trap City Collective', url: '#', date: '2026-06-26', genres: ['Hip-Hop'] },
    ],
  },
  {
    id: 'demo-wcl',
    name: 'World Cafe Live',
    latitude: 39.9479,
    longitude: -75.2002,
    genres: ['Indie', 'Jazz', 'Pop'],
    events: [
      { id: 'e10', name: 'Acoustic Sunrise Sessions', url: '#', date: '2026-06-21', genres: ['Indie'] },
      { id: 'e11', name: 'Jazz Brunch Series', url: '#', date: '2026-06-28', genres: ['Jazz'] },
    ],
  },
  {
    id: 'demo-bb',
    name: 'Brooklyn Bowl Philadelphia',
    latitude: 39.9556,
    longitude: -75.1384,
    genres: ['Rock', 'Pop', 'Hip-Hop'],
    events: [
      { id: 'e12', name: 'Bowl & Roll Weekend', url: '#', date: '2026-06-28', genres: ['Rock'] },
    ],
  },
  {
    id: 'demo-tkr',
    name: 'TLA (Theatre of Living Arts)',
    latitude: 39.9434,
    longitude: -75.1490,
    genres: ['Rock', 'Indie', 'Electronic'],
    events: [
      { id: 'e13', name: 'Synth Wave Collective', url: '#', date: '2026-07-02', genres: ['Electronic'] },
    ],
  },
];

// ─── Data Transformation ──────────────────────────────────────────────────────

/**
 * Reduces a flat array of Ticketmaster events into a Map keyed by venue ID.
 * Events without valid venue location data are silently skipped to avoid
 * rendering zero-coordinate entities on the globe.
 */
function groupEventsByVenue(events: TicketmasterEvent[]): VenueWithEvents[] {
  const venueMap = new Map<string, VenueWithEvents>();

  for (const event of events) {
    const venueRaw = event._embedded?.venues?.[0];
    if (!venueRaw?.location?.latitude || !venueRaw?.location?.longitude) continue;

    const lat = parseFloat(venueRaw.location.latitude);
    const lon = parseFloat(venueRaw.location.longitude);
    if (isNaN(lat) || isNaN(lon)) continue;

    if (!venueMap.has(venueRaw.id)) {
      venueMap.set(venueRaw.id, {
        id: venueRaw.id,
        name: venueRaw.name,
        latitude: lat,
        longitude: lon,
        events: [],
        genres: [],
      });
    }

    const venue = venueMap.get(venueRaw.id)!;
    const genres = (event.classifications ?? [])
      .map((c) => c.genre?.name)
      .filter((g): g is string => !!g && g !== 'Undefined');

    venue.events.push({
      id: event.id,
      name: event.name,
      url: event.url,
      date: event.dates?.start?.localDate ?? 'TBD',
      genres,
    });

    // Merge unique genres into venue-level genre list
    for (const genre of genres) {
      if (!venue.genres.includes(genre)) {
        venue.genres.push(genre);
      }
    }
  }

  return Array.from(venueMap.values());
}

// ─── Fetch Function ───────────────────────────────────────────────────────────

async function fetchConcerts(): Promise<VenueWithEvents[]> {
  const apiKey = import.meta.env.VITE_TICKETMASTER_API_KEY;

  if (!apiKey || apiKey === 'your_ticketmaster_api_key_here') {
    console.warn(
      '[useConcerts] No valid VITE_TICKETMASTER_API_KEY found. ' +
        'Rendering demo venue data. Add your key to .env to load live events.'
    );
    return DEMO_VENUES;
  }

  // City Hall coordinates as the geographic center of the 15-mile search radius
  const params = new URLSearchParams({
    latlong: '39.9526,-75.1652',
    radius: '15',
    unit: 'miles',
    segmentName: 'Music',
    size: '150',
    sort: 'date,asc',
    apikey: apiKey,
  });

  const res = await fetch(`/api/ticketmaster/events.json?${params.toString()}`);

  if (!res.ok) {
    throw new Error(`Ticketmaster API responded with status ${res.status}`);
  }

  const data: TicketmasterResponse = await res.json();
  const events = data._embedded?.events ?? [];

  if (events.length === 0) {
    console.info('[useConcerts] Ticketmaster returned 0 events. Falling back to demo data.');
    return DEMO_VENUES;
  }

  return groupEventsByVenue(events);
}

// ─── React Query Hook ─────────────────────────────────────────────────────────

export function useConcerts() {
  return useQuery<VenueWithEvents[]>({
    queryKey: ['concerts'],
    queryFn: fetchConcerts,
    /**
     * staleTime: 10 minutes (600,000 ms)
     * Prevents redundant fetches within a typical user session and protects
     * the 5 req/sec Ticketmaster free tier rate limit.
     */
    staleTime: 600_000,
    retry: 2,
  });
}
