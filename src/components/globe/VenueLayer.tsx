/**
 * VenueLayer — Cesium Entity Management for Venue Markers
 *
 * RENDERING STRATEGY:
 *   This component renders no visible React DOM — it is a "headless" component
 *   that manages the lifecycle of Cesium entities (venue pins) in the 3D scene.
 *   Each venue gets two Cesium entity components:
 *
 *   1. POINT — a bright neon circle at the venue's WGS84 coordinate. Pixel size
 *      and color are driven by CallbackProperty functions that read Zustand state
 *      directly via useAppStore.getState() on every render frame. This avoids
 *      needing to destroy and recreate entities when selection or filter changes.
 *
 *   2. ELLIPSE — a horizontally pulsing halo ring at ground level. Its radius
 *      and material alpha oscillate via Math.sin(Date.now()) inside separate
 *      CallbackProperty functions, creating the neon pulse animation described
 *      in the "Pulsing Venue Pins" section of §4.
 *
 * WHY CallbackProperty WITH useAppStore.getState():
 *   CallbackProperty functions execute every Cesium render frame (up to 60fps).
 *   Calling the React hook useAppStore() inside a callback would violate the
 *   rules of hooks. useAppStore.getState() is Zustand's synchronous store
 *   accessor — safe to call from any context, including Cesium callback frames.
 *
 * CLICK HANDLING:
 *   ScreenSpaceEventHandler.LEFT_CLICK is registered once after viewer is ready.
 *   Clicking a venue entity reads the entity ID, looks up the venue in the
 *   current data, updates Zustand selection state, and triggers a camera fly-to.
 *
 * ENTITY LIFECYCLE:
 *   Entities are fully cleared and recreated when the venues dataset changes
 *   (i.e., when React Query re-fetches after the 10-minute stale period).
 *   Appearance changes (selection, filter) do NOT recreate entities — the
 *   per-frame CallbackProperty functions handle those dynamically.
 */

import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { useCesiumViewer } from '../../context/CesiumViewerContext';
import { useAppStore } from '../../store/useAppStore';
import { useConcerts } from '../../hooks/useConcerts';
import type { VenueWithEvents } from '../../types';

// ─── Color Constants ──────────────────────────────────────────────────────────
const COLOR_SELECTED = Cesium.Color.fromCssColorString('#00ffff');    // Cyan — active selection
const COLOR_ACTIVE   = Cesium.Color.fromCssColorString('#ff00ff');    // Magenta — visible/unfiltered
const COLOR_INACTIVE = Cesium.Color.fromCssColorString('#334');       // Dark — genre-filtered out
const COLOR_HALO     = Cesium.Color.fromCssColorString('#ff00ff');    // Magenta halo ring

/**
 * Builds the entity ID string used to identify venue entities in click events.
 * All venue entities have IDs prefixed with 'venue-' for reliable discrimination.
 */
function venueEntityId(venueId: string) {
  return `venue-${venueId}`;
}

/**
 * Creates a Cesium.Entity for a single venue with pulsing point and ellipse.
 * CallbackProperty closures capture venueId and reference Zustand at call time.
 */
