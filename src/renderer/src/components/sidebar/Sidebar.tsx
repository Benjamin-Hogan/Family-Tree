import { useState } from 'react'
import { PeopleList } from './PeopleList'
import { FilterPanel } from './FilterPanel'
import { TreeStats } from './TreeStats'
import { useUIStore } from '../../store/ui-store'

type Tab = 'people' | 'filter' | 'stats'

export function Sidebar() {
  const { sidebarOpen } = useUIStore()
  const [activeTab, setActiveTab] = useState<Tab>('people')

  if (!sidebarOpen) return null

  return (
    <aside className="w-72 flex-shrink-0 bg-slate-50 border-r border-gray-200 flex flex-col overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {(['people', 'filter', 'stats'] as Tab[]).map((tab) => (
          <button
            key={tab}
            className={`flex-1 py-2 text-xs font-medium capitalize transition-colors ${
              activeTab === tab
                ? 'text-blue-600 border-b-2 border-blue-600 bg-white'
                : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'people' ? '👥 People' : tab === 'filter' ? '🔍 Filter' : '📊 Stats'}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'people' && <PeopleList />}
        {activeTab === 'filter' && <FilterPanel />}
        {activeTab === 'stats' && <TreeStats />}
      </div>
    </aside>
  )
}
