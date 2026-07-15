import * as React from "react"
import { useViewerConfig } from "./use-viewer-config"
import { useViewerDocuments } from "./use-viewer-documents"

export type { ViewerSource } from "./use-viewer-documents"

export function useViewerSession() {
  const config = useViewerConfig()
  const documents = useViewerDocuments()
  const { closeDocument: closeDoc } = documents
  const { setSettingsOpen } = config

  const closeDocument = React.useCallback(() => {
    closeDoc()
    setSettingsOpen(false)
  }, [closeDoc, setSettingsOpen])

  return {
    isLoaded: config.isLoaded,
    pdfSource: documents.pdfSource,
    isRestoring: documents.isRestoring,
    options: config.options,
    isSettingsOpen: config.isSettingsOpen,
    updateOptions: config.updateOptions,
    setSettingsOpen: config.setSettingsOpen,
    toggleSettings: config.toggleSettings,
    openDocument: documents.openDocument,
    closeDocument,
    recentFiles: documents.recentFiles,
    deleteRecentDocument: documents.deleteRecentDocument,
    openRecentDocument: documents.openRecentDocument,
    userName: config.userName,
    setUserName: config.setUserName,
    onboardingComplete: config.onboardingComplete,
    setOnboardingComplete: config.setOnboardingComplete,
  }
}
