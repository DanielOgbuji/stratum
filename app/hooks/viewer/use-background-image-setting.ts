import * as React from "react"
import type { ViewerOptions } from "~/hooks/use-stratum-viewer"

interface UseBackgroundImageSettingParams {
  onChange: (options: Partial<ViewerOptions>) => void
}

export function useBackgroundImageSetting({
  onChange,
}: UseBackgroundImageSettingParams) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const blobUrlRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
      }
    }
  }, [])

  const handleBackgroundImageChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (!file) return

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
      }

      const url = URL.createObjectURL(file)
      blobUrlRef.current = url
      onChange({ backgroundImage: url, backGroundSize: "cover" })
      event.target.value = ""
    },
    [onChange]
  )

  const clearBackgroundImage = React.useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }

    onChange({ backgroundImage: "" })
  }, [onChange])

  const openBackgroundImagePicker = React.useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  return {
    fileInputRef,
    handleBackgroundImageChange,
    clearBackgroundImage,
    openBackgroundImagePicker,
  }
}
