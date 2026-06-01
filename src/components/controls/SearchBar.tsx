/**
 * SearchBar — Debounced Geoapify Autocomplete Address Input
 *
 * DEBOUNCE STRATEGY:
 *   A 300ms debounce is applied to the raw input value before it is passed to
 *   the useAutocomplete hook. Without debouncing, every keystroke would trigger
 *   a separate API request. The debounce collapses rapid-fire keystrokes into a
 *   single request fired 300ms after the user pauses typing.
 *
 *   The debounce is implemented manually using useEffect + setTimeout rather
 *   than a utility library, to minimize dependencies and make the timing
 *   mechanism explicit for maintainers.
 *
 * AUTOCOMPLETE RESULT SELECTION:
 *   When a result is selected from the dropdown, its lat/lon coordinates are
 *   stored in Zustand via setStartCoords. This triggers useRouting (which is
 *   enabled when both startCoords and selectedVenue are set) to automatically
 *   fire a routing calculation and store the result in React Query's cache.
 *
 * ACCESSIBILITY:
 *   The suggestions list uses role="listbox" with role="option" per items,
 *   matching ARIA autocomplete widget conventions.
 */

import { useState, useEffect, useRef } from 'react';
import { useAutocomplete } from '../../hooks/useAutocomplete';
import { useAppStore } from '../../store/useAppStore';
import type { AutocompleteResult } from '../../types';

interface SearchBarProps {
  /** Placeholder text shown inside the input when empty */
  placeholder?: string;
}

export function SearchBar({ placeholder = 'Enter starting address…' }: SearchBarProps) {
  const [inputValue, setInputValue]     = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const setStartCoords = useAppStore((s) => s.setStartCoords);
  const setRoutingPanelOpen = useAppStore((s) => s.setRoutingPanelOpen);

  // ── Debounce: collapse rapid keystrokes into one query at 300ms ────────────
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(inputValue);
    }, 300);
    return () => clearTimeout(timer);
  }, [inputValue]);

  const { data: suggestions = [], isFetching } = useAutocomplete(debouncedQuery, true);

  // ── Close dropdown on outside click ───────────────────────────────────────
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // ── Show dropdown when suggestions arrive ─────────────────────────────────
  useEffect(() => {
    setShowDropdown(suggestions.length > 0 && inputValue.length >= 2);
  }, [suggestions, inputValue]);

  function handleResultSelect(result: AutocompleteResult) {
    setInputValue(result.formatted);
    setShowDropdown(false);
    setStartCoords({ lat: result.lat, lon: result.lon });
    // Close routing panel to allow RouteLayer camera fly-to to be visible
    setRoutingPanelOpen(false);
  }

  return (
    <div ref={containerRef} className="search-bar" role="combobox" aria-expanded={showDropdown}>
      <div className="search-bar__input-row">
        <span className="search-bar__icon" aria-hidden="true">⊕</span>
        <input
          id="routing-search-input"
          className="search-bar__input"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
          placeholder={placeholder}
          autoComplete="off"
          aria-label="Starting address for route"
          aria-autocomplete="list"
          aria-controls="search-suggestions"
        />
        {isFetching && <span className="search-bar__spinner" aria-label="Loading suggestions" />}
        {inputValue && (
          <button
            className="search-bar__clear"
            onClick={() => {
              setInputValue('');
              setDebouncedQuery('');
              setStartCoords(null);
            }}
            aria-label="Clear search input"
          >
            ✕
          </button>
        )}
      </div>

      {showDropdown && (
        <ul
          id="search-suggestions"
          className="search-bar__dropdown"
          role="listbox"
          aria-label="Address suggestions"
        >
          {suggestions.map((result, i) => (
            <li
              key={`${result.lat}-${result.lon}-${i}`}
              role="option"
              aria-selected={false}
              className="search-bar__option"
              onMouseDown={() => handleResultSelect(result)}
            >
              <span className="search-bar__option-icon" aria-hidden="true">📍</span>
              {result.formatted}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
