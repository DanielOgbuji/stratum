import * as React from "react"

interface UseSettingsSidebarParams {
  onClose: () => void
}

export function useSettingsSidebar({ onClose }: UseSettingsSidebarParams) {
  const [activeTab, setActiveTab] = React.useState("general")

  const handleOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        onClose()
      }
    },
    [onClose]
  )

  return { activeTab, setActiveTab, handleOpenChange }
}
