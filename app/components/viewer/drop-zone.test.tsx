import { act, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { FullScreenDropOverlay } from "./drop-zone"

describe("FullScreenDropOverlay", () => {
  it("opens on a file drag and selects a dropped PDF", async () => {
    const file = new File(["pdf"], "manual.pdf", { type: "application/pdf" })
    const onFileSelect = vi.fn()

    render(<FullScreenDropOverlay onFileSelect={onFileSelect} />)

    expect(screen.queryByText("Drop to open")).not.toBeInTheDocument()

    act(() => {
      window.dispatchEvent(createDragEvent("dragenter"))
    })

    await waitFor(() =>
      expect(screen.getByText("Drop to open")).toBeInTheDocument()
    )

    act(() => {
      window.dispatchEvent(createDragEvent("drop", [file]))
    })

    expect(onFileSelect).toHaveBeenCalledWith(file)
    await waitFor(() =>
      expect(screen.queryByText("Drop to open")).not.toBeInTheDocument()
    )
  })
})

function createDragEvent(type: string, files: File[] = []) {
  const event = new Event(type, {
    bubbles: true,
    cancelable: true,
  })

  Object.defineProperty(event, "dataTransfer", {
    value: {
      types: ["Files"],
      files: makeFileList(files),
    },
  })

  return event
}

function makeFileList(files: File[]): FileList {
  return Object.assign(files, {
    item: (index: number) => files[index] ?? null,
  }) as unknown as FileList
}
