import { SearchIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export type SelectFilter = {
  id: string
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
}

export function DataTableToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  filters = [],
  onClear,
  hasActiveFilters,
  children,
}: {
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  filters?: Array<SelectFilter>
  onClear: () => void
  hasActiveFilters: boolean
  /** Right-aligned actions, e.g. the "New product" button. */
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <DebouncedSearchInput
          value={search}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
        />

        {filters.map((filter) => (
          <Select key={filter.id} value={filter.value} onValueChange={filter.onChange}>
            <SelectTrigger className="w-[150px]" aria-label={filter.label}>
              <SelectValue placeholder={filter.label} />
            </SelectTrigger>
            <SelectContent>
              {filter.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ))}

        {hasActiveFilters ? (
          <Button variant="ghost" size="sm" onClick={onClear}>
            <XIcon className="size-4" />
            Clear
          </Button>
        ) : null}
      </div>

      {children ? <div className="flex items-center gap-2">{children}</div> : null}
    </div>
  )
}

/**
 * Typing shouldn't push a URL entry (and a query) per keystroke. Debounces
 * upstream, but stays in sync when the URL changes from elsewhere — back button,
 * "Clear", a bookmarked link.
 */
function DebouncedSearchInput({
  value,
  onChange,
  placeholder,
  delay = 300,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  delay?: number
}) {
  const [draft, setDraft] = useState(value)

  // Kept in a ref so an inline `onChange` prop doesn't restart the timer on
  // every parent render.
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    setDraft(value)
  }, [value])

  useEffect(() => {
    if (draft === value) return
    const timer = setTimeout(() => onChangeRef.current(draft), delay)
    return () => clearTimeout(timer)
  }, [draft, value, delay])

  return (
    <div className="relative w-full sm:max-w-64">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        className="pl-8"
      />
    </div>
  )
}
