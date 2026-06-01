/**
 * App.tsx — Root Application Assembly
 *
 * PROVIDER ORDER RATIONALE:
 *   1. QueryClientProvider — must wrap everything that uses React Query hooks
 *   2. CesiumViewerProvider — creates the shared viewerRef MutableRefObject;
 *      must wrap GlobeViewer (which writes to it) AND VenueLayer/RouteLayer
 *      (which read from it)
 *
 * RENDERING ORDER:
 *   GlobeViewer is rendered first so its useEffect runs before VenueLayer's,
 *   ensuring the Cesium viewer and the viewerReady Zustand flag are set before
 *   VenueLayer attempts to add entities to the scene.
 *
 *   React guarantees that sibling useEffects fire in declaration order, so
 *   GlobeViewer → VenueLayer → RouteLayer is the correct dependency chain.
 *
 * LAYOUT STRUCTURE:
 *   The CesiumJS canvas occupies the full viewport as a fixed-position layer (z=0).
 *   All React UI panels are absolutely positioned overlays above it.
 *   MainLayout handles the structural positioning of the header, sidebar, and
 *   route-details badge without imposing visual styles on the canvas.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CesiumViewerProvider } from './context/CesiumViewerContext';
import { GlobeViewer } from './components/globe/GlobeViewer';
import { VenueLayer } from './components/globe/VenueLayer';
import { RouteLayer } from './components/globe/RouteLayer';
import { GenreFilter } from './components/controls/GenreFilter';
import { Sidebar } from './components/ui/Sidebar';
import { RouteDetails } from './components/ui/RouteDetails';
import { MainLayout } from './components/ui/MainLayout';

/**
 * QueryClient configuration:
 * - defaultStaleTime: 0 (overridden per-hook to 10min for Ticketmaster)
 * - retry: 2 attempts on failure before showing error state
 * - refetchOnWindowFocus: false — prevents refetch storms when user
 *   alt-tabs back to the app, which would hit Ticketmaster rate limits
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 2,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CesiumViewerProvider>
        {/* Cesium 3D canvas — fills viewport, z-index 0 */}
        <GlobeViewer />

        {/* Headless entity managers — no DOM output, manipulate Cesium scene */}
        <VenueLayer />
        <RouteLayer />

        {/* React UI overlay panels */}
        <MainLayout
          header={<GenreFilter />}
          sidebar={<Sidebar />}
          routeDetails={<RouteDetails />}
        />
      </CesiumViewerProvider>
    </QueryClientProvider>
  );
}
