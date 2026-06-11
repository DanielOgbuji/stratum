# Stratum 3D Flipbook Viewer

A high-fidelity, interactive 3D document viewer optimized for the Stratum brand, featuring real-time WebGL rendering, custom customization options, state persistence, and media capture.

## Language

### Core Viewer

**Flipbook**:
The three-dimensional, realistic page-turning representation of a document loaded into WebGL space.
_Avoid_: Book, document view, PDF reader.

**Viewer Progress**:
The persisted state of a document, tracking the last viewed page using a unique cryptographic fingerprint.
_Avoid_: Page history, position tracking, file offset.

**Mockup Mode**:
A specialized rendering state of the flipbook exposing camera angles, scene rotations, and custom page bend controls for capturing static promotional frames.
_Avoid_: Camera editor, page adjuster.

### Layout & Binding

**Cover Color**:
The outer texture color of the 3D book covers, adjustable dynamically.
_Avoid_: Page color, border color.

**Sheets Color**:
The color applied to the thickness representation of the inside paper pages.
_Avoid_: Page background, paper tint.

**Spine Binding**:
The spine styling options (such as spirals or spiral colors) that render bindings on the center seam of the flipbook.
_Avoid_: Spiral rings, center bar.

### Capture & Navigation

**Recording Canvas**:
The automated process of capturing WebGL animation frames directly from the canvas buffer to compile an MP4 or WebM video asset.
_Avoid_: Screen capture, video recorder.

**Document Navigation**:
The interactive side panel containing the parsed document table of contents (outline) and rendering-controlled thumbnail previews.
_Avoid_: Thumbnail grid, outline list.

### AI & Sound

**AI Assistant (Quester)**:
The toolbar-integrated contextual assistant powered by Gemini for document interrogation and page highlight navigation. Internally code-named Quester. Supports chat, text-to-speech, speech-to-text, semantic page search, and math-aware (LaTeX) responses.
_Avoid_: Chat widget, chat bot, prompt panel.

**Stepper**:
A step-by-step guided navigation mode that auto-turns pages and speaks explanations for each highlight. Supports manual advance, autoplay with progress bar, and exit. Steps are returned by Quester as structured JSON with page number, highlight text, and explanation.
_Avoid_: Autoplay mode, page guide, tutorial.

**Sound Effects**:
The optional audio feedback system simulating realistic physical page turns.
_Avoid_: Page sounds, audio feedback.

### Session & Storage

**Viewer Session**:
The persisted configuration state (cover color, sheets color, 3D mode, padding, zoom, etc.) and the last opened document file, stored in IndexedDB via Dexie. Restored automatically on app load.
_Avoid_: App state, preferences, config.

**Chat Session**:
A named conversation within a document, containing user and AI messages, persisted to IndexedDB. Supports create, switch, rename, and delete. Multiple sessions per document.
_Avoid_: Conversation history, chat log.

## Example Dialogue

**Developer**: "Should the **Viewer Progress** be synced to the cloud, or is local storage enough?"
**Domain Expert**: "A local database is perfect. When a user drops a document to create the **Flipbook**, it should immediately restore their last page using the document's fingerprint."
**Developer**: "Understood. And during **Recording Canvas**, do we want to hide the **Document Navigation** panel?"
**Domain Expert**: "Yes, we only want the clean **Flipbook** rendering in the video, with custom **Cover Color** and **Sheets Color** visible."
