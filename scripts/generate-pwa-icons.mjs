import sharp from "sharp"
import { readFileSync, mkdirSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const iconsDir = join(__dirname, "..", "public", "icons")
mkdirSync(iconsDir, { recursive: true })

const logoDark = readFileSync(join(iconsDir, "logo-dark.svg"), "utf8")
const logoLight = readFileSync(join(iconsDir, "logo-light.svg"), "utf8")
const logoDarkUniversal = logoDark.replaceAll('fill="#0092B8"', 'fill="white"')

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

// Default set (universal): white logo on brand teal
for (const s of sizes) {
  await genIcon(join(iconsDir, `icon-${s}.png`), logoDarkUniversal, s, "#0092B8", fillRatio)
  console.log(`icon-${s}.png`)
}

// Light theme set: dark logo on white
for (const s of sizes) {
  await genIcon(join(iconsDir, `icon-light-${s}.png`), logoLight, s, "#FFFFFF", fillRatio)
  console.log(`icon-light-${s}.png`)
}

// Dark theme set: white logo on near-black
for (const s of sizes) {
  await genIcon(join(iconsDir, `icon-dark-${s}.png`), logoDark, s, "#090B0C", fillRatio)
  console.log(`icon-dark-${s}.png`)
}

// Maskable: white logo on teal, more padding
await genIcon(join(iconsDir, "icon-maskable.png"), logoDarkUniversal, 512, "#0092B8", maskableRatio)
console.log("icon-maskable.png")

// Apple touch icons: default universal + themed variants (180px)
await genIcon(join(iconsDir, "apple-touch-icon.png"), logoDarkUniversal, 180, "#0092B8", fillRatio)
console.log("apple-touch-icon.png")
await genIcon(join(iconsDir, "apple-touch-icon-light.png"), logoLight, 180, "#FFFFFF", fillRatio)
console.log("apple-touch-icon-light.png")
await genIcon(join(iconsDir, "apple-touch-icon-dark.png"), logoDark, 180, "#090B0C", fillRatio)
console.log("apple-touch-icon-dark.png")
