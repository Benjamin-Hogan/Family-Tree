/**
 * usePrintView — print the current Tree or Timeline to a single landscape
 * page. Tree prints crop tightly to the actual node content (computed by
 * reading each `.react-flow__node`'s own position/size straight out of the
 * DOM, since this hook is used from the toolbar — outside FamilyTreeCanvas's
 * ReactFlowProvider — so the `useReactFlow()` API isn't available here).
 * Timeline prints capture the current scrolled/zoomed viewport as-is.
 */
import { useCallback } from 'react'
import { toJpeg } from 'html-to-image'
import { useWindowApi } from './useWindowApi'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { useUIStore } from '../store/ui-store'

const PRINT_PIXEL_RATIO = 2   // raster density for a crisp printout
const PAGE_MARGIN_IN    = 0.4 // whitespace on every side of the page
const CSS_PX_PER_INCH   = 96  // standard CSS reference pixel

const TREE_CONTENT_PADDING = 60  // flow-space px of breathing room around the outermost nodes
const TREE_MAX_RASTER_SIDE = 6000 // cap so a huge tree doesn't produce an unreasonably large bitmap

/** Union bounding box (in React Flow's untransformed flow-space) of every currently-rendered node. */
function getTreeNodesBounds(): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const nodeEls = document.querySelectorAll<HTMLElement>('.react-flow__node')
  if (nodeEls.length === 0) return null

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  nodeEls.forEach((el) => {
    const match = el.style.transform.match(/translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/)
    if (!match) return
    const x = parseFloat(match[1])
    const y = parseFloat(match[2])
    const w = parseFloat(el.style.width) || el.offsetWidth
    const h = parseFloat(el.style.height) || el.offsetHeight
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x + w)
    maxY = Math.max(maxY, y + h)
  })
  if (!isFinite(minX)) return null
  return { minX, minY, maxX, maxY }
}

export function usePrintView() {
  const api = useWindowApi()
  const { document: doc } = useFamilyTreeStore()
  const { viewMode } = useUIStore()

  const printCurrentView = useCallback(async () => {
    if (!doc) return

    let el: HTMLElement | null
    let captureWidth: number | undefined
    let captureHeight: number | undefined
    let captureStyle: Record<string, string> | undefined

    if (viewMode === 'tree') {
      el = document.querySelector('.react-flow__viewport') as HTMLElement | null
      const bounds = getTreeNodesBounds()
      if (!el || !bounds) throw new Error('The tree is empty — nothing to print.')

      const boundsW = bounds.maxX - bounds.minX + TREE_CONTENT_PADDING * 2
      const boundsH = bounds.maxY - bounds.minY + TREE_CONTENT_PADDING * 2
      const zoom = Math.min(1, TREE_MAX_RASTER_SIDE / Math.max(boundsW, boundsH))

      captureWidth = Math.max(800, Math.round(boundsW * zoom))
      captureHeight = Math.max(800, Math.round(boundsH * zoom))
      const translateX = -(bounds.minX - TREE_CONTENT_PADDING) * zoom
      const translateY = -(bounds.minY - TREE_CONTENT_PADDING) * zoom
      captureStyle = {
        width: `${captureWidth}px`,
        height: `${captureHeight}px`,
        transform: `translate(${translateX}px, ${translateY}px) scale(${zoom})`
      }
    } else if (viewMode === 'timeline') {
      el = document.querySelector('[data-print-target="timeline"]') as HTMLElement | null
      if (!el) throw new Error('Could not find the current view to print.')
      captureWidth = el.offsetWidth
      captureHeight = el.offsetHeight
      if (!captureWidth || !captureHeight) throw new Error('The current view is empty — nothing to print.')
    } else {
      throw new Error('Printing is only available in Tree or Timeline view.')
    }

    const contentWidthPx = captureWidth
    const contentHeightPx = captureHeight

    // JPEG (not PNG): jsPDF embeds JPEG streams as-is, but re-encodes PNGs as
    // uncompressed bitmaps — for a diagram-sized raster that's several MB
    // saved for no visible quality loss. No transparency needed for print.
    const dataUrl = await toJpeg(el, {
      backgroundColor: '#ffffff',
      pixelRatio: PRINT_PIXEL_RATIO,
      quality: 0.95,
      width: captureWidth,
      height: captureHeight,
      style: captureStyle
    })

    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'in', format: 'letter' })
    const pageW = pdf.internal.pageSize.getWidth()
    const pageH = pdf.internal.pageSize.getHeight()
    const printableW = pageW - PAGE_MARGIN_IN * 2
    const printableH = pageH - PAGE_MARGIN_IN * 2

    const contentWidthIn = contentWidthPx / CSS_PX_PER_INCH
    const contentHeightIn = contentHeightPx / CSS_PX_PER_INCH

    // Contain-fit: scale (up or down) so the snapshot fits entirely within
    // the printable area in both dimensions, then center it on the page.
    const scale = Math.min(printableW / contentWidthIn, printableH / contentHeightIn)
    const placedW = contentWidthIn * scale
    const placedH = contentHeightIn * scale
    const x = (pageW - placedW) / 2
    const y = (pageH - placedH) / 2

    pdf.addImage(dataUrl, 'JPEG', x, y, placedW, placedH)

    const pdfDataUrl = pdf.output('datauristring')
    await api.exportPdf({
      dataUrl: pdfDataUrl,
      width: Math.round(placedW * CSS_PX_PER_INCH),
      height: Math.round(placedH * CSS_PX_PER_INCH),
      defaultFileName: `${doc.meta.title ?? 'family-tree'}-print.pdf`
    })
  }, [api, doc, viewMode])

  return { printCurrentView }
}
