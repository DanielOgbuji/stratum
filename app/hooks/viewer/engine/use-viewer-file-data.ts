import * as React from "react"

interface UseViewerFileDataParams {
  source: string | File | null
  setLoading: (loading: boolean) => void
}

export function useViewerFileData({
  source,
  setLoading,
}: UseViewerFileDataParams) {
  const [fileData, setFileData] = React.useState<Uint8Array | null>(null)

  /* eslint-disable react-hooks/set-state-in-effect -- async file read with cleanup; not derived state */
  React.useEffect(() => {
    if (!(source instanceof File)) {
      setFileData(null)
      return
    }

    setLoading(true)
    let active = true

    source
      .arrayBuffer()
      .then((buffer) => {
        if (!active) return
        setFileData(new Uint8Array(buffer))
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error("Failed to read file:", error)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [setLoading, source])
  /* eslint-enable react-hooks/set-state-in-effect */

  return fileData
}
