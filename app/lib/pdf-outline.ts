export type PDFOutlineDestination = string | unknown[] | null

export interface PDFOutlineItem {
  title: string
  dest: PDFOutlineDestination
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
    .replaceAll(/[\r\n\t]+/g, " ")
    // eslint-disable-next-line no-control-regex -- intentional: strip control chars from PDF outline titles
    .replaceAll(/[\u0000-\u001F\u007F-\u009F]/g, "")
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

export function findSectionForPage(
  outline: ResolvedOutlineItem[] | null,
  page: number
): string | null {
  if (!outline || outline.length === 0) return null

  const entries: { pageNumber: number; path: string[] }[] = []

  const walk = (items: ResolvedOutlineItem[], ancestors: string[]) => {
    for (const item of items) {
      if (typeof item.pageNumber === "number") {
        entries.push({
          pageNumber: item.pageNumber,
          path: [...ancestors, item.title],
        })
      }
      if (item.items.length > 0) {
        walk(item.items, [...ancestors, item.title])
      }
    }
  }

  walk(outline, [])
  entries.sort((a, b) => a.pageNumber - b.pageNumber)

  let best: string | null = null
  for (const entry of entries) {
    if (entry.pageNumber <= page) best = entry.path.join(" > ")
    else break
  }

  return best
}

async function resolveDestinationPageNumber(
  pdfDoc: PDFDocumentOutlineSource,
  dest: PDFOutlineDestination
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
    } catch (error) {
      console.warn("Error getting page index for ref:", pageRef, error)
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
  dest: PDFOutlineDestination
) {
  if (!dest) {
    return null
  }

  if (typeof dest === "string") {
    try {
      const result = await pdfDoc.getDestination(dest)

      return Array.isArray(result) ? result : null
    } catch (error) {
      console.warn("Error getting destination for named dest:", dest, error)
      return null
    }
  }

  return Array.isArray(dest) ? dest : null
}
