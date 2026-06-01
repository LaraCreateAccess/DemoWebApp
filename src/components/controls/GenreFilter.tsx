/**
 * GenreFilter — Horizontal Genre Toggle Bar
 *
 * INTERACTION MODEL:
 *   Renders a row of pill-style toggle buttons, one per musical genre category.
 *   Clicking an inactive genre sets it as the active filter in Zustand state.
 *   Clicking the already-active genre deactivates the filter (show-all mode).
 *   This toggle behavior is implemented in useAppStore.setActiveGenre().
 *
 * STATE INTEGRATION:
 *   Reads activeGenre from Zustand to apply visual active/inactive styling.
 *   The actual genre-based entity opacity changes happen in VenueLayer, which
 *   reads the same activeGenre state via Cesium CallbackProperty per-frame.
 *   No explicit communication between these two components is needed — Zustand
 *   acts as the shared signal bus.
 *
 * GENRE LIST:
 *   The genre list is kept static here rather than derived from fetched event
 *   data. This ensures the filter bar renders immediately on load without
 *   waiting for the Ticketmaster API response, and stays consistent across
 *   sessions regardless of which genres happen to have events this week.
 */

import { useAppStore } from '../../store/useAppStore';

// The canonical genre set for the Philadelphia live music scene
const GENRES = ['Rock', 'Hip-Hop', 'Electronic', 'Jazz', 'Pop', 'Indie'] as const;

// Genre → neon accent color mapping for active state glow
const GENRE_COLORS: Record<string, string> = {
  Rock:       '#ff4d4d',
  'Hip-Hop':  '#ff9f00',
  Electronic: '#00ffff',
  Jazz:       '#a855f7',
  Pop:        '#ff00aa',
  Indie:      '#39ff14',
};

export function GenreFilter() {
  const activeGenre = useAppStore((s) => s.activeGenre);
  const setActiveGenre = useAppStore((s) => s.setActiveGenre);

  return (
    <div className="genre-filter" role="toolbar" aria-label="Filter venues by musical genre">
      <span className="genre-filter__label">GENRE</span>
      <div className="genre-filter__pills">
        {GENRES.map((genre) => {
          const isActive = activeGenre === genre;
          const accentColor = GENRE_COLORS[genre] ?? '#ff00ff';
          return (
            <button
              key={genre}
              id={`genre-btn-${genre.toLowerCase().replace(/[^a-z]/g, '-')}`}
              className={`genre-pill ${isActive ? 'genre-pill--active' : ''}`}
              style={isActive ? { '--pill-color': accentColor } as React.CSSProperties : undefined}
              onClick={() => setActiveGenre(genre)}
              aria-pressed={isActive}
              title={isActive ? `Clear ${genre} filter` : `Filter by ${genre}`}
            >
              {genre}
            </button>
          );
        })}
      </div>
    </div>
  );
}
