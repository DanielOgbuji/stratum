
import type { StratumAppInstance } from "~/hooks/viewer/engine/types"
import { pdfjsLib } from "~/lib/stratum-engine-wrapper"

export function findSearchHitsInText(text: string, searchText: string, searchLength: number): { index: number; length: number }[] {
  const regex = new RegExp(searchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")
  const hits: { index: number; length: number }[] = []
  let match
  while ((match = regex.exec(text))) {
    hits.push({ index: match.index, length: searchLength })
  }
  return hits
}

export function processBatchResults(
  results: { pNum: number; textContent: string }[],
  provider: any,
  opts: {
    currentSearchText: string
    firstMatchNavigated: { current: boolean }
    onFirstMatchFound: (pageNum: number) => void
  }
) {
  const { currentSearchText, firstMatchNavigated, onFirstMatchFound } = opts
  for (const { pNum, textContent } of results) {
    if (!textContent) {
      provider.searchHits[pNum] = []
      continue
    }
    const hits = findSearchHitsInText(textContent, currentSearchText, provider.textSearchLength)
    provider.searchHits[pNum] = hits
    if (hits.length > 0) {
      provider.totalHits += hits.length
      if (!firstMatchNavigated.current) {
        firstMatchNavigated.current = true
        onFirstMatchFound(pNum)
      }
    }
  }
}

export function processActivePageHighlights(
  provider: any,
  appInstance: any,
  pageNum: number,
  end: number
) {
  for (let p = pageNum; p <= end; p++) {
    const viewer = appInstance.viewer
    if (!viewer?.isActivePage?.(p)) continue
    const textElement = viewer.getTextElement?.(p, true)
    if (textElement) {
      provider.processTextContent?.(p, textElement)
      appInstance.ui?.update?.()
    }
  }
}

export function createTextLayerTask(activePdfjsLib: any, textData: any, viewport: any, element: any): { task: any; promise: Promise<void> } | null {
  if (activePdfjsLib?.TextLayer) {
    const task = new activePdfjsLib.TextLayer({
      textContentSource: textData,
      viewport,
      container: element,
    })
    return { task, promise: task.render() }
  }
  if (activePdfjsLib && typeof activePdfjsLib.renderTextLayer === "function") {
    const task = activePdfjsLib.renderTextLayer({
      textContentSource: textData,
      textContent: textData,
      container: element,
      viewport,
      textDivs: [],
    })
    return { task, promise: task.promise }
  }
  return null
}

export function highlightSearchHitsInDivs(divs: any[], textData: any) {
  let index = 0
  for (const div of divs) {
    const item = textData.items[index]
    if (!item) continue
    let _html = "", pos = 0, _searchPart: number
    if (item.searchHits) {
      for (_searchPart = 0; _searchPart < item.searchHits.length; _searchPart++) {
        _html += item.str.slice(pos, item.searchHits[_searchPart].start)
        pos = item.searchHits[_searchPart].start
        const length = item.searchHits[_searchPart].length
        _html += '<span class="df-search-highlight" style="background-color: rgba(139, 92, 246, 0.4) !important; position: relative !important;">' + item.str.slice(pos, pos + length) + "</span>"
        pos += length
      }
    }
    _html += item.str.slice(pos, item.str.length)
    index++
    div.innerHTML = _html
    div.classList.add("df-search-hits")
  }
}

export function triggerSearchHighlight(instance: StratumAppInstance, pageNum: number) {
  const prov = instance.provider as unknown as {
    textSearch?: string
    processTextContent?: (pageNum: number, el: unknown) => void
    _isValidPage?: (p: number) => boolean
  }
  if (!prov) return

  const viewer = instance.viewer as unknown as {
    getTextElement?: (pageNum: number, val: boolean) => unknown
  }
  const textElement = viewer?.getTextElement?.(pageNum, true)

  if (textElement) {
    prov.processTextContent?.(pageNum, textElement)
    const ui = (instance as unknown as { ui?: { update?: () => void } }).ui
    ui?.update?.()
  }
}

export function primeEngineSearch(instance: StratumAppInstance) {
  const prov = instance.provider as unknown as {
    search?: (q: string) => void
    textSearch?: string
    pageCount?: number
    searchHits?: Record<number, unknown>
  }
  if (typeof prov?.search !== "function") return
  prov.search("x7k9m2p")
  const checkDone = setInterval(() => {
    if (prov.textSearch !== "x7k9m2p") {
      clearInterval(checkDone)
      return
    }
    const pCount = prov.pageCount ?? 0
    const processed = Object.keys(prov.searchHits ?? {}).length
    if (pCount > 0 && processed >= pCount) {
      clearInterval(checkDone)
      prov.search?.("")
    }
  }, 300)
}

export function patchEngineInstanceForSearch(
  instance: StratumAppInstance,
  callbacks: {
    onSearchStateChange: (searching: boolean) => void
    onSearchResultsChange: (totalHits: number) => void
    onFirstMatchFound: (pageNum: number) => void
    onSearchGenerationChange?: (gen: number) => void
  }
) {
  const appInstance = instance as any
  if (!appInstance) return

  let firstMatchNavigated = false
  let searchGeneration = 0

  appInstance.searchResults = {
    html: (val: string) => {
      if (val === "") {
        firstMatchNavigated = false
      }
    },
    append: () => {}, // eslint-disable-line @typescript-eslint/no-empty-function -- stub
  }

  appInstance.searchContainer = {
    addClass: (_cls: string) => {}, // eslint-disable-line @typescript-eslint/no-empty-function -- stub
    removeClass: (_cls: string) => {}, // eslint-disable-line @typescript-eslint/no-empty-function -- stub
  }

  appInstance.updateSearchInfo ??= () => {} // eslint-disable-line @typescript-eslint/no-empty-function -- stub
  appInstance.ui ??= {
    update: () => {}, // eslint-disable-line @typescript-eslint/no-empty-function -- stub
  }

  const provider = appInstance.provider
  if (provider) {
    provider.clearSearch = function () {
      provider.searchHits = []
      provider.searchHitItemsCache = []
      provider.totalHits = 0
      provider.textSearch = ""
      firstMatchNavigated = false
      callbacks.onSearchStateChange(false)
      callbacks.onSearchResultsChange(0)

      if (appInstance.searchResults && typeof appInstance.searchResults.html === "function") {
        appInstance.searchResults.html("")
      }

      if (appInstance.container && typeof appInstance.container.find === "function") {
        appInstance.container.find(".df-search-hits").remove()
        appInstance.container.removeClass("df-search-open")
      }
    }

    provider.search = function (text: string) {
      if (provider.textSearch === text) return
      provider.clearSearch()
      if (text.length < 3 && text !== "") {
        return
      }
      provider.textSearch = text
      provider.textSearchLength = text.length

      if (text === "") {
        return
      }

      searchGeneration++
      callbacks.onSearchGenerationChange?.(searchGeneration)
      callbacks.onSearchStateChange(true)
      if (appInstance.container && typeof appInstance.container.addClass === "function") {
        appInstance.container.addClass("df-search-open")
      }

      const currentSearchText = text
      let pageNum = 1
      const totalPages = provider.pageCount ?? 0
      const BATCH_SIZE = 1
      const firstMatchRef = { current: firstMatchNavigated }

      const searchBatch = () => {
          if (provider.textSearch !== currentSearchText) return
          if (pageNum > totalPages) {
            searchGeneration++
            callbacks.onSearchGenerationChange?.(searchGeneration)
            callbacks.onSearchStateChange(false)
            return
          }

        const end = Math.min(pageNum + BATCH_SIZE - 1, totalPages)
        const batchPages: number[] = []
        for (let i = pageNum; i <= end; i++) batchPages.push(i)

        const fetchSearchPage = (pNum: number) =>
          provider.searchPage(pNum)
            // eslint-disable-next-line sonarjs/no-nested-functions -- promise chain callback, cannot extract further
            .then((textContent: string) => ({ pNum, textContent }))
            // eslint-disable-next-line sonarjs/no-nested-functions -- promise chain callback, cannot extract further
            .catch(() => ({ pNum, textContent: "" }))

        void Promise.all(
          batchPages.map(fetchSearchPage)
        ).then(results => {
          if (provider.textSearch !== currentSearchText) return

          processBatchResults(results, provider, { currentSearchText, firstMatchNavigated: firstMatchRef, onFirstMatchFound: callbacks.onFirstMatchFound })
          processActivePageHighlights(provider, appInstance, pageNum, end)
          callbacks.onSearchResultsChange(provider.totalHits ?? 0)
          pageNum = end + 1
          searchBatch()
        })
      }

      searchBatch()
    }

    provider.renderSearchHits = function (searchItems: any, textData: any, element: any, viewport: any) {
      if (!textData?.items?.length) return
      const activePdfjsLib = pdfjsLib ?? (window as any).pdfjsLib
      const allItems = textData.items
      const result = createTextLayerTask(activePdfjsLib, textData, viewport, element)
      if (!result) return

      result.promise.then(function () {
        let _task_textDivs
        const divs = (_task_textDivs = result.task.textDivs) !== null && _task_textDivs !== void 0 ? _task_textDivs : result.task._textDivs
        if (divs && searchItems?.length) {
          const mergedItems = [...allItems]
          let searchIdx = 0
          for (let i = 0; i < mergedItems.length && searchIdx < searchItems.length; i++) {
            if (mergedItems[i].str === searchItems[searchIdx].str) {
              mergedItems[i] = searchItems[searchIdx]
              searchIdx++
            }
          }
          textData.items = mergedItems
          highlightSearchHitsInDivs(divs, textData)
          textData.items = allItems
        }
      }).catch(function () {}) // eslint-disable-line @typescript-eslint/no-empty-function -- ignore errors
    }
  }
}
