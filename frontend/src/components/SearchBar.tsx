import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Loader2, Search, X } from 'lucide-react'
import type { SearchFilters } from '@/api/search'
import { useSearchStore } from '@/stores/searchStore'

interface SearchBarProps {
  onSearch: (query: string) => void
  isLoading?: boolean
  filters: SearchFilters
  onFiltersChange: (filters: SearchFilters) => void
}

export function SearchBar({ onSearch, isLoading = false, filters, onFiltersChange }: SearchBarProps) {
  const { query, setQuery } = useSearchStore()
  const [localValue, setLocalValue] = useState(query)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    setLocalValue(query)
  }, [query])

  const submit = (value: string) => {
    if (!value.trim()) return
    setQuery(value)
    onSearch(value)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setLocalValue(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (val.trim()) debounceRef.current = setTimeout(() => submit(val), 400)
    else setQuery('')
  }

  const handleClear = () => {
    setLocalValue('')
    setQuery('')
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-3">
      {/* Search input */}
      <div className="relative w-full">
        <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
          ) : (
            <Search className="h-4 w-4" />
          )}
        </div>
        <input
          ref={inputRef}
          type="text"
          id="search-input"
          aria-label="Search songs, artists or albums"
          value={localValue}
          onChange={handleChange}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (debounceRef.current) clearTimeout(debounceRef.current)
              submit(localValue)
            }
            if (e.key === 'Escape') handleClear()
          }}
          placeholder="Search songs, artists, albums..."
          autoComplete="off"
          spellCheck={false}
          className="h-10 w-full rounded-md border border-border-default bg-bg-elevated pl-9 pr-9 text-sm text-text-primary transition-colors placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/30 input-shadow"
        />
        {localValue && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 flex min-h-8 min-w-8 -translate-y-1/2 items-center justify-center rounded text-text-tertiary transition-all active:scale-95 hover:text-text-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filters — styled custom selects, no native default appearance */}
      <div className="grid grid-cols-3 gap-2">
        <FilterSelect
          label="Duration"
          value={filters.duration ?? ''}
          onChange={(v) => onFiltersChange({ ...filters, duration: v as SearchFilters['duration'] })}
          options={[
            ['', 'Any length'],
            ['short', '< 4 min'],
            ['medium', '4–20 min'],
            ['long', '> 20 min'],
          ]}
        />
        <FilterSelect
          label="Upload date"
          value={filters.uploadDate ?? ''}
          onChange={(v) => onFiltersChange({ ...filters, uploadDate: v as SearchFilters['uploadDate'] })}
          options={[
            ['', 'Any time'],
            ['today', 'Today'],
            ['week', 'This week'],
            ['month', 'This month'],
            ['year', 'This year'],
          ]}
        />
        <FilterSelect
          label="Sort by"
          value={filters.sort ?? 'relevance'}
          onChange={(v) => onFiltersChange({ ...filters, sort: v as SearchFilters['sort'] })}
          options={[
            ['relevance', 'Relevant'],
            ['views', 'Most views'],
            ['date', 'Newest'],
          ]}
        />
      </div>
    </div>
  )
}

/**
 * Styled filter select — replaces the generic native <select> with a
 * theme-consistent control that matches the warm palette.
 * Still uses a native <select> under the hood for full keyboard/a11y support;
 * the custom arrow and border give it the identity it needs.
 */
function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: [string, string][]
}) {
  const isFiltered = value !== '' && value !== 'relevance'

  return (
    <div className="relative min-w-0">
      <label className="sr-only" htmlFor={`filter-${label}`}>
        {label}
      </label>
      <select
        id={`filter-${label}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-8 w-full appearance-none rounded border bg-bg-surface pl-2.5 pr-7 text-xs outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent/30 ${
          isFiltered
            ? 'border-accent/50 text-accent bg-accent-muted'
            : 'border-border-default text-text-secondary hover:border-border-strong hover:text-text-primary'
        }`}
      >
        {options.map(([optVal, optLabel]) => (
          <option key={optVal} value={optVal} style={{ background: '#221d18', color: '#f0e8dc' }}>
            {optLabel}
          </option>
        ))}
      </select>
      {/* Custom chevron — replaces the browser's default arrow */}
      <ChevronDown
        className={`pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 ${
          isFiltered ? 'text-accent' : 'text-text-tertiary'
        }`}
        aria-hidden="true"
      />
    </div>
  )
}
