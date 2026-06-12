import sharp from "sharp"
import { readFileSync, mkdirSync, unlinkSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const iconsDir = join(__dirname, "..", "public", "icons")
mkdirSync(iconsDir, { recursive: true })

const logoSvg = readFileSync(join(iconsDir, "logo-dark.svg"), "utf8")
const logoUniversal = logoSvg.replaceAll('fill="#0092B8"', 'fill="white"')

const sizes = [72, 96, 128, 144, 152, 192, 384, 512]
const fillRatio = 0.75
const maskableRatio = 0.7

async function genIcon(filePath, svg, size, bgColor, ratio) {
  const logoPx = Math.round(size * ratio)
  const logo = await sharp(Buffer.from(svg))
    .resize(logoPx, logoPx, { fit: "contain", background: bgColor })
    .toBuffer()
  const off = Math.round((size - logoPx) / 2)
  await sharp({
    create: { width: size, height: size, channels: 4, background: bgColor },
  })
    .composite([{ input: logo, top: off, left: off }])
    .png()
    .toFile(filePath)
}

async function roundCorners(filePath, size) {
  const radius = Math.round(size * 0.18)
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}">
      <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="white"/>
    </svg>`
  )
  const img = await sharp(await sharp(filePath).toBuffer())
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer()
  await sharp(img).toFile(filePath)
}

// Universal set: white logo on brand teal, rounded
for (const s of sizes) {
  const fp = join(iconsDir, `icon-${s}.png`)
  await genIcon(fp, logoUniversal, s, "#0092B8", fillRatio)
  await roundCorners(fp, s)
  console.log(`icon-${s}.png`)
}

// Maskable: white logo on teal, more padding. No rounding (OS clips to device shape).
await genIcon(join(iconsDir, "icon-maskable.png"), logoUniversal, 512, "#0092B8", maskableRatio)
console.log("icon-maskable.png")

// Apple touch icon: white logo on teal. No rounding (iOS rounds natively).
await genIcon(join(iconsDir, "apple-touch-icon.png"), logoUniversal, 180, "#0092B8", fillRatio)
console.log("apple-touch-icon.png")

// Favicon: 48px with teal bg, rounded
const faviconPath = join(iconsDir, "favicon.png")
await genIcon(faviconPath, logoDarkUniversal, 48, "#0092B8", fillRatio)
await roundCorners(faviconPath, 48)
console.log("favicon.png")

// Remove old SVG favicon
try { unlinkSync(join(iconsDir, "favicon.svg")) } catch {}