function createVenueEntity(venue: VenueWithEvents, phaseOffset: number): Cesium.Entity {
  const position = Cesium.Cartesian3.fromDegrees(venue.longitude, venue.latitude);

  // ── Per-frame color callback ───────────────────────────────────────────────
  const pointColor = new Cesium.CallbackProperty(() => {
    const { selectedVenue, activeGenre } = useAppStore.getState();
    const isSelected = selectedVenue?.id === venue.id;
    const isFiltered = activeGenre !== null && !venue.genres.includes(activeGenre);

    if (isSelected) return COLOR_SELECTED;
    if (isFiltered) return COLOR_INACTIVE.withAlpha(0.25);
    return COLOR_ACTIVE;
  }, false);

  // ── Per-frame pixel size callback ─────────────────────────────────────────
  const pointSize = new Cesium.CallbackProperty(() => {
    const { selectedVenue } = useAppStore.getState();
    return selectedVenue?.id === venue.id ? 18 : 11;
  }, false);

  // ── Pulsing halo radius (30–90 meters, sinusoidal) ────────────────────────
  const pulseRadius = new Cesium.CallbackProperty((time?: Cesium.JulianDate) => {
    const { activeGenre } = useAppStore.getState();
    const isFiltered = activeGenre !== null && !venue.genres.includes(activeGenre);
    if (isFiltered) return 0.001; // Avoid exactly 0 to prevent geometry errors
    // Use the frame's constant JulianDate time rather than Date.now() to ensure
    // semiMinorAxis and semiMajorAxis receive the exact same value within the same frame.
    const t = time ? (time.dayNumber * 86400 + time.secondsOfDay) + phaseOffset : (Date.now() / 1000) + phaseOffset;
    return 50 + 35 * Math.sin(t * 2.2);
  }, false);


  return new Cesium.Entity({
    id: venueEntityId(venue.id),
    position,
    point: {
      pixelSize: pointSize,
      color: pointColor,
      outlineColor: Cesium.Color.BLACK.withAlpha(0.5),
      outlineWidth: 1,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
    ellipse: {
      semiMinorAxis: pulseRadius,
      semiMajorAxis: pulseRadius,
      height: 0,
      material: new Cesium.ColorMaterialProperty(
        new Cesium.CallbackProperty((time?: Cesium.JulianDate) => {
          const { activeGenre } = useAppStore.getState();
          const isFiltered = activeGenre !== null && !venue.genres.includes(activeGenre);
          if (isFiltered) return Cesium.Color.TRANSPARENT;
          const t = time ? (time.dayNumber * 86400 + time.secondsOfDay) + phaseOffset : (Date.now() / 1000) + phaseOffset;
          const alpha = 0.12 + 0.18 * Math.sin(t * 2.2);
          return COLOR_HALO.withAlpha(alpha);
        }, false)
      ),
    },
    label: {
      text: venue.name.length > 20 ? venue.name.slice(0, 18) + '…' : venue.name,
      font: '11px "Outfit", sans-serif',
      fillColor: Cesium.Color.fromCssColorString('#e0e0ff'),
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      pixelOffset: new Cesium.Cartesian2(0, -22),
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      translucencyByDistance: new Cesium.NearFarScalar(1000, 1.0, 8000, 0.0),
    },
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export function VenueLayer() {
  const viewerRef = useCesiumViewer();
  const entityMapRef = useRef<Map<string, Cesium.Entity>>(new Map());

  const viewerReady = useAppStore((s) => s.viewerReady);
  const setSelectedVenue = useAppStore((s) => s.setSelectedVenue);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);

  const { data: venues } = useConcerts();

  // ── Entity Lifecycle: Sync entities when venue data changes ────────────────
  useEffect(() => {
    if (!viewerReady || !viewerRef.current || !venues) return;
    const viewer = viewerRef.current;
    const entityMap = entityMapRef.current;

    // Remove all previously managed venue entities
    entityMap.forEach((entity) => viewer.entities.remove(entity));
    entityMap.clear();

    // Add a fresh entity for each venue with a unique phase offset for staggered pulses
    venues.forEach((venue, index) => {
      const entity = createVenueEntity(venue, (index * Math.PI * 2) / venues.length);
      viewer.entities.add(entity);
      entityMap.set(venue.id, entity);
    });
  }, [viewerReady, venues, viewerRef]);

  // ── Click Handler: Select venue + fly camera ───────────────────────────────
  useEffect(() => {
    if (!viewerReady || !viewerRef.current || !venues) return;
    const viewer = viewerRef.current;

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

    handler.setInputAction((event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(event.position);

      if (!Cesium.defined(picked) || !(picked.id instanceof Cesium.Entity)) {
        // Click on empty space — deselect
        const { selectedVenue } = useAppStore.getState();
        if (selectedVenue) {
          // Don't deselect if sidebar is open — user might be interacting with it
        }
        return;
      }

      const entityId = picked.id.id as string;
      if (!entityId?.startsWith('venue-')) return;

      const venueId = entityId.replace('venue-', '');
      const venue = venues.find((v) => v.id === venueId);
      if (!venue) return;

      setSelectedVenue(venue);
      setSidebarOpen(true);

      // Fly camera to frame venue with sidebar offset
      // Offset slightly west so the venue remains visible alongside the sidebar panel
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          venue.longitude - 0.006,
          venue.latitude - 0.003,
          1400
        ),
        orientation: {
          heading: Cesium.Math.toRadians(335),
          pitch: Cesium.Math.toRadians(-35),
          roll: 0,
        },
        duration: 1.5,
        easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT,
      });
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      handler.destroy();
    };
  }, [viewerReady, venues, viewerRef, setSelectedVenue, setSidebarOpen]);

  // Headless component — no DOM output
  return null;
}
