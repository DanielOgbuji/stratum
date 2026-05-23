import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { ViewerToolbar } from "./viewer-toolbar"

describe("ViewerToolbar", () => {
  it("submits a valid page number", async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()

    renderToolbar({ onPageChange })

    const pageInput = screen.getByRole("textbox")
    await user.clear(pageInput)
    await user.type(pageInput, "4{Enter}")

    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it("resets an invalid page number to the current page", async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()

    renderToolbar({ currentPage: 3, pageCount: 5, onPageChange })

    const pageInput = screen.getByRole("textbox")
    await user.clear(pageInput)
    await user.type(pageInput, "99{Enter}")

    expect(onPageChange).not.toHaveBeenCalled()
    expect(pageInput).toHaveValue("3")
  })
})

function renderToolbar(
  props: Partial<React.ComponentProps<typeof ViewerToolbar>> = {}
) {
  return render(
    <ViewerToolbar
      currentPage={1}
      pageCount={5}
      onPageChange={vi.fn()}
      onPrevPage={vi.fn()}
      onNextPage={vi.fn()}
      onFirstPage={vi.fn()}
      onLastPage={vi.fn()}
      onZoomIn={vi.fn()}
      onZoomOut={vi.fn()}
      canZoomIn={true}
      canZoomOut={true}
      onTakeScreenshot={vi.fn()}
      onStartRecording={vi.fn()}
      recordingStatus="idle"
      isReady={true}
      {...props}
    />
  )
}
