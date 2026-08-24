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
  const inputRef    = useRef<HTMLInputElement>(null)

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { setLocalValue(query) }, [query])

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
    <div className="space-y-3 max-w-4xl mx-auto">
      {/* Search input */}
      <div className="relative w-full">
        <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary">
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          ) : (
            <Search className="h-5 w-5" />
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
          className="
            h-12 w-full rounded-2xl border border-glass-border bg-white/[0.06] pl-11 pr-11
            text-sm font-semibold text-text-primary shadow-float backdrop-blur-xl
            placeholder:text-text-tertiary
            transition-all duration-200
            focus:border-accent focus:bg-white/[0.09] focus:outline-none focus:ring-1 focus:ring-accent
          "
        />
        {localValue && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-text-secondary transition-all hover:bg-white/20 hover:text-text-primary focus:outline-none"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
      <label className="sr-only" htmlFor={`filter-${label}`}>{label}</label>
      <select
        id={`filter-${label}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`
          h-9 w-full appearance-none rounded-xl border bg-black/60 pl-3 pr-7 text-xs font-semibold
          outline-none transition-all duration-200 cursor-pointer
          ${isFiltered
            ? 'border-accent text-accent bg-accent/15'
            : 'border-glass-border text-text-secondary hover:border-glass-border-strong hover:text-text-primary'
          }
          focus:border-accent
        `}
      >
        {options.map(([optVal, optLabel]) => (
          <option key={optVal} value={optVal} className="bg-bg-sheet text-text-primary">
            {optLabel}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${isFiltered ? 'text-accent' : 'text-text-tertiary'}`}
        aria-hidden="true"
      />
    </div>
  )
}

