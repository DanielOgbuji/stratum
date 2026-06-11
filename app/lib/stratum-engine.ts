import {
  buildApplicationOptions,
  configureStratumDefaults,
  createViewerElement,
  getActiveStratumEngine,
  getStratumJQuery,
  removeViewerElement,
  resolveViewerSource,
} from "~/hooks/viewer/engine/engine-adapter"
import type {
  StratumAppInstance,
  ViewerOptions,
} from "~/hooks/viewer/engine/types"

export interface CreateEngineOptions {
  container: HTMLDivElement
  source: string | File
  fileData: Uint8Array | null
  options: ViewerOptions
  onDocumentLoad: (instance: StratumAppInstance) => void
  onReady: (instance: StratumAppInstance) => void
  onPageChanged: (instance: StratumAppInstance) => void
}

export interface EngineSession {
  app: StratumAppInstance
  destroy: () => void
}

export async function createEngine(
  opts: CreateEngineOptions
): Promise<EngineSession | null> {
  const { container, source, fileData, options, onDocumentLoad, onReady, onPageChanged } = opts

  const activeStratum = getActiveStratumEngine()
  const jQuery = getStratumJQuery(activeStratum)
  if (!activeStratum || !jQuery) {
    console.error("Stratum engine or jQuery not loaded")
    return null
  }

  const sourceConfig = resolveViewerSource(source, fileData)
  if (!sourceConfig) return null

  configureStratumDefaults(activeStratum, options)

  const viewerElement = createViewerElement(container)
  const jqueryElement = jQuery(viewerElement)

  let appInstance: StratumAppInstance | null = null

  appInstance = new activeStratum.Application(
    buildApplicationOptions({
      engine: activeStratum,
      jqueryElement,
      source: sourceConfig.resolvedSource,
      pdfParameters: sourceConfig.pdfParameters,
      options,
      onDocumentLoad: (instance) => onDocumentLoad(instance || appInstance!),
      onReady: (instance) => onReady(instance || appInstance!),
      onPageChanged: (instance) => onPageChanged(instance || appInstance!),
    })
  )

  const destroy = () => {
    removeViewerElement(viewerElement)
  }

  return { app: appInstance!, destroy }
}
