/**
 * useTreeExport — all export formats.
 *
 * Image exports (PNG / JPEG / SVG / PDF) previously used `transform: 'none'`
 * on the React Flow viewport, which stripped all positioning and only captured
 * the top-left corner.  They now use getRectOfNodes + getViewportForBounds to
 * compute a transform that fits every node into the output canvas at the full
 * content size.
 */

import { useCallback } from 'react'
import { toPng, toJpeg } from 'html-to-image'
import { useReactFlow, getNodesBounds, getViewportForBounds } from '@xyflow/react'
import { useWindowApi } from './useWindowApi'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { buildGedcom } from '../lib/gedcom-exporter'
import { buildCombinedCsv } from '../lib/csv-exporter'
import { buildSvgFromNodes } from '../lib/svg-builder'
import { subsetDocument } from '../lib/doc-subset'
import type { PersonNodeData } from './useFilteredTree'
import type { Node } from '@xyflow/react'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { PersonId } from '@shared/types/person'

/**
 * Restrict a filename-safe slug from an arbitrary title.
 */
function fileSlug(title: string | undefined, suffix: string): string {
  const base = (title ?? 'family-tree').replace(/[\\/:*?"<>|]+/g, '').trim() || 'family-tree'
  return `${base}${suffix}`
}

// Output image constants
const IMG_PADDING  = 80   // px of whitespace around all sides
const MAX_SIDE     = 8192 // hard cap to avoid memory issues
const MIN_SIDE     = 1024 // floor so tiny trees still export at a reasonable size
const PIXEL_RATIO  = 2    // 2× for high-DPI screens / printing

// ─── Shared helpers ───────────────────────────────────────────────────────────

/** Get the React Flow viewport DOM element */
function getViewportEl(): HTMLElement | null {
  return document.querySelector('.react-flow__viewport') as HTMLElement | null
}

/**
 * Given the current React Flow instance, compute:
 *  - imageWidth / imageHeight: the output canvas size (clamped)
 *  - transform: the CSS transform string that makes every node visible in that canvas
 */
function computeExportTransform(rf: ReturnType<typeof useReactFlow>) {
  const allNodes = rf.getNodes().filter(n => !n.hidden && n.position)
  if (allNodes.length === 0) return null

  const bounds = getNodesBounds(allNodes)

  // Output canvas: proportional to content, clamped to [MIN_SIDE, MAX_SIDE]
  const aspectW = bounds.width  + IMG_PADDING * 2
  const aspectH = bounds.height + IMG_PADDING * 2
  const scale   = Math.min(1, MAX_SIDE / Math.max(aspectW, aspectH))

  const imageWidth  = Math.max(MIN_SIDE, Math.ceil(aspectW * scale))
  const imageHeight = Math.max(MIN_SIDE, Math.ceil(aspectH * scale))

  const viewport = getViewportForBounds(
    bounds,
    imageWidth,
    imageHeight,
    0.01,   // minZoom
    10,     // maxZoom
    IMG_PADDING / Math.max(imageWidth, imageHeight)
  )

  return {
    imageWidth,
    imageHeight,
    transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTreeExport() {
  const api       = useWindowApi()
  const reactFlow = useReactFlow()
  const { document: doc } = useFamilyTreeStore()

  // ── PNG ──────────────────────────────────────────────────────────────────
  const exportPng = useCallback(async () => {
    if (!doc) return
    const calc = computeExportTransform(reactFlow)
    if (!calc) return
    const el = getViewportEl()
    if (!el) return

    const { imageWidth, imageHeight, transform } = calc

    const dataUrl = await toPng(el, {
      backgroundColor: '#f8fafc',
      width:  imageWidth,
      height: imageHeight,
      pixelRatio: PIXEL_RATIO,
      style: { width: `${imageWidth}px`, height: `${imageHeight}px`, transform }
    })

    await api.exportImage({
      format: 'png',
      dataUrl,
      defaultFileName: `${doc.meta.title ?? 'family-tree'}.png`
    })
  }, [api, reactFlow, doc])

  // ── JPEG ─────────────────────────────────────────────────────────────────
  const exportJpeg = useCallback(async () => {
    if (!doc) return
    const calc = computeExportTransform(reactFlow)
    if (!calc) return
    const el = getViewportEl()
    if (!el) return

    const { imageWidth, imageHeight, transform } = calc

    const dataUrl = await toJpeg(el, {
      backgroundColor: '#ffffff',
      width:  imageWidth,
      height: imageHeight,
      quality: 0.95,
      pixelRatio: PIXEL_RATIO,
      style: { width: `${imageWidth}px`, height: `${imageHeight}px`, transform }
    })

    await api.exportImage({
      format: 'jpeg',
      dataUrl,
      defaultFileName: `${doc.meta.title ?? 'family-tree'}.jpg`
    })
  }, [api, reactFlow, doc])

  // ── SVG ──────────────────────────────────────────────────────────────────
  const exportSvg = useCallback(async () => {
    if (!doc) return
    const nodes = reactFlow.getNodes() as Node<PersonNodeData>[]
    const edges = reactFlow.getEdges()
    const svgString = buildSvgFromNodes(nodes, edges, doc.settings)
    await api.exportSvg({
      svgString,
      defaultFileName: `${doc.meta.title ?? 'family-tree'}.svg`
    })
  }, [api, reactFlow, doc])

  // ── PDF ──────────────────────────────────────────────────────────────────
  const exportPdf = useCallback(async () => {
    if (!doc) return
    const calc = computeExportTransform(reactFlow)
    if (!calc) return
    const el = getViewportEl()
    if (!el) return

    const { imageWidth, imageHeight, transform } = calc

    // Capture image at 2× then place in a jsPDF page sized to the content
    const dataUrl = await toPng(el, {
      backgroundColor: '#ffffff',
      width:  imageWidth,
      height: imageHeight,
      pixelRatio: PIXEL_RATIO,
      style: { width: `${imageWidth}px`, height: `${imageHeight}px`, transform }
    })

    const { jsPDF } = await import('jspdf')
    const orientation = imageWidth >= imageHeight ? 'landscape' : 'portrait'
    // jsPDF 'px' unit at 96 DPI; the image fills the page exactly
    const pdf = new jsPDF({ orientation, unit: 'px', format: [imageWidth, imageHeight] })
    pdf.addImage(dataUrl, 'PNG', 0, 0, imageWidth, imageHeight)

    const pdfDataUrl = pdf.output('datauristring')
    await api.exportPdf({
      dataUrl: pdfDataUrl,
      width:   imageWidth,
      height:  imageHeight,
      defaultFileName: `${doc.meta.title ?? 'family-tree'}.pdf`
    })
  }, [api, reactFlow, doc])

  // Resolve the document to export: the whole tree, or just the selected people
  // (their "side" of the family). Falls back to the full doc when the id set is
  // empty so an accidental empty filter never produces a blank export.
  const scopedDoc = useCallback(
    (base: FamilyTreeDocument, personIds?: Set<PersonId>): FamilyTreeDocument => {
      if (!personIds || personIds.size === 0) return base
      return subsetDocument(base, personIds)
    },
    []
  )

  // ── GEDCOM ───────────────────────────────────────────────────────────────
  const exportGedcom = useCallback(
    async (personIds?: Set<PersonId>) => {
      if (!doc) return
      const target = scopedDoc(doc, personIds)
      const content = buildGedcom(target)
      await api.exportGedcom({
        content,
        defaultFileName: fileSlug(target.meta.title, '.ged')
      })
    },
    [api, doc, scopedDoc]
  )

  // ── CSV ──────────────────────────────────────────────────────────────────
  const exportCsv = useCallback(
    async (personIds?: Set<PersonId>) => {
      if (!doc) return
      const target = scopedDoc(doc, personIds)
      const content = buildCombinedCsv(target)
      await api.exportCsv({
        content,
        defaultFileName: fileSlug(target.meta.title, '.csv')
      })
    },
    [api, doc, scopedDoc]
  )

  return { exportPng, exportJpeg, exportSvg, exportPdf, exportGedcom, exportCsv }
}
