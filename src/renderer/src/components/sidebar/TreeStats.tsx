import { useMemo } from 'react'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { getProfilePhotoAttachment } from '../../lib/attachments'

export function TreeStats() {
  const { document: doc } = useFamilyTreeStore()

  const stats = useMemo(() => {
    if (!doc) return null

    const persons = Object.values(doc.persons)
    const rels = Object.values(doc.relationships)

    const generations = persons.map((p) => p.generation ?? 0)
    const minGen = Math.min(...generations)
    const maxGen = Math.max(...generations)
    const depth = persons.length > 0 ? maxGen - minGen + 1 : 0

    const living = persons.filter((p) => p.vitalStatus === 'living').length
    const deceased = persons.filter((p) => p.vitalStatus === 'deceased').length
    const withPhotos = persons.filter((p) => getProfilePhotoAttachment(p)).length
    const marriages = rels.filter((r) => r.type === 'spouse').length
    const divorces = rels.filter((r) => r.type === 'spouse' && r.divorced).length

    const surnames = new Set(persons.map((p) => p.lastName).filter(Boolean))

    const oldest = persons
      .filter((p) => p.birthDate?.year)
      .sort((a, b) => (a.birthDate?.year ?? 0) - (b.birthDate?.year ?? 0))[0]

    return {
      total: persons.length,
      living,
      deceased,
      unknown: persons.length - living - deceased,
      withPhotos,
      marriages,
      divorces,
      depth,
      surnames: surnames.size,
      oldestBirth: oldest?.birthDate?.year
    }
  }, [doc])

  if (!doc || !stats) {
    return <div className="p-4 text-sm text-gray-400 text-center mt-8">No tree open</div>
  }

  return (
    <div className="p-4 space-y-3">
      <h3 className="text-sm font-semibold text-gray-700">Tree Statistics</h3>

      <StatCard label="Total People" value={stats.total} icon="👥" />
      <StatCard label="Generations Span" value={`${stats.depth} generations`} icon="📏" />
      <StatCard label="Unique Surnames" value={stats.surnames} icon="📝" />
      <StatCard label="Marriages" value={stats.marriages} icon="💍" />
      {stats.divorces > 0 && <StatCard label="Divorces" value={stats.divorces} icon="⚖️" />}
      <StatCard label="With Photos" value={`${stats.withPhotos} / ${stats.total}`} icon="📷" />

      <div className="border-t border-gray-200 pt-3">
        <div className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">Vital Status</div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
              Living
            </span>
            <span className="text-xs font-semibold text-gray-700">{stats.living}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-gray-400 inline-block" />
              Deceased
            </span>
            <span className="text-xs font-semibold text-gray-700">{stats.deceased}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-300 inline-block" />
              Unknown
            </span>
            <span className="text-xs font-semibold text-gray-700">{stats.unknown}</span>
          </div>
        </div>
      </div>

      {stats.oldestBirth && (
        <div className="border-t border-gray-200 pt-3 text-xs text-gray-500">
          Earliest known birth: <strong>{stats.oldestBirth}</strong>
        </div>
      )}

      <div className="border-t border-gray-200 pt-3 text-xs text-gray-400">
        Tree created: {new Date(doc.meta.createdAt).toLocaleDateString()}
      </div>
    </div>
  )
}

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: string }) {
  return (
    <div className="flex items-center justify-between py-2 px-3 bg-white rounded-lg border border-gray-100">
      <span className="flex items-center gap-2 text-sm text-gray-600">
        <span className="text-base">{icon}</span>
        {label}
      </span>
      <span className="text-sm font-bold text-gray-800">{value}</span>
    </div>
  )
}
