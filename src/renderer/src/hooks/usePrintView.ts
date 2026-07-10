/**
 * usePrintView — "print whatever is currently on screen" to a single
 * landscape page. Unlike useTreeExport's PDF (which fits *all* nodes,
 * ignoring pan/zoom), this captures the exact viewport as it's currently
 * scrolled/zoomed and scales that snapshot to fit one page in both
 * dimensions — nothing gets cropped, nothing spills onto a second page.
 */
import { useCallback } from 'react'
import { toJpeg } from 'html-to-image'
import { useWindowApi } from './useWindowApi'
import { useFamilyTreeStore } from '../store/family-tree-store'
import { useUIStore } from '../store/ui-store'

const PRINT_PIXEL_RATIO = 2   // raster density for a crisp printout
const PAGE_MARGIN_IN    = 0.4 // whitespace on every side of the page
const CSS_PX_PER_INCH   = 96  // standard CSS reference pixel

// Selector for the DOM element that represents "what's currently visible"
// for each view mode. `.react-flow` is the library's own clipped pane —
// exactly the on-screen canvas at its current pan/zoom. The timeline's
// equivalent is tagged explicitly since it isn't a third-party class name.
const VIEW_SELECTORS: Partial<Record<string, string>> = {
  tree: '.react-flow',
  timeline: '[data-print-target="timeline"]'
}

export function usePrintView() {
  const api = useWindowApi()
  const { document: doc } = useFamilyTreeStore()
  const { viewMode } = useUIStore()

  const printCurrentView = useCallback(async () => {
    if (!doc) return

    const selector = VIEW_SELECTORS[viewMode]
    if (!selector) {
      throw new Error('Printing is only available in Tree or Timeline view.')
    }
    const el = document.querySelector(selector) as HTMLElement | null
    if (!el) throw new Error('Could not find the current view to print.')

    const contentWidthPx = el.offsetWidth
    const contentHeightPx = el.offsetHeight
    if (!contentWidthPx || !contentHeightPx) {
      throw new Error('The current view is empty — nothing to print.')
    }

    // JPEG (not PNG): jsPDF embeds JPEG streams as-is, but re-encodes PNGs as
    // uncompressed bitmaps — for a diagram-sized raster that's several MB
    // saved for no visible quality loss. No transparency needed for print.
    const dataUrl = await toJpeg(el, {
      backgroundColor: '#ffffff',
      pixelRatio: PRINT_PIXEL_RATIO,
      quality: 0.95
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
