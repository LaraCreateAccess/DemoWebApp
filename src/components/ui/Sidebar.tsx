/**
 * Sidebar — Venue Info Panel & Routing Sub-Panel
 *
 * PANEL STRUCTURE:
 *   The sidebar has two stacked sections controlled by Zustand toggle state:
 *
 *   1. VENUE DETAIL (always shown when sidebarOpen === true):
 *      - Venue name and genre tags
 *      - Upcoming event schedule with dates and ticket links
 *      - "Explore Routes" button to expand the routing panel
 *
 *   2. ROUTING SUB-PANEL (shown when routingPanelOpen === true):
 *      - Transport mode selector (Transit / Walking / Driving)
 *      - SearchBar address autocomplete for origin selection
 *      - Instruction text guiding user to select a starting point
 *
 * SLIDE ANIMATION:
 *   The sidebar uses a CSS transform translateX animation defined in index.css.
 *   The `sidebar--open` class applies the slide-in state. This is CSS-driven
 *   rather than JS-animated to leverage the GPU compositor thread and avoid
 *   layout thrashing during Cesium's concurrent WebGL render loop.
 *
 * TICKET LINKS:
 *   Event URLs link directly to Ticketmaster's ticket purchase page for each
 *   concert. Links open in a new tab with rel="noopener noreferrer" for security.
 *   For demo data, the URL is '#' and the link is rendered as non-functional.
 */

import { useAppStore } from '../../store/useAppStore';
import { SearchBar } from '../controls/SearchBar';
import type { RouteMode } from '../../types';

// ─── Mode Selector Options ────────────────────────────────────────────────────

const ROUTE_MODES: Array<{ id: RouteMode; label: string; icon: string; color: string }> = [
  { id: 'transit', label: 'Transit', icon: '🚌', color: '#39FF14' },
  { id: 'walk',    label: 'Walking', icon: '🚶', color: '#FF00FF' },
  { id: 'drive',   label: 'Driving', icon: '🚗', color: '#00BFFF' },
];

// ─── Date Formatting ──────────────────────────────────────────────────────────

function formatEventDate(isoDate: string): string {
  if (isoDate === 'TBD') return 'TBD';
  try {
    return new Date(isoDate + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function Sidebar() {
  const sidebarOpen       = useAppStore((s) => s.sidebarOpen);
  const routingPanelOpen  = useAppStore((s) => s.routingPanelOpen);
  const selectedVenue     = useAppStore((s) => s.selectedVenue);
  const routeMode         = useAppStore((s) => s.routeMode);
  const startCoords       = useAppStore((s) => s.startCoords);

  const closeSidebar        = useAppStore((s) => s.closeSidebar);
  const setRoutingPanelOpen = useAppStore((s) => s.setRoutingPanelOpen);
  const setRouteMode        = useAppStore((s) => s.setRouteMode);
  const resetRouting        = useAppStore((s) => s.resetRouting);

  return (
    <div
      className={`sidebar ${sidebarOpen ? 'sidebar--open' : ''}`}
      role="dialog"
      aria-modal="false"
      aria-label={selectedVenue ? `${selectedVenue.name} venue details` : 'Venue details'}
    >
      {selectedVenue && (
        <>
          {/* ── Header ─────────────────────────────────────────────────── */}
          <div className="sidebar__header">
            <div className="sidebar__title-group">
              <h2 className="sidebar__venue-name">{selectedVenue.name}</h2>
              <div className="sidebar__genres">
                {selectedVenue.genres.slice(0, 4).map((g) => (
                  <span key={g} className="sidebar__genre-tag">{g}</span>
                ))}
              </div>
            </div>
            <button
              className="sidebar__close"
              onClick={closeSidebar}
              aria-label="Close venue panel"
              id="sidebar-close-btn"
            >
              ✕
            </button>
          </div>

          {/* ── Event Schedule ──────────────────────────────────────────── */}
          <div className="sidebar__section">
            <h3 className="sidebar__section-title">Upcoming Events</h3>
            {selectedVenue.events.length === 0 ? (
              <p className="sidebar__empty">No upcoming events found.</p>
            ) : (
              <ul className="sidebar__event-list">
                {selectedVenue.events.map((event) => (
                  <li key={event.id} className="sidebar__event">
                    <div className="sidebar__event-info">
                      <span className="sidebar__event-date">{formatEventDate(event.date)}</span>
                      <span className="sidebar__event-name">{event.name}</span>
                      {event.genres.length > 0 && (
                        <span className="sidebar__event-genre">{event.genres[0]}</span>
                      )}
                    </div>
                    {event.url && event.url !== '#' ? (
                      <a
                        href={event.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sidebar__ticket-link"
                        aria-label={`Get tickets for ${event.name}`}
                      >
                        Tickets →
                      </a>
                    ) : (
                      <span className="sidebar__ticket-link sidebar__ticket-link--demo">
                        Demo
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ── Explore Routes Toggle ───────────────────────────────────── */}
          {!routingPanelOpen && (
            <div className="sidebar__section">
              <button
                id="explore-routes-btn"
                className="sidebar__routes-btn"
                onClick={() => setRoutingPanelOpen(true)}
              >
                <span>⊕</span> Explore Routes
              </button>
            </div>
          )}

          {/* ── Routing Sub-Panel ───────────────────────────────────────── */}
          {routingPanelOpen && (
            <div className="sidebar__section sidebar__routing">
              <div className="sidebar__routing-header">
                <h3 className="sidebar__section-title">Plan Your Route</h3>
                <button
                  className="sidebar__routing-close"
                  onClick={resetRouting}
                  aria-label="Close routing panel"
                >
                  ✕
                </button>
              </div>

              {/* Transport mode segmented control */}
              <div
                className="mode-selector"
                role="group"
                aria-label="Select transport mode"
              >
                {ROUTE_MODES.map((m) => (
                  <button
                    key={m.id}
                    id={`mode-btn-${m.id}`}
                    className={`mode-btn ${routeMode === m.id ? 'mode-btn--active' : ''}`}
                    style={
                      routeMode === m.id
                        ? ({ '--mode-color': m.color } as React.CSSProperties)
                        : undefined
                    }
                    onClick={() => setRouteMode(m.id)}
                    aria-pressed={routeMode === m.id}
                  >
                    <span>{m.icon}</span>
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {/* Address autocomplete search */}
              <div className="sidebar__search-wrapper">
                <SearchBar placeholder="Enter your starting address…" />
              </div>

              {startCoords && (
                <p className="sidebar__routing-status">
                  ✓ Origin set — calculating {routeMode} route to {selectedVenue.name}…
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
