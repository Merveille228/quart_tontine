import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const notebook = `
  <rect x="156" y="96" width="200" height="320" rx="18" fill="#F3EEE6"/>
  <path d="M196 176h120M196 228h120M196 280h84" stroke="#1B1714" stroke-width="16" stroke-linecap="square"/>
  <rect x="292" y="312" width="52" height="52" fill="#1B1714"/>
`

function svg(maskable) {
  const backdrop = maskable
    ? `<rect width="512" height="512" fill="#B8431F"/>`
    : `<rect width="512" height="512" rx="96" fill="#B8431F"/>`
  const motif = maskable
    ? `<g transform="translate(256 256) scale(0.68) translate(-256 -256)">${notebook}</g>`
    : notebook
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${backdrop}${motif}</svg>`
}

await mkdir('public/icons', { recursive: true })

const jobs = [
  ['public/icons/icon-192.png', 192, false],
  ['public/icons/icon-512.png', 512, false],
  ['public/icons/icon-maskable-192.png', 192, true],
  ['public/icons/icon-maskable-512.png', 512, true],
]

for (const [file, size, maskable] of jobs) {
  await sharp(Buffer.from(svg(maskable))).resize(size, size).png().toFile(file)
}
