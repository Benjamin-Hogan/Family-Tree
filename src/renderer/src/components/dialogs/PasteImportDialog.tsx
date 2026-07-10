import { useState, useEffect, useCallback } from 'react'
import { useUIStore } from '../../store/ui-store'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import {
  getOllamaModels,
  parseLineageText,
  parsedPersonFullName,
  type OllamaModel,
  type ParsedLineage,
  type ParsedPerson
} from '../../lib/ollama-parser'
import { generatePersonId } from '../../lib/id-gen'

type Step = 'paste' | 'parsing' | 'preview' | 'done'

export function PasteImportDialog() {
  const { activeDialog, closeDialog } = useUIStore()
  const { document: doc, addPerson, addRelationship } = useFamilyTreeStore()

  const [step, setStep] = useState<Step>('paste')
  const [text, setText] = useState('')
  const [models, setModels] = useState<OllamaModel[]>([])
  const [selectedModel, setSelectedModel] = useState('')
  const [ollamaStatus, setOllamaStatus] = useState<'checking' | 'online' | 'offline'>('checking')
  const [progressMsg, setProgressMsg] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [parsed, setParsed] = useState<ParsedLineage | null>(null)
  const [excluded, setExcluded] = useState<Set<string>>(new Set()) // excluded person names

  // Check Ollama on open
  useEffect(() => {
    if (activeDialog !== 'pasteImport') return
    setStep('paste')
    setText('')
    setParsed(null)
    setError(null)
    setExcluded(new Set())
    setOllamaStatus('checking')

    getOllamaModels()
      .then((m) => {
        setModels(m)
        setSelectedModel(m[0]?.name ?? '')
        setOllamaStatus('online')
      })
      .catch(() => setOllamaStatus('offline'))
  }, [activeDialog])

  const handleParse = useCallback(async () => {
    if (!text.trim() || !selectedModel) return
    setStep('parsing')
    setError(null)
    try {
      const result = await parseLineageText(text, selectedModel, setProgressMsg)
      setParsed(result)
      setStep('preview')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStep('paste')
    }
  }, [text, selectedModel])

  const handleImport = useCallback(() => {
    if (!parsed || !doc) return

    // Assign temp IDs to persons
    const personMap = new Map<string, string>() // full name → new PersonId
    const toImport = parsed.persons.filter(
      (p) => !excluded.has(parsedPersonFullName(p))
    )

    for (const p of toImport) {
      const id = generatePersonId()
      const fullName = parsedPersonFullName(p)
      personMap.set(fullName, id)

      addPerson({
        firstName: p.firstName,
        middleName: p.middleName,
        lastName: p.lastName,
        maidenName: p.maidenName,
        gender: p.gender,
        vitalStatus: 'unknown',
        birthDate:
          p.birthYear || p.birthMonth || p.birthDay
            ? { year: p.birthYear, month: p.birthMonth, day: p.birthDay }
            : undefined,
        deathDate:
          p.deathYear || p.deathMonth || p.deathDay
            ? { year: p.deathYear, month: p.deathMonth, day: p.deathDay }
            : undefined,
        notes: p.notes
      })
    }

    // Import relationships (only if both persons were imported)
    for (const rel of parsed.relationships) {
      const p1Id = personMap.get(rel.person1Name)
      const p2Id = personMap.get(rel.person2Name)
      if (!p1Id || !p2Id) continue

      addRelationship({
        type: rel.type,
        person1Id: p1Id,
        person2Id: p2Id,
        parentChildType: rel.type === 'parentChild' ? 'biological' : undefined,
        marriageDate: rel.marriageYear ? { year: rel.marriageYear } : undefined
      })
    }

    setStep('done')
    setTimeout(closeDialog, 1500)
  }, [parsed, excluded, doc, addPerson, addRelationship, closeDialog])

  const toggleExclude = (fullName: string) => {
    setExcluded((prev) => {
      const next = new Set(prev)
      if (next.has(fullName)) next.delete(fullName)
      else next.add(fullName)
      return next
    })
  }

  if (activeDialog !== 'pasteImport') return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Import from Text Block</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Paste a lineage document and AI will extract the family structure
            </p>
          </div>
          <button onClick={closeDialog} className="text-gray-400 hover:text-gray-600 text-xl leading-none ml-4">×</button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">

          {/* ── Step: paste ─────────────────────────────────── */}
          {(step === 'paste' || step === 'parsing') && (
            <div className="space-y-4">
              {/* Ollama status */}
              <OllamaStatusBanner status={ollamaStatus} />

              {/* Model picker */}
              {ollamaStatus === 'online' && models.length > 0 && (
                <div>
                  <label className="filter-label">Ollama Model</label>
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="input text-sm w-full"
                    disabled={step === 'parsing'}
                  >
                    {models.map((m) => (
                      <option key={m.name} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Text input */}
              <div>
                <label className="filter-label">Paste your lineage text</label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={12}
                  placeholder={`Example:\n\n1. First Family Block\n   a. Ray Marie Hogan (Fairman) (03/13/1973) - Raymond Everret Hogan (09/16/1972)\n      i. Children:\n         1. Emma Marie Hogan (12/12/1996)\n         2. Benjamin Edward Hogan (11/05/2001)`}
                  className="input text-sm w-full font-mono resize-none"
                  disabled={step === 'parsing'}
                />
              </div>

              {/* Error */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 whitespace-pre-wrap">
                  {error}
                </div>
              )}

              {/* Parsing progress */}
              {step === 'parsing' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 text-sm text-blue-600 bg-blue-50 rounded-lg px-4 py-3">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                    <span>{progressMsg || 'Analysing with AI…'}</span>
                  </div>
                  <p className="text-xs text-gray-400 text-center">
                    Large family trees can take 30–90 seconds — the model reads every name carefully
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Step: preview ───────────────────────────────── */}
          {step === 'preview' && parsed && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="flex gap-3">
                <SummaryChip label="People found" value={parsed.persons.length} color="blue" />
                <SummaryChip label="Relationships" value={parsed.relationships.length} color="purple" />
                {excluded.size > 0 && (
                  <SummaryChip label="Excluded" value={excluded.size} color="gray" />
                )}
              </div>

              {/* Warnings */}
              {parsed.warnings && parsed.warnings.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 space-y-1">
                  {parsed.warnings.map((w, i) => <div key={i}>⚠️ {w}</div>)}
                </div>
              )}

              {/* People list */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">
                  People to import <span className="text-xs font-normal text-gray-400">(click to exclude)</span>
                </h3>
                <div className="space-y-1 max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                  {parsed.persons.map((p, i) => {
                    const fullName = parsedPersonFullName(p)
                    const isExcluded = excluded.has(fullName)
                    const dates = buildDateRange(p)
                    return (
                      <button
                        key={i}
                        className={`w-full text-left px-3 py-2.5 flex items-start gap-3 border-b border-gray-100 last:border-0 transition-colors ${
                          isExcluded ? 'bg-gray-50 opacity-50' : 'hover:bg-blue-50'
                        }`}
                        onClick={() => toggleExclude(fullName)}
                      >
                        {/* Gender dot */}
                        <span
                          className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                          style={{
                            backgroundColor:
                              p.gender === 'male' ? '#3b82f6' : p.gender === 'female' ? '#ec4899' : '#94a3b8'
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm font-medium ${isExcluded ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                              {fullName}
                            </span>
                            {p.maidenName && (
                              <span className="text-xs text-gray-400 italic">née {p.maidenName}</span>
                            )}
                          </div>
                          {dates && <div className="text-xs text-gray-400">{dates}</div>}
                        </div>
                        <span className="text-xs text-gray-300 flex-shrink-0 mt-0.5">
                          {isExcluded ? 'excluded' : '✓'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Relationships list */}
              {parsed.relationships.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Relationships</h3>
                  <div className="space-y-1 max-h-48 overflow-y-auto border border-gray-200 rounded-lg">
                    {parsed.relationships.map((rel, i) => {
                      const p1Excluded = excluded.has(rel.person1Name)
                      const p2Excluded = excluded.has(rel.person2Name)
                      const isGray = p1Excluded || p2Excluded
                      return (
                        <div
                          key={i}
                          className={`px-3 py-2 text-xs border-b border-gray-100 last:border-0 flex items-center gap-2 ${
                            isGray ? 'opacity-40' : ''
                          }`}
                        >
                          <span
                            className="px-1.5 py-0.5 rounded text-white text-[10px] font-medium flex-shrink-0"
                            style={{ backgroundColor: rel.type === 'spouse' ? '#ec4899' : '#8b5cf6' }}
                          >
                            {rel.type === 'spouse' ? '💍 Spouse' : '👨‍👧 Parent→Child'}
                          </span>
                          <span className="text-gray-700 truncate">
                            <strong>{rel.person1Name}</strong>
                            {rel.type === 'spouse' ? ' ↔ ' : ' → '}
                            <strong>{rel.person2Name}</strong>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Back button */}
              <button
                className="text-sm text-gray-400 hover:text-gray-600 underline"
                onClick={() => { setStep('paste'); setParsed(null) }}
              >
                ← Parse different text
              </button>
            </div>
          )}

          {/* ── Step: done ──────────────────────────────────── */}
          {step === 'done' && (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <div className="text-5xl">✅</div>
              <p className="text-gray-700 font-medium">Import complete!</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button onClick={closeDialog} className="btn-secondary">
            {step === 'done' ? 'Close' : 'Cancel'}
          </button>

          {step === 'paste' && (
            <button
              className="btn-primary flex items-center gap-2"
              onClick={handleParse}
              disabled={!text.trim() || ollamaStatus !== 'online' || !selectedModel}
            >
              ✨ Parse with AI
            </button>
          )}

          {step === 'preview' && parsed && (
            <button
              className="btn-primary"
              onClick={handleImport}
              disabled={parsed.persons.length === excluded.size}
            >
              Import {parsed.persons.length - excluded.size} People
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Helper sub-components ────────────────────────────────────────────────────

function OllamaStatusBanner({ status }: { status: 'checking' | 'online' | 'offline' }) {
  if (status === 'online') return null
  return (
    <div
      className={`rounded-lg px-4 py-3 text-sm flex items-center gap-2 ${
        status === 'offline'
          ? 'bg-red-50 border border-red-200 text-red-700'
          : 'bg-gray-50 border border-gray-200 text-gray-500'
      }`}
    >
      {status === 'checking' ? (
        <>
          <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
          Checking for Ollama…
        </>
      ) : (
        <>
          <span>⚠️</span>
          <div>
            <strong>Ollama is not running.</strong> Start it with:
            <code className="ml-1 bg-red-100 px-1 rounded text-xs">ollama serve</code>
            <br />
            <span className="text-xs">Then install a model: <code className="bg-red-100 px-1 rounded">ollama pull llama3.2</code></span>
          </div>
        </>
      )}
    </div>
  )
}

function SummaryChip({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    gray: 'bg-gray-50 text-gray-600 border-gray-200'
  }
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm ${colors[color]}`}>
      <span className="font-bold text-lg leading-none">{value}</span>
      <span className="text-xs">{label}</span>
    </div>
  )
}

function buildDateRange(p: ParsedPerson): string {
  const b = p.birthYear
    ? [p.birthDay, p.birthMonth, p.birthYear].filter(Boolean).reverse().join('/')
    : null
  const d = p.deathYear
    ? [p.deathDay, p.deathMonth, p.deathYear].filter(Boolean).reverse().join('/')
    : null
  if (b && d) return `${b} – ${d}`
  if (b) return `b. ${b}`
  if (d) return `d. ${d}`
  return ''
}
