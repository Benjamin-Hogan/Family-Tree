import { useMemo } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import type { Gender, VitalStatus } from '@shared/types/person'

export function FilterPanel() {
  const { document: doc, filters, setFilter, resetFilters, selectedPersonId } = useFamilyTreeStore()

  const hasActiveFilters =
    filters.searchQuery ||
    filters.generations ||
    filters.surnames.length > 0 ||
    filters.branchAncestorId ||
    filters.ancestorBranchId ||
    filters.nuclearFamilyPersonId ||
    filters.vitalStatus !== 'all' ||
    filters.genders.length > 0 ||
    filters.birthYearRange ||
    filters.showOnlyWithPhotos

  // Which grouping button is currently active
  const activeGrouping: 'all' | 'nuclear' | 'ancestors' | 'descendants' =
    filters.nuclearFamilyPersonId ? 'nuclear' :
    filters.ancestorBranchId      ? 'ancestors' :
    filters.branchAncestorId      ? 'descendants' : 'all'

  const applyGrouping = (mode: 'all' | 'nuclear' | 'ancestors' | 'descendants') => {
    if (mode === activeGrouping || mode === 'all') {
      // Reset only the grouping filters, keep other filters intact
      setFilter('nuclearFamilyPersonId', null)
      setFilter('ancestorBranchId', null)
      setFilter('branchAncestorId', null)
      return
    }
    setFilter('nuclearFamilyPersonId', mode === 'nuclear' ? selectedPersonId : null)
    setFilter('ancestorBranchId',      mode === 'ancestors' ? selectedPersonId : null)
    setFilter('branchAncestorId',      mode === 'descendants' ? selectedPersonId : null)
  }

  // Collect all unique surnames
  const allSurnames = useMemo(() => {
    if (!doc) return []
    const set = new Set<string>()
    Object.values(doc.persons).forEach((p) => {
      if (p.lastName) set.add(p.lastName)
      if (p.maidenName) set.add(p.maidenName)
    })
    return Array.from(set).sort()
  }, [doc?.persons])

  // Generation range in the current tree
  const genRange = useMemo(() => {
    if (!doc) return { min: 0, max: 0 }
    const gens = Object.values(doc.persons).map((p) => p.generation ?? 0)
    if (gens.length === 0) return { min: 0, max: 0 }
    return { min: Math.min(...gens), max: Math.max(...gens) }
  }, [doc?.persons])

  if (!doc) {
    return <div className="p-4 text-sm text-gray-400 text-center mt-8">No tree open</div>
  }

  const toggleGender = (g: Gender) => {
    const current = filters.genders
    setFilter('genders', current.includes(g) ? current.filter((x) => x !== g) : [...current, g])
  }

  const toggleSurname = (s: string) => {
    const current = filters.surnames
    setFilter('surnames', current.includes(s) ? current.filter((x) => x !== s) : [...current, s])
  }

  const selectedPerson = selectedPersonId ? doc.persons[selectedPersonId] : null

  return (
    <div className="p-3 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-700">Filters</span>
        {hasActiveFilters && (
          <button onClick={resetFilters} className="text-xs text-blue-500 hover:text-blue-700">
            Reset all
          </button>
        )}
      </div>

      {/* Quick Views */}
      <div>
        <label className="filter-label">Focus View</label>
        <p className="text-xs text-gray-400 mb-2">
          {selectedPersonId ? 'Click to show only these people' : 'Select a person to focus'}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {([
            { mode: 'all',         label: 'All',            desc: 'Show everyone' },
            { mode: 'nuclear',     label: 'Nuclear Family', desc: 'Parents · Spouse · Children' },
            { mode: 'ancestors',   label: 'Ancestors',      desc: 'Full ancestor chain' },
            { mode: 'descendants', label: 'Descendants',    desc: 'All descendants' },
          ] as const).map(({ mode, label, desc }) => {
            const isActive = activeGrouping === mode
            const needsPerson = mode !== 'all'
            const disabled = needsPerson && !selectedPersonId
            return (
              <button
                key={mode}
                onClick={() => applyGrouping(mode)}
                disabled={disabled}
                title={desc}
                className={`text-xs px-2.5 py-2 rounded-lg border text-left transition-colors ${
                  isActive
                    ? 'bg-blue-500 text-white border-blue-500'
                    : disabled
                    ? 'border-gray-200 text-gray-300 cursor-not-allowed'
                    : 'border-gray-300 text-gray-600 hover:border-blue-400 hover:bg-blue-50'
                }`}
              >
                <div className="font-medium">{label}</div>
                <div className={`text-[10px] mt-0.5 ${isActive ? 'text-blue-100' : 'text-gray-400'}`}>{desc}</div>
              </button>
            )
          })}
        </div>
      </div>

      {/* By Generation quick pills */}
      {genRange.min !== genRange.max && (
        <div>
          <label className="filter-label">By Generation</label>
          <div className="flex gap-1 flex-wrap">
            {Array.from({ length: genRange.max - genRange.min + 1 }, (_, i) => genRange.min + i).map((gen) => {
              const isActive = filters.generations?.min === gen && filters.generations?.max === gen
              return (
                <button
                  key={gen}
                  onClick={() =>
                    setFilter('generations', isActive ? null : { min: gen, max: gen })
                  }
                  className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                    isActive
                      ? 'bg-indigo-500 text-white border-indigo-500'
                      : 'border-gray-300 text-gray-600 hover:border-indigo-400'
                  }`}
                  title={`Show generation ${gen}`}
                >
                  Gen {gen}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="border-t border-gray-200" />

      {/* Search */}
      <div>
        <label className="filter-label">Search</label>
        <input
          value={filters.searchQuery}
          onChange={(e) => setFilter('searchQuery', e.target.value)}
          placeholder="Name, place, notes…"
          className="input text-sm w-full"
        />
      </div>

      {/* Highlight mode */}
      <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          checked={filters.highlightMode}
          onChange={(e) => setFilter('highlightMode', e.target.checked)}
          className="rounded"
        />
        Dim non-matches (don't hide)
      </label>

      <div className="border-t border-gray-200" />

      {/* Branch filter */}
      {selectedPerson && (
        <div>
          <label className="filter-label">Branch</label>
          <button
            className={`text-xs w-full text-left px-3 py-2 rounded-lg border transition-colors ${
              filters.branchAncestorId === selectedPersonId
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
            onClick={() =>
              setFilter(
                'branchAncestorId',
                filters.branchAncestorId === selectedPersonId ? null : selectedPersonId
              )
            }
          >
            {filters.branchAncestorId === selectedPersonId
              ? `✓ Showing descendants of ${selectedPerson.firstName}`
              : `Show only ${selectedPerson.firstName}'s descendants`}
          </button>
        </div>
      )}

      {/* Vital status */}
      <div>
        <label className="filter-label">Status</label>
        <select
          value={filters.vitalStatus}
          onChange={(e) => setFilter('vitalStatus', e.target.value as VitalStatus | 'all')}
          className="input text-sm w-full"
        >
          <option value="all">All</option>
          <option value="living">Living</option>
          <option value="deceased">Deceased</option>
          <option value="unknown">Unknown</option>
        </select>
      </div>

      {/* Gender */}
      <div>
        <label className="filter-label">Gender</label>
        <div className="flex gap-2 flex-wrap">
          {(['male', 'female', 'nonbinary', 'unknown'] as Gender[]).map((g) => (
            <button
              key={g}
              onClick={() => toggleGender(g)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors capitalize ${
                filters.genders.includes(g)
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'border-gray-300 text-gray-600 hover:border-blue-400'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Surnames */}
      {allSurnames.length > 0 && (
        <div>
          <label className="filter-label">Surnames</label>
          <div className="flex gap-1.5 flex-wrap max-h-32 overflow-y-auto">
            {allSurnames.map((s) => (
              <button
                key={s}
                onClick={() => toggleSurname(s)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  filters.surnames.includes(s)
                    ? 'bg-purple-500 text-white border-purple-500'
                    : 'border-gray-300 text-gray-600 hover:border-purple-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Generation filter */}
      <div>
        <label className="filter-label">
          Generations ({genRange.min} to {genRange.max})
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder={`Min (${genRange.min})`}
            value={filters.generations?.min ?? ''}
            onChange={(e) => {
              const min = parseInt(e.target.value)
              if (isNaN(min)) {
                setFilter('generations', null)
              } else {
                setFilter('generations', { min, max: filters.generations?.max ?? genRange.max })
              }
            }}
            className="input text-sm"
          />
          <input
            type="number"
            placeholder={`Max (${genRange.max})`}
            value={filters.generations?.max ?? ''}
            onChange={(e) => {
              const max = parseInt(e.target.value)
              if (isNaN(max)) {
                setFilter('generations', null)
              } else {
                setFilter('generations', { min: filters.generations?.min ?? genRange.min, max })
              }
            }}
            className="input text-sm"
          />
        </div>
      </div>

      {/* Birth year range */}
      <div>
        <label className="filter-label">Birth Year Range</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="From"
            value={filters.birthYearRange?.start ?? ''}
            onChange={(e) => {
              const start = parseInt(e.target.value)
              if (isNaN(start)) {
                setFilter('birthYearRange', null)
              } else {
                setFilter('birthYearRange', { start, end: filters.birthYearRange?.end ?? new Date().getFullYear() })
              }
            }}
            className="input text-sm"
          />
          <input
            type="number"
            placeholder="To"
            value={filters.birthYearRange?.end ?? ''}
            onChange={(e) => {
              const end = parseInt(e.target.value)
              if (isNaN(end)) {
                setFilter('birthYearRange', null)
              } else {
                setFilter('birthYearRange', { start: filters.birthYearRange?.start ?? 1400, end })
              }
            }}
            className="input text-sm"
          />
        </div>
      </div>

      {/* Photos only */}
      <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          checked={filters.showOnlyWithPhotos}
          onChange={(e) => setFilter('showOnlyWithPhotos', e.target.checked)}
          className="rounded"
        />
        Show only people with photos
      </label>
    </div>
  )
}
