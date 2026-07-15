export const RECORDING_TIMINGS = {
  FLIP_STEP_MS: 200,
  FORWARD_FLIP_END: 2000,
  PAUSE_END: 3000,
  NEXT_FLIP_END: 4000,
  GO_TO_END: 5000,
  REWIND_END: 7000,
  GO_TO_START: 8000,
  PHASE_DURATION: 10000,
}

export function selectBestMimeType(): string {
  const mimeTypes = [
    'video/mp4; codecs="avc1.42E01E"',
    "video/webm; codecs=vp9",
    "video/webm",
  ]

  for (const mime of mimeTypes) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime
    }
  }
  return ""
}

export function swapGroundForRecording(
  ground: {
    material: unknown
    shadowMaterial: unknown
    oldMaterial: unknown
  },
  backgroundColor: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- THREE is a complex re-export from three.js
  THREE: any,
): void {
  if (!THREE || !ground.material || !ground.oldMaterial) return

  ground.shadowMaterial = ground.material
  ground.material = ground.oldMaterial
  if (
    Array.isArray(ground.material) &&
    ground.material[4] &&
    "color" in ground.material[4]
  ) {
    const mats = ground.material as { color: unknown }[]
    mats[4].color = new (THREE as unknown as { Color: new (c: string) => unknown }).Color(backgroundColor)
  }
}

export function restoreGroundMaterial(
  ground: { material: unknown; shadowMaterial: unknown },
  oldMaterial: unknown,
  oldShadowMaterial: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- THREE is a complex re-export from three.js
  THREE: any,
): void {
  if (!THREE) return
  ground.material = oldMaterial
  ground.shadowMaterial = oldShadowMaterial
}
