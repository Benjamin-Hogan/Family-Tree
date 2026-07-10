import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
  Controls,
  useReactFlow,
  ReactFlowProvider,
  useNodesState,
  useEdgesState,
  type NodeMouseHandler,
  type Connection,
  type NodeChange,
  ConnectionMode
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useFamilyTreeStore } from '../../store/family-tree-store'
import { useUIStore } from '../../store/ui-store'
import { useFilteredTree, type PersonNodeData } from '../../hooks/useFilteredTree'
import { useElkLayout } from '../../hooks/useElkLayout'
import { PersonNode } from './PersonNode'
import { ParentChildEdge, SpouseEdge } from './RelationshipEdge'
import { ExportDialog } from '../dialogs/ExportDialog'
import { NodeContextMenu } from './NodeContextMenu'
import type { Node } from '@xyflow/react'

const NODE_TYPES = { personNode: PersonNode }
const EDGE_TYPES = { parentChildEdge: ParentChildEdge, spouseEdge: SpouseEdge }

// ─── Connection type chooser ──────────────────────────────────────────────────
interface PendingConnection {
  source: string
  target: string
  // Screen coords for positioning the chooser near the drop point
  x: number
  y: number
}

function ConnectionChooser({
  pending,
  onConfirm,
  onCancel
}: {
  pending: PendingConnection
  onConfirm: (type: 'parentChild' | 'spouse', reversed: boolean) => void
  onCancel: () => void
}) {
  return (
    <>
      {/* Backdrop */}
      <div className="absolute inset-0 z-40" onClick={onCancel} />
      {/* Card positioned near the drop point */}
      <div
        className="absolute z-50 bg-white rounded-xl shadow-2xl border border-gray-200 p-3 w-64"
        style={{
          left: Math.min(pending.x, window.innerWidth - 280),
          top: Math.min(pending.y - 20, window.innerHeight - 220)
        }}
      >
        <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
          What is this connection?
        </p>
        <div className="space-y-1.5">
          <RelOption
            icon="👨‍👧"
            label="Parent → Child"
            sub="Dragged node is the parent"
            onClick={() => onConfirm('parentChild', false)}
          />
          <RelOption
            icon="👦‍👨"
            label="Child → Parent"
            sub="Dragged node is the child"
            onClick={() => onConfirm('parentChild', true)}
          />
          <RelOption
            icon="💍"
            label="Spouse / Partner"
            sub="Married or partnered"
            onClick={() => onConfirm('spouse', false)}
          />
        </div>
        <button
          className="mt-2 text-xs text-gray-400 hover:text-gray-600 w-full text-center"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </>
  )
}

function RelOption({
  icon,
  label,
  sub,
  onClick
}: {
  icon: string
  label: string
  sub: string
  onClick: () => void
}) {
  return (
    <button
      className="w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-blue-50 transition-colors group"
      onClick={onClick}
    >
      <span className="text-xl leading-none mt-0.5">{icon}</span>
      <div>
        <div className="text-sm font-medium text-gray-800 group-hover:text-blue-700">{label}</div>
        <div className="text-xs text-gray-400">{sub}</div>
      </div>
    </button>
  )
}

