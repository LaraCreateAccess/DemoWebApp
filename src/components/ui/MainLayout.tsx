/**
 * MainLayout — Application Shell & Overlay Positioning
 *
 * LAYOUT PHILOSOPHY:
 *   The CesiumJS globe fills the entire viewport as a fixed-position background.
 *   All React UI panels are absolutely positioned overlays layered on top of the
 *   3D canvas using z-index stacking. This layout module defines the structural
 *   grid for those overlay positions without imposing any specific visual styles
 *   on its children.
 *
 * Z-INDEX HIERARCHY:
 *   0   — Cesium WebGL canvas (managed by GlobeViewer, position: fixed)
 *   10  — Genre filter header bar (always on top)
 *   20  — Sidebar panel
 *   30  — Route details badge
 *   100 — Any modal overlays (not currently used)
 */

import type { ReactNode } from 'react';

interface MainLayoutProps {
  header: ReactNode;
  sidebar: ReactNode;
  routeDetails: ReactNode;
}

export function MainLayout({ header, sidebar, routeDetails }: MainLayoutProps) {
  return (
    <div className="main-layout" aria-label="Application overlay panels">
      {/* Top header bar — genre filters */}
      <header className="main-layout__header" role="banner">
        {header}
      </header>

      {/* Right-side sliding venue info + routing panel */}
      <aside className="main-layout__sidebar" role="complementary" aria-label="Venue information">
        {sidebar}
      </aside>

      {/* Bottom-left route summary badge */}
      <div className="main-layout__route-badge" role="status" aria-live="polite">
        {routeDetails}
      </div>
    </div>
  );
}
