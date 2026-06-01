/**
 * GlobeViewer — Cesium Viewer Initialization & Scene Configuration
 *
 * RESPONSIBILITIES:
 *   1. Renders the host <div> that Cesium mounts its WebGL canvas into
 *   2. Initializes the Cesium.Viewer with all UI chrome disabled
 *   3. Configures the dark Stadia Maps base imagery layer
 *   4. Asynchronously adds OSM 3D Buildings with a dark desaturated style
 *   5. Positions the camera at the initial birds-eye view over South Philly
 *   6. Signals viewerReady via Zustand so sibling entity layers can activate
 *   7. Destroys the viewer on component unmount to prevent WebGL context leaks
 *
 * WHY NO React.StrictMode (see main.tsx):
 *   StrictMode intentionally double-invokes effects during development to detect
 *   side effects. Cesium's Viewer creates a single WebGL rendering context bound
 *   to a specific DOM element. The second mount cycle attempts to attach a second
 *   context to the same element, which either throws or produces a corrupt scene.
 *   Disabling StrictMode at the root resolves this without any functional tradeoff.
 *
 * WHY useRef for the viewer (not useState):
 *   The viewer is a long-lived imperative object — React should not be aware of
 *   its changes. useState would trigger re-renders on every viewer property update.
 *   viewerReady (a Zustand boolean) is the proper signal for dependent components.
 *
 * INITIAL CAMERA:
 *   The camera is positioned above South Philadelphia looking northwest toward
 *   Center City, framing both the sports complex (39.9016, -75.1720) and the
 *   downtown skyline in a single cinematic angle per the product spec.
 */

import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { useCesiumViewer } from '../../context/CesiumViewerContext';
import { useAppStore } from '../../store/useAppStore';

export function GlobeViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useCesiumViewer();
  const setViewerReady = useAppStore((s) => s.setViewerReady);

  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    // ── Ion Token ──────────────────────────────────────────────────────────────
    const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN;
    if (!ionToken || ionToken === 'your_cesium_ion_token_here') {
      console.warn(
        '[GlobeViewer] VITE_CESIUM_ION_TOKEN is missing or unset. ' +
          '3D Buildings and Ion asset streaming will be unavailable. ' +
          'Add your token to .env to enable full 3D scene rendering.'
      );
    } else {
      Cesium.Ion.defaultAccessToken = ionToken;
    }

    // ── Viewer Construction ────────────────────────────────────────────────────
    // All default UI chrome is disabled — the app provides its own React panels.
    const viewer = new Cesium.Viewer(containerRef.current, {
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      navigationInstructionsInitiallyVisible: false,
      // Disable Cesium's default credit display to reduce visual noise
      creditContainer: document.createElement('div'),
    });



    // ── Scene Quality Settings ────────────────────────────────────────────────
    viewer.scene.globe.enableLighting = false;
    viewer.scene.globe.showGroundAtmosphere = false;
    if (viewer.scene.skyBox) viewer.scene.skyBox.show = false;
    if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false;
    if (viewer.scene.sun) viewer.scene.sun.show = false;
    if (viewer.scene.moon) viewer.scene.moon.show = false;
    // Fog reduction for clearer urban views at medium zoom
    viewer.scene.fog.enabled = false;

    // ── Initial Camera Position ────────────────────────────────────────────────
    // Birds-eye angle from above South Philadelphia, heading NNW toward Center City.
    // This frame captures the South Philly Sports Complex and downtown skyline
    // simultaneously per the "Initial Landing State" spec in §2.
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(-75.175, 39.882, 3800),
      orientation: {
        heading: Cesium.Math.toRadians(335),  // NNW toward Center City
        pitch: Cesium.Math.toRadians(-30),     // Angled down from horizontal
        roll: 0,
      },
    });

    // ── OSM 3D Buildings ──────────────────────────────────────────────────────
    // WHY createOsmBuildingsAsync: The OSM building tileset (Ion asset 96188)
    // provides real-world architectural geometry for the entire Philadelphia region.
    // The building style applies a 50% transparent black color.
    (async () => {
      try {
        const osmBuildings = await Cesium.createOsmBuildingsAsync();
        viewer.scene.primitives.add(osmBuildings);
        osmBuildings.style = new Cesium.Cesium3DTileStyle({
          color: "color('#000000', 0.5)",
        });
      } catch (err) {
        console.warn('[GlobeViewer] OSM Buildings failed to load (Ion token required):', err);
      }
    })();

    // ── Store viewer ref + signal readiness ───────────────────────────────────
    viewerRef.current = viewer;
    setViewerReady(true);

    // ── Cleanup on unmount ────────────────────────────────────────────────────
    return () => {
      setViewerReady(false);
      if (!viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      id="cesium-container"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
      }}
    />
  );
}
