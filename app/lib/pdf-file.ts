export function isPdfFile(file: File) {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  )
}

export function getFirstPdfFile(files: FileList | null | undefined) {
  const file = files?.[0]

  if (!file || !isPdfFile(file)) {
    return null
  }

  return file
}
