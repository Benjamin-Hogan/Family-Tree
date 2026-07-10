import { useState, useRef } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { useHistoryStore } from '../../store/history-store'
import { usePrintView } from '../../hooks/usePrintView'

export function Toolbar() {
  const { document: doc, isDirty, filePath, loadDocument, markSaved } = useFamilyTreeStore()
  const { canUndo, canRedo, undo, redo } = useHistoryStore()
  const {
    openDialog, toggleSidebar, sidebarOpen, cutMode, toggleCutMode,
    viewMode, setViewMode, setCommandPaletteOpen,
    navBack, navForward, canNavBack, canNavForward,
    setAddPersonContext
  } = useUIStore()
  const { selectPerson } = useFamilyTreeStore()
  const { printCurrentView } = usePrintView()
  const [showFileMenu, setShowFileMenu] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [printError, setPrintError] = useState<string | null>(null)
  const fileRef = useRef<HTMLDivElement>(null)

  const handlePrint = async () => {
    setShowFileMenu(false)
    setPrinting(true)
    setPrintError(null)
    try {
      await printCurrentView()
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : 'Print failed')
    } finally {
      setPrinting(false)
    }
  }

  const handleNew = () => {
    setShowFileMenu(false)
    openDialog('newDocument')
  }

  const handleOpen = async () => {
    setShowFileMenu(false)
    const result = await window.api.openFile()
    if (result) loadDocument(result.document, result.filePath)
  }

  const handleSave = async () => {
    if (!doc) return
    if (filePath) {
      await window.api.saveFile(doc, filePath)
      markSaved(filePath)
    } else {
      const savedPath = await window.api.saveFileAs(doc)
      if (savedPath) markSaved(savedPath)
    }
  }

  const handleSaveAs = async () => {
    if (!doc) return
    const savedPath = await window.api.saveFileAs(doc)
    if (savedPath) markSaved(savedPath)
  }

  const handleUndo = () => {
    if (!canUndo || !doc) return
    const prev = undo()
    if (prev) loadDocument(prev, filePath ?? '')
  }

  const handleRedo = () => {
    if (!canRedo || !doc) return
    const next = redo(doc)
    if (next) loadDocument(next, filePath ?? '')
  }

  return (
    <header className="h-12 bg-white border-b border-gray-200 flex items-center px-3 gap-1 select-none z-20">
      {/* App logo */}
      <div className="flex items-center gap-2 mr-3 pr-3 border-r border-gray-200">
        <span className="text-lg">🌳</span>
        <span className="font-semibold text-gray-800 text-sm">
          {doc ? doc.meta.title : 'Family Tree'}
          {isDirty && <span className="text-blue-500 ml-0.5">•</span>}
        </span>
      </div>

      {/* File menu */}
      <div className="relative" ref={fileRef}>
        <button
          className="toolbar-btn"
          onClick={() => setShowFileMenu((v) => !v)}
          onBlur={(e) => {
            if (!fileRef.current?.contains(e.relatedTarget as Node)) setShowFileMenu(false)
          }}
        >
          File
        </button>
        {showFileMenu && (
          <div className="absolute top-full left-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
            <MenuButton onClick={handleNew} shortcut="Ctrl+N">New Tree</MenuButton>
            <MenuButton onClick={handleOpen} shortcut="Ctrl+O">Open…</MenuButton>
            <div className="border-t border-gray-100 my-1" />
            <MenuButton onClick={handleSave} shortcut="Ctrl+S" disabled={!doc}>
              Save{isDirty ? ' *' : ''}
            </MenuButton>
            <MenuButton onClick={handleSaveAs} disabled={!doc}>Save As…</MenuButton>
            <div className="border-t border-gray-100 my-1" />
            <MenuButton onClick={() => { setShowFileMenu(false); openDialog('importGedcom') }}>
              Import GEDCOM…
            </MenuButton>
            <MenuButton onClick={() => { setShowFileMenu(false); openDialog('pasteImport') }}>
              ✨ Import from Text Block (AI)…
            </MenuButton>
            <MenuButton
              onClick={() => { setShowFileMenu(false); setViewMode('tree'); openDialog('export') }}
              disabled={!doc}
            >
              Export…
            </MenuButton>
            <MenuButton onClick={handlePrint} disabled={!doc || printing || viewMode === 'list'}>
              {printing ? 'Printing…' : 'Print Current View…'}
            </MenuButton>
          </div>
        )}
      </div>

      {/* Separator */}
      <div className="w-px h-6 bg-gray-200 mx-1" />

      {/* Add buttons */}
      <button
        className="toolbar-btn-primary"
        onClick={() => { setAddPersonContext(null); openDialog('quickAdd') }}
        title="Quick Add (just a name — edit details later)"
        disabled={!doc}
      >
        ⚡ Quick Add
      </button>
      <button
        className="toolbar-btn"
        onClick={() => { setAddPersonContext(null); openDialog('addPerson') }}
        title="Full Add Person form (Ctrl+P)"
        disabled={!doc}
      >
        + Full Form
      </button>
      <button
        className="toolbar-btn"
        onClick={() => openDialog('addRelationship')}
        title="Add Relationship"
        disabled={!doc || Object.keys(doc.persons).length < 2}
      >
        + Relationship
      </button>

      {/* Cut tool — scissors toggle */}
      <button
        className={`toolbar-icon-btn text-base ${cutMode ? 'bg-red-100 text-red-600 ring-1 ring-red-300' : ''}`}
        onClick={toggleCutMode}
        title={cutMode ? 'Cut Mode ON — click any connection to delete it. Press again to cancel.' : 'Cut Mode — click connections to delete them'}
        disabled={!doc}
      >
        ✂️
      </button>

      {cutMode && (
        <span className="text-xs text-red-500 font-medium animate-pulse">
          Cut mode — click a connection to delete
        </span>
      )}

      {/* Separator */}
      <div className="w-px h-6 bg-gray-200 mx-1" />

      {/* Undo/Redo */}
      <button className="toolbar-icon-btn" onClick={handleUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">↩</button>
      <button className="toolbar-icon-btn" onClick={handleRedo} disabled={!canRedo} title="Redo (Ctrl+Y)">↪</button>

      {/* Back / Forward navigation */}
      <div className="w-px h-6 bg-gray-200 mx-1" />
      <button
        className="toolbar-icon-btn"
        onClick={() => { const id = navBack(); if (id) selectPerson(id) }}
        disabled={!canNavBack()}
        title="Back (previously viewed person)"
      >←</button>
      <button
        className="toolbar-icon-btn"
        onClick={() => { const id = navForward(); if (id) selectPerson(id) }}
        disabled={!canNavForward()}
        title="Forward"
      >→</button>

      {/* Spacer */}
      <div className="flex-1" />

      {printError && (
        <span className="text-xs text-red-500 max-w-[220px] truncate" title={printError}>
          {printError}
        </span>
      )}

      {/* Print current view — fits whatever's on screen to one landscape page */}
      <button
        className="toolbar-icon-btn"
        onClick={handlePrint}
        disabled={!doc || printing || viewMode === 'list'}
        title={viewMode === 'list' ? 'Switch to Tree or Timeline view to print' : 'Print current view (fits to one landscape page)'}
      >
        {printing ? <div className="w-3.5 h-3.5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" /> : '🖨️'}
      </button>

      {/* Command palette */}
      <button
        className="toolbar-icon-btn text-sm"
        onClick={() => setCommandPaletteOpen(true)}
        title="Command Palette (Ctrl+K)"
        disabled={!doc}
      >⌘K</button>

      {/* View mode toggle */}
      <div className="flex rounded-lg border border-gray-200 overflow-hidden">
        {([
          { mode: 'tree',     icon: '🌳', title: 'Tree view' },
          { mode: 'list',     icon: '☰',  title: 'List view' },
          { mode: 'timeline', icon: '📅', title: 'Timeline view' },
        ] as const).map(({ mode, icon, title }) => (
          <button
            key={mode}
            className={`px-2.5 py-1.5 text-sm transition-colors ${
              viewMode === mode ? 'bg-blue-600 text-white' : 'text-gray-500 hover:bg-gray-100'
            }`}
            onClick={() => setViewMode(mode)}
            title={title}
            disabled={!doc}
          >{icon}</button>
        ))}
      </div>

      {/* Sidebar toggle */}
      <button
        className={`toolbar-icon-btn ${sidebarOpen ? 'bg-gray-100' : ''}`}
        onClick={toggleSidebar}
        title="Toggle Sidebar"
      >☰</button>
    </header>
  )
}

function MenuButton({
  children,
  onClick,
  shortcut,
  disabled
}: {
  children: React.ReactNode
  onClick: () => void
  shortcut?: string
  disabled?: boolean
}) {
  return (
    <button
      className="w-full px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-50 disabled:text-gray-300 disabled:cursor-not-allowed flex items-center justify-between"
      onClick={onClick}
      disabled={disabled}
    >
      <span>{children}</span>
      {shortcut && <span className="text-xs text-gray-400">{shortcut}</span>}
    </button>
  )
}
