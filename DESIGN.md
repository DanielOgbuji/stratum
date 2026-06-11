---
theme: dark
colors:
  background: "oklch(0.148 0.004 228.8)"
  foreground: "oklch(0.987 0.002 197.1)"
  primary: "oklch(0.45 0.085 224.283)"
  muted-foreground: "oklch(0.723 0.014 214.4)"
  border: "oklch(1 0 0 / 10%)"
typography:
  display: "Instrument Serif"
  body: "Instrument Sans Variable"
radius: 0
---

# Design System

## Overview: Creative North Star & Core Philosophy

**Creative North Star: "Physical Gallery Catalogue"**

The interface must behave like a prestigious gallery catalogue—spacious, typographically elite, and quiet, ensuring the 3D book canvas is the hero. There must be no roundness, no bubble buttons, and no cluttered dashboards.

**Key Characteristics:**
- High-contrast editorial typography pairing elegant serif headers with razor-sharp monospaced and sans-serif numbers and labels.
- Symmetrical layout alignment, clear structural borders, and generous empty spaces.
- Flat canvas with zero elevation shadows.

## Colors: Editorial Dark System

- **Background** (`oklch(0.148 0.004 228.8)`): Rich, warm dark grey neutral tint.
- **Foreground** (`oklch(0.987 0.002 197.1)`): Creamy off-white for legible, elegant contrast.
- **Primary** (`oklch(0.45 0.085 224.283)`): Prestigious slate-blue for selected states and interactive highlights.
- **Muted Foreground** (`oklch(0.723 0.014 214.4)`): Dimmed grey for non-critical descriptors and secondary icons.
- **Border** (`oklch(1 0 0 / 10%)`): Suttle border separator to group sections without nested card boxes.

**The Contrast Rule.** Always maintain clean text legibility. All controls must use high-contrast foreground values against the dark background.

## Typography: Elegant Serif & Structured Sans

- **Display Font** (`Instrument Serif`, serif): Used exclusively for page headings, main panel titles, and branding.
- **Body Font** (`Instrument Sans Variable`, sans-serif): Clean, readable font for sidebar labels, settings descriptions, and tooltips.
- **Mono Font** (`monospace`): Used for numerals, page numbering, file names, and state variables.

### Hierarchy

- **H1 / Display**: 2.25rem, light weight (Instrument Serif), tracking-normal, elegant.
- **H2 / Panel Header**: 1.25rem, light/medium weight (Instrument Serif), uppercase or tracking-wide.
- **Label / Control Name**: 0.75rem, uppercase, tracking-wider, semibold (Instrument Sans).
- **Body / Value Description**: 0.825rem, regular weight (Instrument Sans), text-muted-foreground.

## Elevation: Flat Gallery Panels

- **Shadows**: None. The layout is flat and structural.
- **Depth**: Indicated by subtle background differences (e.g. `bg-muted` vs `bg-background`) or clean borders, never by drop shadows.

**The Flatness Principle.** All panels are flush to the backdrop. Depth is defined by clean, single-pixel borders (`border-border`).

## Components: Symmetrical & Sharp Controls

### Settings Sidebar
- **Layout**: Clean grid list grouped under uppercase headers.
- **Toggles / Switches**: Standard Shadcn switches, sharp corners (`rounded-none`).
- **Sliders**: Sleek track lines with flat thumb controls.

### Toolbar
- **Layout**: Horizontally centered panel, floating gracefully above the canvas, bounded by a clean thin border. Symmetrical button layout.
- **Icons**: Phosphor icons, centered, consistent size (18px/h-5 w-5).

### File Drop Zone
- **Layout**: Spacious dashed border, large serif header, centered instruction text, clear font scaling.

### AI Assistant Panel
- **Layout**: Draggable, resizable floating panel with three tabs: Chat, History (session management), API Info (key burn rates).
- **Drag Handle**: Title bar only (data-drag-handle attribute); buttons/inputs suppress drag.
- **Composer**: Text input with page pill tokens, suggestion dropdowns, mic button, send button.
- **Stepper Footer**: Replaces composer when stepper is active; shows step counter, explanation text, prev/next/autoplay controls.

### Floating Stepper
- **Layout**: Absolute-positioned card anchored to highlighted text on the flipbook canvas.
- **Behavior**: Appears when Quester returns steps; contains highlight text snippet and nav controls.
- **Autoplay Progress**: Countdown bar between auto-advancing steps.

### Document Navigation Sheet
- **Layout**: Slide-out panel triggered from toolbar, containing two tabs: Table of Contents (outline tree) and Page Thumbnails.
- **Tab selection**: Automatically prefers Contents tab when outline exists, otherwise Thumbnails.

### Recording Modal
- **Layout**: Centered dialog showing playback of the recorded canvas loop video.
- **Controls**: Close to dismiss; resets recording state for a new capture.

### Fullscreen Drop Overlay
- **Layout**: Full-viewport overlay triggered when a file is dragged onto the app while in full-screen mode.
- **Content**: Dashed border with "Drop PDF anywhere" prompt, consistent with drop-zone styling.

## Do's and Don'ts

### Do
- Use `font-heading` (serif) for panel titles and main headers.
- Align elements perfectly to the horizontal and vertical grids.
- Keep generous spacing between control blocks (e.g., `space-y-6`).
- Group options with single horizontal/vertical separator lines (`border-t`, `border-l`).

### Don't
- Never use roundness (`rounded-none` only).
- Never stack borders or use nested card panels.
- Do not use side-stripe borders or neon gradients.
- Do not crowd labels and inputs; give them breathing room.
