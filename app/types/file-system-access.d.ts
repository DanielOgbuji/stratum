// File System Access API declarations for TypeScript
// Not yet fully covered by DOM lib in all TS versions.

interface FileSystemHandle {
  queryPermission(descriptor?: { mode: "read" | "readwrite" }): Promise<"granted" | "denied" | "prompt">
  requestPermission(descriptor?: { mode: "read" | "readwrite" }): Promise<"granted" | "denied" | "prompt">
}

interface FilePickerAcceptType {
  description?: string
  accept: Record<string, string | string[]>
}

interface FilePickerOptions {
  id?: string
  startIn?: FileSystemHandle | "documents" | "desktop" | "downloads" | "music" | "pictures" | "videos"
  types?: FilePickerAcceptType[]
  excludeAcceptAllOption?: boolean
}

interface Window {
  showOpenFilePicker(options?: FilePickerOptions): Promise<FileSystemFileHandle[]>
}