/**
 * CesiumViewerContext — Shared Cesium Viewer Reference
 *
 * WHY A CONTEXT RATHER THAN PROP DRILLING:
 *   The Cesium Viewer is an imperative, mutable object created inside a DOM
 *   element during GlobeViewer's useEffect. Three sibling components need access
 *   to it: GlobeViewer (creates it), VenueLayer (adds/removes entity pins), and
 *   RouteLayer (adds/removes polyline entities).
 *
 *   Using React context avoids threading a ref through multiple component layers
 *   and makes each consumer independently importable and testable.
 *
 * WHY useRef (not useState):
 *   Storing the viewer in a ref prevents unnecessary React re-renders when the
 *   viewer is assigned. The Zustand viewerReady flag is the proper mechanism to
 *   signal that the viewer has been initialized (see useAppStore).
 *
 * USAGE:
 *   1. Wrap the component tree in <CesiumViewerProvider>
 *   2. Call useCesiumViewer() in any child component to get the viewer ref
 *   3. Guard entity operations behind: if (!viewerRef.current) return;
 */

import {
  createContext,
  useContext,
  useRef,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import type * as Cesium from 'cesium';

interface CesiumViewerContextType {
  viewerRef: MutableRefObject<Cesium.Viewer | null>;
}

const CesiumViewerContext = createContext<CesiumViewerContextType | null>(null);

export function CesiumViewerProvider({ children }: { children: ReactNode }) {
  const viewerRef = useRef<Cesium.Viewer | null>(null);

  return (
    <CesiumViewerContext.Provider value={{ viewerRef }}>
      {children}
    </CesiumViewerContext.Provider>
  );
}

/**
 * Returns the shared mutable ref to the Cesium.Viewer instance.
 * Must be called within a component tree wrapped in <CesiumViewerProvider>.
 */
export function useCesiumViewer(): MutableRefObject<Cesium.Viewer | null> {
  const ctx = useContext(CesiumViewerContext);
  if (!ctx) {
    throw new Error('useCesiumViewer must be called within a CesiumViewerProvider');
  }
  return ctx.viewerRef;
}
