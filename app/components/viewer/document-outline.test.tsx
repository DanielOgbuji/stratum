import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import type { ResolvedOutlineItem } from "~/hooks/use-stratum-viewer"
import { DocumentOutline } from "./document-outline"

describe("DocumentOutline", () => {
  it("expands a parent item and selects a nested page", async () => {
    const user = userEvent.setup()
    const onPageSelect = vi.fn()
    const outline: ResolvedOutlineItem[] = [
      {
        title: "Part one",
        pageNumber: 1,
        items: [
          {
            title: "Nested section",
            pageNumber: 4,
            items: [],
          },
        ],
      },
    ]

    render(
      <DocumentOutline
        items={outline}
        currentPage={0}
        onPageSelect={onPageSelect}
      />
    )

    expect(screen.queryByText("Nested section")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Expand" }))
    await user.click(screen.getByRole("button", { name: /Nested section/ }))

    expect(onPageSelect).toHaveBeenCalledWith(4)
  })
})
