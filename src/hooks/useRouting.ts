/**
 * useRouting — React Query hook for Geoapify Multi-Modal Routing
 *
 * TRIGGER CONDITIONS:
 *   This hook reads startCoords, selectedVenue, and routeMode from the Zustand
 *   store and fires automatically when both a start coordinate and a destination
 *   venue are set. This reactive pattern avoids prop-drilling routing triggers
 *   through the component tree — any component that sets startCoords via Zustand
 *   implicitly triggers a route calculation.
 *
 * ROUTE MODES:
 *   - 'transit' → integrates SEPTA and PATCO line data via Geoapify's routing
 *                 engine; displayed as a toxic-green polyline
 *   - 'drive'   → car routing via road network; displayed as electric-blue
 *   - 'walk'    → pedestrian routing; displayed as neon-magenta
 *
 * GEOMETRY NORMALIZATION:
 *   Geoapify may return either a LineString or MultiLineString geometry
 *   depending on the route complexity. This hook normalizes both cases into a
 *   single flat coordinate array consumed by RouteLayer's Cesium polyline entity.
 *
 * COORDINATE ORDER NOTE:
 *   Geoapify returns coordinates in GeoJSON [longitude, latitude] order.
 *   Cesium's Cartesian3.fromDegreesArray expects interleaved [lon, lat, lon, lat...]
 *   which matches this convention directly.
 */

import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '../store/useAppStore';
import type { RoutingResponse, RouteData, LonLat } from '../types';

async function fetchRoute(
  startLat: number,
  startLon: number,
  endLat: number,
  endLon: number,
  mode: string
): Promise<RouteData | null> {
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY;

  if (!apiKey || apiKey === 'your_geoapify_api_key_here') {
    console.warn('[useRouting] No valid VITE_GEOAPIFY_API_KEY found. Routing disabled.');
    return null;
  }

  const params = new URLSearchParams({
    waypoints: `${startLat},${startLon}|${endLat},${endLon}`,
    mode,
    apiKey,
  });

  const res = await fetch(`https://api.geoapify.com/v1/routing?${params.toString()}`);

  if (!res.ok) {
    throw new Error(`Geoapify routing returned status ${res.status}`);
  }

  const data: RoutingResponse = await res.json();
  const feature = data.features?.[0];
  if (!feature) return null;

  // Normalize LineString vs MultiLineString to a flat coordinate array
  let coordinates: LonLat[];
  if (feature.geometry.type === 'MultiLineString') {
    coordinates = (feature.geometry.coordinates as LonLat[][]).flat();
  } else {
    coordinates = feature.geometry.coordinates as LonLat[];
  }

  return {
    coordinates,
    distance: feature.properties.distance,
    time: feature.properties.time,
    mode: mode as RouteData['mode'],
  };
}

export function useRouting() {
  // Read all routing parameters directly from global state — React Query's
  // queryKey array includes them so the query re-fires whenever any changes.
  const { startCoords, selectedVenue, routeMode } = useAppStore();

  return useQuery<RouteData | null>({
    queryKey: [
      'routing',
      startCoords?.lat,
      startCoords?.lon,
      selectedVenue?.id,
      routeMode,
    ],
    queryFn: () => {
      if (!startCoords || !selectedVenue) return Promise.resolve(null);
      return fetchRoute(
        startCoords.lat,
        startCoords.lon,
        selectedVenue.latitude,
        selectedVenue.longitude,
        routeMode
      );
    },
    enabled: !!startCoords && !!selectedVenue,
    staleTime: 300_000, // 5 minutes
    retry: 1,
  });
}
