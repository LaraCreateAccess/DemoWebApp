/**
 * RouteLayer — Cesium Polyline Entity for Active Navigation Paths
 *
 * RENDERING STRATEGY:
 *   Like VenueLayer, this is a headless component with no React DOM output.
 *   When routing data is available, it creates a single Cesium polyline entity
 *   using PolylineGlowMaterialProperty — a built-in Cesium material that renders
 *   a bright center line with a soft neon glow falloff on either side.
 *
 * COLOR CODING BY TRANSPORT MODE (per §4 Visual Styling Pipeline):
 *   - 'drive'   → Electric blue  (#00BFFF) — car routing via road network
 *   - 'walk'    → Neon magenta   (#FF00FF) — pedestrian path
 *   - 'transit' → Toxic green    (#39FF14) — SEPTA/PATCO transit lines
 *
 * WHY PolylineGlowMaterialProperty:
 *   Standard Cesium polylines render as flat colored lines. PolylineGlow renders
 *   a physically-inspired "bloom" effect where the line core is white and the
 *   surrounding glow fades out in the specified color. This creates the neon
 *   ribbon effect described in the product spec without any custom shader code.
 *
 * CAMERA FLY-TO ON ROUTE ARRIVAL:
 *   When routeData becomes available, the camera automatically repositions to
 *   frame both the start coordinate and the destination venue within the
 *   viewport using Cesium's BoundingSphere calculation.
 *
 * COORDINATE FORMAT:
 *   Geoapify returns coordinates in [longitude, latitude] order (GeoJSON).
 *   Cesium.Cartesian3.fromDegreesArray expects interleaved [lon, lat, lon, lat...]
 *   which matches this ordering, so no reordering is needed.
 */

import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { useCesiumViewer } from '../../context/CesiumViewerContext';
import { useAppStore } from '../../store/useAppStore';
import { useRouting } from '../../hooks/useRouting';
import type { RouteMode } from '../../types';

// ─── Mode → Neon Color Mapping ────────────────────────────────────────────────
const ROUTE_COLORS: Record<RouteMode, Cesium.Color> = {
  drive:   Cesium.Color.fromCssColorString('#00BFFF'), // Electric blue
  walk:    Cesium.Color.fromCssColorString('#FF00FF'), // Neon magenta
  transit: Cesium.Color.fromCssColorString('#39FF14'), // Toxic green
};

const ROUTE_ENTITY_ID = 'active-route-path';

export function RouteLayer() {
  const viewerRef = useCesiumViewer();
  const routeEntityRef = useRef<Cesium.Entity | null>(null);

  const viewerReady = useAppStore((s) => s.viewerReady);
  const startCoords = useAppStore((s) => s.startCoords);
  const selectedVenue = useAppStore((s) => s.selectedVenue);

  const { data: routeData } = useRouting();

  // ── Polyline Lifecycle: Draw or clear path when routing data changes ───────
  useEffect(() => {
    if (!viewerReady || !viewerRef.current) return;
    const viewer = viewerRef.current;

    // Remove previous route entity
    if (routeEntityRef.current) {
      viewer.entities.remove(routeEntityRef.current);
      routeEntityRef.current = null;
    }

    if (!routeData || routeData.coordinates.length < 2) return;

    // Flatten [lon, lat] pairs into the interleaved array format Cesium expects
    const flatCoords = routeData.coordinates.flatMap(([lon, lat]) => [lon, lat]);
    const positions = Cesium.Cartesian3.fromDegreesArray(flatCoords);

    const glowColor = ROUTE_COLORS[routeData.mode];

    // Add the glowing neon polyline entity
    const entity = viewer.entities.add({
      id: ROUTE_ENTITY_ID,
      polyline: {
        positions,
        width: 7,
        material: new Cesium.PolylineGlowMaterialProperty({
          glowPower: 0.25,
          taperPower: 1.0,
          color: glowColor,
        }),
        clampToGround: true,
      },
    });
    routeEntityRef.current = entity;

    // ── Camera: Fly to frame start + destination ──────────────────────────────
    if (!startCoords || !selectedVenue) return;

    const startPos  = Cesium.Cartesian3.fromDegrees(startCoords.lon, startCoords.lat);
    const endPos    = Cesium.Cartesian3.fromDegrees(selectedVenue.longitude, selectedVenue.latitude);
    const routePositions = positions.length > 10
      ? [positions[0], positions[Math.floor(positions.length / 2)], positions[positions.length - 1]]
      : [startPos, endPos];

    const boundingSphere = Cesium.BoundingSphere.fromPoints(routePositions);

    viewer.camera.flyToBoundingSphere(boundingSphere, {
      duration: 2.0,
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(335),
        Cesium.Math.toRadians(-28),
        // Use a comfortable zoom factor relative to route length
        Math.max(boundingSphere.radius * 2.8, 800)
      ),
      easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT,
    });
  }, [viewerReady, routeData, viewerRef, startCoords, selectedVenue]);

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (viewerRef.current && routeEntityRef.current) {
        viewerRef.current.entities.remove(routeEntityRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Headless component — no DOM output
  return null;
}
