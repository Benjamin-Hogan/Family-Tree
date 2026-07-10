import { useEffect, useRef, useState, useMemo } from 'react'
import { useUIStore } from '../store/ui-store'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { formatDateRange } from '../lib/date-utils'
import { usePrintView } from '../hooks/usePrintView'

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, openDialog, pushNav, setViewMode } = useUIStore()
  const { document: doc, selectPerson } = useFamilyTreeStore()
  const { printCurrentView } = usePrintView()
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Global Ctrl+K to open
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setCommandPaletteOpen(!commandPaletteOpen)
      }
      if (e.key === 'Escape' && commandPaletteOpen) setCommandPaletteOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [commandPaletteOpen, setCommandPaletteOpen])

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('')
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [commandPaletteOpen])

  const persons = useMemo(() => (doc ? Object.values(doc.persons) : []), [doc])

  const results = useMemo(() => {
    const q = query.toLowerCase().trim()
    if (!q) return persons.slice(0, 12)
    return persons
      .filter((p) => {
        const name = [p.firstName, p.middleName, p.lastName, p.maidenName, p.nickname]
          .filter(Boolean).join(' ').toLowerCase()
        return name.includes(q)
      })
      .slice(0, 12)
  }, [query, persons])

  const actions = useMemo(() => {
    if (query) return []
    return [
      { icon: '➕', label: 'Add Person',         shortcut: 'Ctrl+P', action: () => { openDialog('addPerson'); close() } },
      { icon: '🔗', label: 'Add Relationship',   shortcut: '',       action: () => { openDialog('addRelationship'); close() } },
      { icon: '📤', label: 'Export Tree',         shortcut: '',       action: () => { setViewMode('tree'); openDialog('export'); close() } },
      { icon: '🖨️', label: 'Print Current View',  shortcut: '',       action: () => { printCurrentView().catch((err) => console.error('Print failed', err)); close() } },
      { icon: '✨', label: 'Import from Text (AI)', shortcut: '',     action: () => { openDialog('pasteImport'); close() } },
    ]
  }, [query, openDialog, setViewMode, printCurrentView])

  const close = () => setCommandPaletteOpen(false)

  const jumpToPerson = (id: string) => {
    selectPerson(id)
    pushNav(id)
    close()
  }

  if (!commandPaletteOpen) return null

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-start justify-center pt-24 bg-black/40 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg mx-4 overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
          <span className="text-gray-400 text-lg">🔍</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people or type a command…"
            className="flex-1 outline-none text-gray-900 placeholder-gray-400 text-sm bg-transparent"
          />
          <kbd className="text-xs text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">Esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto py-1">
          {/* Actions */}
          {actions.length > 0 && (
            <div>
              <p className="px-4 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Actions</p>
              {actions.map((a, i) => (
                <button key={i} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors" onClick={a.action}>
                  <span className="w-5 text-center">{a.icon}</span>
                  <span className="flex-1 text-left">{a.label}</span>
                  {a.shortcut && <kbd className="text-xs text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">{a.shortcut}</kbd>}
                </button>
              ))}
            </div>
          )}

          {/* People */}
          {results.length > 0 && (
            <div>
              <p className="px-4 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                {query ? 'People' : 'Recent People'}
              </p>
              {results.map((p) => {
                const fullName = [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ')
                const dates = formatDateRange(p.birthDate, p.deathDate)
                return (
                  <button
                    key={p.id}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-blue-50 transition-colors"
                    onClick={() => jumpToPerson(p.id)}
                  >
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 ${
                      p.gender === 'male' ? 'bg-blue-500' : p.gender === 'female' ? 'bg-pink-500' : 'bg-gray-400'
                    }`}>
                      {p.firstName?.[0]?.toUpperCase() ?? '?'}
                    </span>
                    <div className="text-left min-w-0">
                      <div className="font-medium text-gray-900 truncate">{fullName}</div>
                      {dates && <div className="text-xs text-gray-400">{dates}</div>}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {query && results.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-gray-400">No people found for "{query}"</div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-gray-100 flex gap-4 text-xs text-gray-400">
          <span>↑↓ Navigate</span>
          <span>↵ Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  )
}
