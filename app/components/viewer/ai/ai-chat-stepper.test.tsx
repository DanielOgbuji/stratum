import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { AIChatStepper } from "./ai-chat-stepper"

describe("AIChatStepper", () => {
  const defaultProps = {
    steps: [
      {
        page: 1,
        explanation: "Step 1 details",
        highlight: "Step 1 highlight",
      },
      {
        page: 2,
        explanation: "Step 2 details",
        highlight: "Step 2 highlight",
      },
    ],
    currentStepIndex: 0,
    isAutoplayActive: false,
    autoplayProgress: 0,
    onNextStep: vi.fn(),
    onPrevStep: vi.fn(),
    onToggleAutoplay: vi.fn(),
    onExitStepper: vi.fn(),
  }

  it("renders steps count and explanation", () => {
    render(<AIChatStepper {...defaultProps} />)
    expect(screen.getByText("Step 1 of 2 (Page 1):")).toBeInTheDocument()
    expect(screen.getByText("Step 1 details")).toBeInTheDocument()
  })

  it("renders loading voice state when isSpeakingLoading is true", () => {
    render(<AIChatStepper {...defaultProps} isSpeakingLoading={true} />)
    expect(screen.getByText("loading voice...")).toBeInTheDocument()
  })

  it("does not render loading voice state when isSpeakingLoading is false", () => {
    render(<AIChatStepper {...defaultProps} isSpeakingLoading={false} />)
    expect(screen.queryByText("loading voice...")).not.toBeInTheDocument()
  })
})
