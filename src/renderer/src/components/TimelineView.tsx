import { useState, useMemo, useRef } from 'react'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { useUIStore } from '../store/ui-store'
import { estimateDeathYear } from '../lib/date-utils'
import type { Person } from '@shared/types/person'

// ─── Layout constants ─────────────────────────────────────────────────────────
const SUB_ROW_HEIGHT = 40   // px per lane (bar + label)
const BAR_HEIGHT      = 12  // px
const BAR_TOP_OFFSET  = 6   // px from top of sub-row to bar
const RULER_HEIGHT    = 36
const LABEL_WIDTH     = 150 // left sidebar width
const CURRENT_YEAR    = new Date().getFullYear()

const GENDER_COLOR: Record<string, string> = {
  male:     '#3b82f6',
  female:   '#ec4899',
  nonbinary:'#a855f7',
  unknown:  '#94a3b8'
}

const fullName = (p: Person) =>
  [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ')

/**
 * Actual death year if recorded. Otherwise, for a person marked deceased
 * with no death date, an estimated year based on average lifespan for
 * their birth era and sex — rather than dragging their bar out to today.
 */
function endYearOf(p: Person): { year: number; estimated: boolean } {
  if (p.deathDate?.year) return { year: p.deathDate.year, estimated: false }
  if (p.vitalStatus === 'deceased' && p.birthDate?.year) {
    return { year: estimateDeathYear(p.birthDate.year, p.gender), estimated: true }
  }
  return { year: CURRENT_YEAR, estimated: false }
}

// ─── Lane assignment ──────────────────────────────────────────────────────────
/**
 * Greedy interval-scheduling: sort people by birth year, then assign each to
 * the first lane where neither the bar nor the text label overlaps the
 * previous occupant.  Returns lane index per person and total lane count.
 */
function assignLanes(
  people: Person[],
  pxPerYear: number
): { assignments: Map<string, number>; laneCount: number } {
  const CHAR_PX   = 7    // rough px-per-character for 10px font
  const GAP_PX    = 12   // px gap between end of one item and start of next

  const sorted = [...people].sort(
    (a, b) => (a.birthDate!.year! ?? 0) - (b.birthDate!.year! ?? 0)
  )

  // Track the pixel x-coordinate where each lane's last item ends
  const laneEndPx: number[] = []
  const assignments = new Map<string, number>()

  for (const p of sorted) {
    const birth = p.birthDate!.year!
    const { year: death } = endYearOf(p)

    const startPx  = birth * pxPerYear
    const barEndPx = death * pxPerYear
    const label    = fullName(p) + ' ' + birth + (death !== CURRENT_YEAR ? `–${death}` : '–')
    const labelPx  = label.length * CHAR_PX
    const itemEndPx = Math.max(barEndPx, startPx + labelPx) + GAP_PX

    // First lane whose last item ends at or before this person's start
    let lane = laneEndPx.findIndex(endPx => endPx <= startPx)
    if (lane === -1) {
      lane = laneEndPx.length
      laneEndPx.push(itemEndPx)
    } else {
      laneEndPx[lane] = itemEndPx
    }
    assignments.set(p.id, lane)
  }

  return { assignments, laneCount: Math.max(1, laneEndPx.length) }
}

// ─── Component ────────────────────────────────────────────────────────────────
export function TimelineView() {
  const { document: doc, selectedPersonId, selectPerson } = useFamilyTreeStore()
  const { setDetailPanelOpen, pushNav } = useUIStore()
  const [pxPerYear, setPxPerYear] = useState(10)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // ── Derived data ────────────────────────────────────────────────────────────
  const { generations, noDates, minYear, maxYear } = useMemo(() => {
    if (!doc) return { generations: [], noDates: [], minYear: 1900, maxYear: CURRENT_YEAR }

    const all    = Object.values(doc.persons)
    const withYr = all.filter(p => p.birthDate?.year)
    const noDates = all.filter(p => !p.birthDate?.year)

    if (withYr.length === 0)
      return { generations: [], noDates, minYear: 1900, maxYear: CURRENT_YEAR }

    const minYear = Math.min(...withYr.map(p => p.birthDate!.year!)) - 5
    const maxYear = Math.max(CURRENT_YEAR, ...withYr.map(p => endYearOf(p).year)) + 5

    const genMap = new Map<number, Person[]>()
    for (const p of withYr) {
      const g = p.generation ?? 0
      if (!genMap.has(g)) genMap.set(g, [])
      genMap.get(g)!.push(p)
    }

    const generations = [...genMap.entries()]
      .sort(([a], [b]) => a - b)
      .map(([gen, people]) => ({ gen, people }))

    return { generations, noDates, minYear, maxYear }
  }, [doc])

  // Decade marks for ruler
  const decadeMarks = useMemo(() => {
    const start = Math.ceil(minYear / 10) * 10
    const marks: number[] = []
    for (let y = start; y <= maxYear; y += 10) marks.push(y)
    return marks
  }, [minYear, maxYear])

  const xOf   = (year: number) => (year - minYear) * pxPerYear
  const totalW = (maxYear - minYear) * pxPerYear + 40

  if (!doc) return null

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
      {/* ── Controls bar ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4 px-4 py-2.5 bg-white border-b border-gray-100 flex-shrink-0 text-sm">
        <span className="font-medium text-gray-600">Timeline</span>
        <div className="flex items-center gap-2 ml-4">
          <span className="text-xs text-gray-400">Zoom</span>
          <input type="range" min={3} max={40} value={pxPerYear}
            onChange={e => setPxPerYear(Number(e.target.value))}
            className="w-28 accent-blue-600" />
          <span className="text-xs text-gray-400 w-12 tabular-nums">{pxPerYear}px/yr</span>
        </div>
        <div className="flex items-center gap-3 ml-4 text-xs text-gray-400">
          <Dot color="#3b82f6" /><span>Male</span>
          <Dot color="#ec4899" /><span>Female</span>
          <Dot color="#94a3b8" /><span>Unknown</span>
          <span className="ml-3 hidden md:inline">Click = select · Double-click = details · Fade = living · Hatched = estimated death</span>
        </div>
      </div>

      {/* ── Main area ─────────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden" data-print-target="timeline">

        {/* Left: fixed generation labels ─────────────────────────────────── */}
        <div className="flex-shrink-0 bg-white border-r border-gray-200 z-10 flex flex-col"
          style={{ width: LABEL_WIDTH }}>
          {/* Ruler spacer */}
          <div style={{ height: RULER_HEIGHT }}
            className="border-b border-gray-200 flex items-end px-3 pb-1 flex-shrink-0">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
              Generation
            </span>
          </div>

          {generations.map(({ gen, people }) => {
            const { laneCount } = assignLanes(people, pxPerYear)
            const rowH = laneCount * SUB_ROW_HEIGHT
            return (
              <div key={gen} className="flex items-center px-3 border-b border-gray-100 flex-shrink-0"
                style={{ height: rowH }}>
                <div>
                  <div className="text-xs font-semibold text-gray-600">
                    {gen === 0 ? 'Root' : gen > 0 ? `+${gen}` : `${gen}`}
                  </div>
                  <div className="text-[10px] text-gray-400">{people.length} people</div>
                </div>
              </div>
            )
          })}

          {noDates.length > 0 && (
            <div className="flex items-center px-3 border-b border-gray-100 flex-shrink-0" style={{ minHeight: SUB_ROW_HEIGHT }}>
              <span className="text-xs text-gray-400 italic">No year</span>
            </div>
          )}
        </div>

        {/* Right: scrollable canvas ─────────────────────────────────────── */}
        <div ref={scrollRef} className="flex-1 overflow-auto">
          <div style={{ width: totalW, minHeight: '100%', position: 'relative' }}>

            {/* Year ruler ─────────────────────────────────────────────── */}
            <div className="sticky top-0 bg-slate-50 border-b border-gray-200 z-10 flex-shrink-0"
              style={{ height: RULER_HEIGHT, width: totalW }}>
              {decadeMarks.map(y => (
                <div key={y} className="absolute top-0 flex flex-col items-start"
                  style={{ left: xOf(y), height: RULER_HEIGHT }}>
                  <div className="w-px h-full bg-gray-200" />
                  <span className="absolute bottom-1 left-1 text-[10px] text-gray-400 select-none">
                    {y}
                  </span>
                </div>
              ))}
              {/* Today marker */}
              <div className="absolute top-0 w-0.5 bg-blue-400/60 pointer-events-none"
                style={{ left: xOf(CURRENT_YEAR), height: RULER_HEIGHT }}>
                <span className="absolute -top-0.5 left-1 text-[9px] text-blue-400 select-none">now</span>
              </div>
            </div>

            {/* Generation rows ─────────────────────────────────────── */}
            {generations.map(({ gen, people }) => {
              const { assignments, laneCount } = assignLanes(people, pxPerYear)
              const rowH = laneCount * SUB_ROW_HEIGHT

              return (
                <div key={gen} className="relative border-b border-gray-100 flex-shrink-0"
                  style={{ height: rowH, width: totalW }}>

                  {/* Decade grid lines */}
                  {decadeMarks.map(y => (
                    <div key={y} className="absolute top-0 bottom-0 w-px bg-gray-100/80"
                      style={{ left: xOf(y) }} />
                  ))}
                  {/* Today line */}
                  <div className="absolute top-0 bottom-0 w-0.5 bg-blue-200/50 pointer-events-none"
                    style={{ left: xOf(CURRENT_YEAR) }} />

                  {/* Person bars ─────────────────────────────────── */}
                  {people.map(p => {
                    const lane      = assignments.get(p.id) ?? 0
                    const birth     = p.birthDate!.year!
                    const death     = p.deathDate?.year
                    const living    = p.vitalStatus === 'living' || (!death && p.vitalStatus !== 'deceased')
                    const { year: endYear, estimated } = endYearOf(p)
                    const barW      = Math.max((endYear - birth) * pxPerYear, 8)
                    const color     = GENDER_COLOR[p.gender] ?? '#94a3b8'
                    const isSelected = p.id === selectedPersonId
                    const isHovered  = p.id === hoveredId
                    const name       = fullName(p)
                    const yearStr    = `${birth}${death ? `–${death}` : estimated ? `–~${endYear}` : living ? '–' : ''}`
                    const top        = lane * SUB_ROW_HEIGHT + BAR_TOP_OFFSET

                    return (
                      <div key={p.id}>
                        {/* Bar */}
                        <div
                          className="absolute rounded-full cursor-pointer transition-all duration-100"
                          style={{
                            left:   xOf(birth),
                            top,
                            width:  barW,
                            height: isHovered || isSelected ? BAR_HEIGHT + 2 : BAR_HEIGHT,
                            backgroundColor: color,
                            opacity: living ? 0.6 : estimated ? 0.85 : 1,
                            backgroundImage: living
                              ? `linear-gradient(90deg, ${color} 70%, transparent 100%)`
                              : estimated
                                ? `repeating-linear-gradient(45deg, transparent, transparent 3px, #ffffff55 3px, #ffffff55 6px)`
                                : undefined,
                            boxShadow: isSelected
                              ? `0 0 0 2px white, 0 0 0 4px ${color}`
                              : isHovered ? `0 2px 8px ${color}55` : undefined,
                            zIndex: isSelected || isHovered ? 2 : 1
                          }}
                          title={estimated
                            ? `${name}: death date unknown — bar shows an estimated age (~${endYear - birth} yrs, typical for someone born ${birth})`
                            : undefined}
                          onMouseEnter={() => setHoveredId(p.id)}
                          onMouseLeave={() => setHoveredId(null)}
                          onClick={() => { selectPerson(p.id); pushNav(p.id) }}
                          onDoubleClick={() => { selectPerson(p.id); pushNav(p.id); setDetailPanelOpen(true) }}
                        />

                        {/* Label — always shown, sits below the bar in the same lane */}
                        <div
                          className="absolute pointer-events-none select-none flex items-center gap-1"
                          style={{
                            left:  xOf(birth),
                            top:   top + BAR_HEIGHT + 3,
                            zIndex: isSelected || isHovered ? 2 : 1,
                            maxWidth: Math.max(barW, 200)
                          }}
                        >
                          <span
                            className="text-[10px] font-medium truncate"
                            style={{ color, maxWidth: Math.max(barW, 180) }}
                          >
                            {name}
                          </span>
                          <span className="text-[10px] text-gray-400 whitespace-nowrap flex-shrink-0">
                            {yearStr}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}

            {/* No-date tags */}
            {noDates.length > 0 && (
              <div className="border-b border-gray-100 px-3 py-2 flex flex-wrap gap-2">
                {noDates.map(p => (
                  <button key={p.id}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                      p.id === selectedPersonId
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
                    }`}
                    onClick={() => { selectPerson(p.id); pushNav(p.id) }}>
                    {fullName(p)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Dot({ color }: { color: string }) {
  return <span className="w-3 h-3 rounded-full inline-block flex-shrink-0" style={{ backgroundColor: color }} />
}