// ─── Inner canvas (must be inside ReactFlowProvider) ─────────────────────────
function FamilyTreeCanvasInner() {
  const {
    document: doc,
    filters,
    selectedPersonId,
    selectedRelationshipId,
    selectPerson,
    selectRelationship,
    addRelationship,
    deleteRelationship
  } = useFamilyTreeStore()

  const { minimapVisible, setDetailPanelOpen, cutMode, pushNav } = useUIStore()
  const reactFlow = useReactFlow()

  // Mutable node/edge state — allows dragging
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<PersonNodeData>>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])

  // Remember manually-dragged positions so ELK re-layout doesn't reset them
  const manualPositions = useRef(new Map<string, { x: number; y: number }>())

  // Clear manual drag overrides when the document or root person changes
  const prevDocKey = useRef<string | undefined>(undefined)
  useEffect(() => {
    const docKey = doc
      ? `${doc.meta.createdAt}|${doc.meta.rootPersonId ?? ''}`
      : undefined
    if (docKey !== prevDocKey.current) {
      prevDocKey.current = docKey
      manualPositions.current.clear()
    }
  }, [doc?.meta.createdAt, doc?.meta.rootPersonId])

  // Connection waiting to be typed
  const [pendingConn, setPendingConn] = useState<PendingConnection | null>(null)
  // Context menu
  const [contextMenu, setContextMenu] = useState<{ personId: string; x: number; y: number } | null>(null)

  // Derive filtered nodes/edges from the store
  const { nodes: rawNodes, edges: rawEdges } = useFilteredTree(
    doc,
    filters,
    selectedPersonId,
    selectedRelationshipId
  )

  const { layoutedNodes, layoutedEdges, isLayouting } = useElkLayout(rawNodes, rawEdges, {
    nodeSpacingX: doc?.settings.nodeSpacingX,
    nodeSpacingY: doc?.settings.nodeSpacingY,
    rootPersonId: doc?.meta.rootPersonId
  })

  // Sync ELK layout → mutable state, preserving manual drags
  useEffect(() => {
    setNodes(
      layoutedNodes.map((n) => {
        const manual = manualPositions.current.get(n.id)
        return manual ? { ...n, position: manual } : n
      })
    )
  }, [layoutedNodes, setNodes])

  useEffect(() => {
    setEdges(layoutedEdges)
  }, [layoutedEdges, setEdges])

  // Re-fit the viewport whenever the set of VISIBLE people changes (i.e. the
  // user applied/cleared a filter). Without this, filtering down to one side of
  // the family can leave the visible nodes off-screen. Keyed on the visible id
  // signature so ordinary edits (renaming, dragging) don't yank the camera.
  const visibleKey = layoutedNodes
    .filter((n) => !n.hidden)
    .map((n) => n.id)
    .sort()
    .join(',')
  useEffect(() => {
    if (!visibleKey) return
    const t = setTimeout(() => {
      reactFlow.fitView({ padding: 0.15, duration: 400 })
    }, 60)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleKey])

  // Capture manual drag end → remember position
  const handleNodesChange = useCallback(
    (changes: NodeChange<Node<PersonNodeData>>[]) => {
      onNodesChange(changes)
      for (const c of changes) {
        if (c.type === 'position' && c.dragging === false && c.position) {
          manualPositions.current.set(c.id, c.position)
        }
      }
    },
    [onNodesChange]
  )

  // User dragged a connection line between two nodes
  const handleConnect = useCallback(
    (connection: Connection, event?: MouseEvent) => {
      if (!connection.source || !connection.target) return
      const x = event?.clientX ?? window.innerWidth / 2
      const y = event?.clientY ?? window.innerHeight / 2
      setPendingConn({ source: connection.source, target: connection.target, x, y })
    },
    []
  )

  // Confirm the relationship type from the chooser
  const confirmConnection = useCallback(
    (type: 'parentChild' | 'spouse', reversed: boolean) => {
      if (!pendingConn) return
      const { source, target } = pendingConn
      const p1 = reversed ? target : source
      const p2 = reversed ? source : target
      addRelationship({
        type,
        person1Id: p1,
        person2Id: p2,
        parentChildType: type === 'parentChild' ? 'biological' : undefined
      })
      setPendingConn(null)
    },
    [pendingConn, addRelationship]
  )

  const onNodeClick: NodeMouseHandler = useCallback(
    (_, node) => {
      selectPerson(node.id)
      pushNav(node.id)
      setContextMenu(null)
    },
    [selectPerson, pushNav]
  )

  const onNodeContextMenu: NodeMouseHandler = useCallback(
    (e, node) => {
      e.preventDefault()
      setContextMenu({ personId: node.id, x: e.clientX, y: e.clientY })
    },
    []
  )

  const onEdgeClick = useCallback(
    (_: React.MouseEvent, edge: { id: string }) => {
      if (cutMode) {
        // Cut mode: immediately delete without selecting
        deleteRelationship(edge.id)
      } else {
        selectRelationship(edge.id)
      }
    },
    [selectRelationship, deleteRelationship, cutMode]
  )

  // Delete key removes the currently selected relationship
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedRelationshipId) {
        // Don't fire when typing in an input
        const tag = (e.target as HTMLElement)?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
        deleteRelationship(selectedRelationshipId)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedRelationshipId, deleteRelationship])

  const onPaneClick = useCallback(() => {
    selectPerson(null)
    selectRelationship(null)
    setPendingConn(null)
  }, [selectPerson, selectRelationship])

  const onNodeDoubleClick: NodeMouseHandler = useCallback(
    (_, node) => {
      selectPerson(node.id)
      setDetailPanelOpen(true)
    },
    [selectPerson, setDetailPanelOpen]
  )

  if (!doc) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="text-6xl mb-4">🌳</div>
          <h2 className="text-2xl font-bold text-gray-700 mb-2">No Family Tree Open</h2>
          <p className="text-gray-500 mb-6">Create a new tree or open an existing one to get started.</p>
          <div className="flex gap-3 justify-center">
            <button
              className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
              onClick={() => useUIStore.getState().openDialog('newDocument')}
            >
              New Tree
            </button>
            <button
              className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              onClick={() => {
                window.api.openFile().then((result) => {
                  if (result) useFamilyTreeStore.getState().loadDocument(result.document, result.filePath)
                })
              }}
            >
              Open Tree
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 relative overflow-hidden">
      {/* ELK layout spinner */}
      {isLayouting && (
        <div className="absolute inset-0 flex items-center justify-center z-10 bg-white/40 backdrop-blur-sm pointer-events-none">
          <div className="flex items-center gap-2 bg-white rounded-lg px-4 py-2 shadow-lg text-sm text-gray-600">
            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            Calculating layout…
          </div>
        </div>
      )}

      {/* Node context menu */}
      {contextMenu && (
        <NodeContextMenu
          personId={contextMenu.personId}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Connection type chooser */}
      {pendingConn && (
        <ConnectionChooser
          pending={pendingConn}
          onConfirm={confirmConnection}
          onCancel={() => setPendingConn(null)}
        />
      )}

      {/* Hint bar */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
        <div className="bg-black/40 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-sm">
          Drag nodes to reposition • Drag from a handle dot to connect people
        </div>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={(conn) => handleConnect(conn)}
        onConnectEnd={(_event, connectionState) => {
          // Only fire if we have a valid target (otherwise it's a click, not a connect)
          if (connectionState?.isValid) return
        }}
        onNodeClick={onNodeClick}
        onNodeContextMenu={onNodeContextMenu}
        onEdgeClick={onEdgeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onPaneClick={onPaneClick}
        connectionMode={ConnectionMode.Loose}
        fitView
        fitViewOptions={{ padding: 0.1 }}
        minZoom={0.05}
        maxZoom={3}
        nodesDraggable={true}
        snapToGrid={false}
        attributionPosition="bottom-right"
        className={`bg-slate-50 ${cutMode ? '[&_.react-flow__edge]:cursor-cell' : ''}`}
        style={{ cursor: cutMode ? 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\'><text y=\'18\' font-size=\'18\'>✂️</text></svg>") 4 20, crosshair' : undefined }}
        deleteKeyCode={null} // We handle Delete ourselves above
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#cbd5e1" />
        <Controls showInteractive={true} />
        {minimapVisible && (
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as { generationColor?: string }
              return data?.generationColor ?? '#94a3b8'
            }}
            maskColor="rgba(0,0,0,0.05)"
            zoomable
            pannable
          />
        )}
      </ReactFlow>
    </div>
  )
}

// ─── Public wrapper ───────────────────────────────────────────────────────────
export function FamilyTreeCanvas() {
  return (
    <ReactFlowProvider>
      <FamilyTreeCanvasInner />
      <ExportDialog />
    </ReactFlowProvider>
  )
}
