# Stratum

High-fidelity, interactive 3D document viewer featuring WebGL page-turning rendering, customization settings, and media capture.

## Key Features

- **3D Flipbook Viewer**: Interactive three-dimensional simulation of documents using Three.js / WebGL.
- **AI Assistant**: Toolbar-integrated contextual assistant powered by Gemini for document interrogation.
- **Customization Settings**: Controls for Cover Color, Sheets Color, Spine Binding, and Mockup Mode camera adjustments.
- **Sound Effects**: Audio feedback simulating physical page-turning sheets.
- **Capture**: Automated canvas recording to produce WebM/MP4 video files from WebGL animations.
- **Document Navigation**: Interactive sidebar displaying parsed outline structure and dynamic thumbnail previews.

## Tech Stack

- **Framework**: React Router v7, React, TypeScript
- **3D Rendering**: Three.js (WebGL)
- **Styling**: Tailwind CSS v4, shadcn/ui components
- **Database**: Dexie.js (IndexedDB) for local viewer progress storage
- **AI Integrations**: Gemini API Client

## Getting Started

### Prerequisites

Node.js (v18+) is required.

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run development server:
   ```bash
   npm run dev
   ```

3. Build production bundle:
   ```bash
   npm run build
   ```

4. Run tests:
   ```bash
   npm run test
   ```
