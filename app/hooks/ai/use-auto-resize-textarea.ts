import { useEffect } from "react"

export function useAutoResizeTextarea({
  textareaRef,
  inputText,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  inputText: string
}) {
  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    const measure = () => {
      textarea.style.height = "auto"
      const scrollHeight = textarea.scrollHeight

      const isMulti = scrollHeight > 38 || inputText.includes("\n")

      if (isMulti) {
        textarea.style.height = "78px"
      } else {
        textarea.style.height = "36px"
      }
    }

    measure()

    const observer = new ResizeObserver(() => {
      measure()
    })
    observer.observe(textarea)

    return () => {
      observer.disconnect()
    }
  }, [textareaRef, inputText])
}
