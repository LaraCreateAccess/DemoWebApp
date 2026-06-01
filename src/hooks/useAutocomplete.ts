/**
 * useAutocomplete — React Query hook for Geoapify Address Autocomplete
 *
 * DEBOUNCING STRATEGY:
 *   The hook accepts a raw text query string and an enabled flag. The caller
 *   (SearchBar component) is responsible for debouncing keystroke input by
 *   300ms before updating the query string — this prevents firing a network
 *   request for every individual character typed.
 *
 * GEOGRAPHIC FILTERING:
 *   The Geoapify filter=circle parameter constrains results to a 24,140-meter
 *   (~15 mile) radius centered on Philadelphia City Hall [-75.1652, 39.9526].
 *   This ensures autocomplete suggestions remain relevant to the venue map and
 *   prevents users from routing to destinations outside the active map area.
 *
 * CACHING:
 *   Results are cached by their query string key. staleTime of 60s prevents
 *   re-fetching the same query during a single search session while allowing
 *   the user to refine their search and see updated suggestions.
 */

import { useQuery } from '@tanstack/react-query';
import type { AutocompleteResponse, AutocompleteResult } from '../types';

// Philadelphia City Hall coordinates — the geographic center of the app's search radius
const CITY_HALL_LON = -75.1652;
const CITY_HALL_LAT = 39.9526;
// 15 miles in meters = 24,140 m
const RADIUS_METERS = 24140;

async function fetchAutocomplete(query: string): Promise<AutocompleteResult[]> {
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY;

  if (!apiKey || apiKey === 'your_geoapify_api_key_here') {
    console.warn('[useAutocomplete] No valid VITE_GEOAPIFY_API_KEY found. Autocomplete disabled.');
    return [];
  }

  if (!query.trim()) return [];

  const params = new URLSearchParams({
    text: query,
    // Restrict results to the 15-mile Philadelphia metro radius
    filter: `circle:${CITY_HALL_LON},${CITY_HALL_LAT},${RADIUS_METERS}`,
    limit: '5',
    apiKey,
  });

  const res = await fetch(
    `https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`
  );

  if (!res.ok) {
    throw new Error(`Geoapify autocomplete returned status ${res.status}`);
  }

  const data: AutocompleteResponse = await res.json();

  return data.features.map((f) => ({
    formatted: f.properties.formatted,
    lat: f.properties.lat,
    lon: f.properties.lon,
  }));
}

/**
 * @param query   - The current text input from the search field (debounced by caller)
 * @param enabled - Set to false to suppress fetching (e.g., when routing panel is closed)
 */
export function useAutocomplete(query: string, enabled: boolean) {
  return useQuery<AutocompleteResult[]>({
    queryKey: ['autocomplete', query],
    queryFn: () => fetchAutocomplete(query),
    enabled: enabled && query.trim().length >= 2,
    staleTime: 60_000,
    placeholderData: [],
    retry: 1,
  });
}
