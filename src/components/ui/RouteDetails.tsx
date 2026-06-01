/**
 * RouteDetails — Route Summary Badge
 *
 * DISPLAY LOGIC:
 *   This component reads routing data from the useRouting hook and renders a
 *   compact overlay card showing the calculated distance and estimated travel
 *   time. It only renders when valid routing data is available.
 *
 * FORMATTING:
 *   Distance is displayed in miles (converted from meters) for US audience
 *   familiarity. Time is formatted as "Xh Ym" for trips over an hour,
 *   or "Xm" for shorter journeys.
 *
 * MODE INDICATOR:
 *   A colored dot and mode label show which transport type was used,
 *   matching the polyline color coding in RouteLayer.
 */

import { useRouting } from '../../hooks/useRouting';
import { useAppStore } from '../../store/useAppStore';
import type { RouteMode } from '../../types';

// ─── Formatting Utilities ─────────────────────────────────────────────────────

function formatDistance(meters: number): string {
  const miles = meters / 1609.34;
  return miles < 0.1
    ? `${Math.round(meters)} m`
    : `${miles.toFixed(1)} mi`;
}

function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// ─── Mode Labels & Colors ─────────────────────────────────────────────────────

const MODE_LABEL: Record<RouteMode, string> = {
  drive:   '🚗 Driving',
  walk:    '🚶 Walking',
  transit: '🚌 Transit',
};

const MODE_COLOR: Record<RouteMode, string> = {
  drive:   '#00BFFF',
  walk:    '#FF00FF',
  transit: '#39FF14',
};

// ─── Component ────────────────────────────────────────────────────────────────

export function RouteDetails() {
  const { data: routeData, isLoading } = useRouting();
  const startCoords = useAppStore((s) => s.startCoords);
  const selectedVenue = useAppStore((s) => s.selectedVenue);

  // Show loading state when a route is being calculated
  if (isLoading && startCoords && selectedVenue) {
    return (
      <div className="route-badge route-badge--loading" aria-busy="true">
        <span className="route-badge__spinner" />
        <span>Calculating route…</span>
      </div>
    );
  }

  if (!routeData) return null;

  const modeColor = MODE_COLOR[routeData.mode];

  return (
    <div className="route-badge" style={{ '--route-color': modeColor } as React.CSSProperties}>
      <div className="route-badge__mode">
        <span
          className="route-badge__dot"
          style={{ background: modeColor, boxShadow: `0 0 8px ${modeColor}` }}
        />
        {MODE_LABEL[routeData.mode]}
      </div>
      <div className="route-badge__stats">
        <div className="route-badge__stat">
          <span className="route-badge__stat-label">Distance</span>
          <span className="route-badge__stat-value">{formatDistance(routeData.distance)}</span>
        </div>
        <div className="route-badge__divider" />
        <div className="route-badge__stat">
          <span className="route-badge__stat-label">Est. Time</span>
          <span className="route-badge__stat-value">{formatDuration(routeData.time)}</span>
        </div>
      </div>
    </div>
  );
}
