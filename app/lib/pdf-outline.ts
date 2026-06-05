export interface PDFOutlineItem {
  title: string
  dest: string | unknown[] | null
  items: PDFOutlineItem[]
}

export interface PDFDocumentOutlineSource {
  getDestination: (destName: string) => Promise<unknown[] | null>
  getPageIndex: (ref: unknown) => Promise<number>
}

export interface ResolvedOutlineItem {
  title: string
  pageNumber: number | null
  items: ResolvedOutlineItem[]
}

export interface FlatResolvedOutlineItem {
  title: string
  pageNumber: number
}

export function isPdfDocumentOutlineSource(
  obj: unknown
): obj is PDFDocumentOutlineSource {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "getDestination" in obj &&
    typeof (obj as Record<string, unknown>).getDestination === "function" &&
    "getPageIndex" in obj &&
    typeof (obj as Record<string, unknown>).getPageIndex === "function"
  )
}

export function isPdfOutlineItemArray(arr: unknown): arr is PDFOutlineItem[] {
  if (!Array.isArray(arr)) return false

  return arr.every((item) => {
    if (typeof item !== "object" || item === null) return false

    const record = item as Record<string, unknown>

    return (
      "title" in record &&
      typeof record.title === "string" &&
      "dest" in record &&
      isPdfOutlineDestination(record.dest) &&
      "items" in record &&
      Array.isArray(record.items) &&
      isPdfOutlineItemArray(record.items)
    )
  })
}

function isPdfOutlineDestination(dest: unknown) {
  return dest === null || typeof dest === "string" || Array.isArray(dest)
}

export function sanitizeTitle(title: string | undefined | null): string {
  if (!title) return "Untitled"
  const sanitized = title
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, "")
    .trim()
  return sanitized || "Untitled"
}

export async function resolvePdfOutline(
  pdfDoc: PDFDocumentOutlineSource,
  items: PDFOutlineItem[]
): Promise<ResolvedOutlineItem[]> {
  const resolved: ResolvedOutlineItem[] = []

  for (const item of items) {
    const pageNumber = await resolveDestinationPageNumber(pdfDoc, item.dest)
    const resolvedChildren =
      item.items.length > 0 ? await resolvePdfOutline(pdfDoc, item.items) : []

    resolved.push({
      title: sanitizeTitle(item.title),
      pageNumber,
      items: resolvedChildren,
    })
  }

  return resolved
}

export function flattenResolvedOutline(
  items: ResolvedOutlineItem[] | null
): FlatResolvedOutlineItem[] {
  if (!items) return []

  const result: FlatResolvedOutlineItem[] = []

  function traverse(outlineItems: ResolvedOutlineItem[]) {
    for (const item of outlineItems) {
      if (typeof item.pageNumber === "number") {
        result.push({ title: item.title, pageNumber: item.pageNumber })
      }

      if (item.items.length > 0) {
        traverse(item.items)
      }
    }
  }

  traverse(items)
  return result
}

async function resolveDestinationPageNumber(
  pdfDoc: PDFDocumentOutlineSource,
  dest: string | unknown[] | null
) {
  const destArray = await resolveDestinationArray(pdfDoc, dest)

  if (!destArray || destArray.length === 0) {
    return null
  }

  const pageRef = destArray[0]

  if (typeof pageRef === "object" && pageRef !== null) {
    try {
      const pageIndex = await pdfDoc.getPageIndex(pageRef)

      return typeof pageIndex === "number" && pageIndex >= 0
        ? pageIndex + 1
        : null
    } catch (e) {
      console.warn("Error getting page index for ref:", pageRef, e)
      return null
    }
  }

  if (typeof pageRef === "number") {
    return pageRef + 1
  }

  return null
}

async function resolveDestinationArray(
  pdfDoc: PDFDocumentOutlineSource,
  dest: string | unknown[] | null
) {
  if (!dest) {
    return null
  }

  if (typeof dest === "string") {
    try {
      const result = await pdfDoc.getDestination(dest)

      return Array.isArray(result) ? result : null
    } catch (e) {
      console.warn("Error getting destination for named dest:", dest, e)
      return null
    }
  }

  return Array.isArray(dest) ? dest : null
}
