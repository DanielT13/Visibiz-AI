const fs = require('fs')
const path = require('path')

// Simple CLI arg parsing (no deps)
function getArg(name, def) {
  const prefix = `--${name}=`
  const found = process.argv.find(a => a.startsWith(prefix))
  if (found) return found.slice(prefix.length)
  return def
}

async function main() {
  const sharp = (() => {
    try { return require('sharp') } catch (e) { return null }
  })()

  const srcDir = path.resolve(__dirname, '..', getArg('src', 'assets/images'))
  const outDir = path.resolve(__dirname, '..', getArg('out', 'public/images/optimized'))
  const width = parseInt(getArg('width', '1600'), 10)
  const quality = parseInt(getArg('quality', '80'), 10)

  if (!fs.existsSync(srcDir)) {
    console.error('Source images directory not found:', srcDir)
    process.exit(0)
  }

  fs.mkdirSync(outDir, { recursive: true })

  // Walk source dir recursively
  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    let results = []
    for (const e of entries) {
      const full = path.join(dir, e.name)
      if (e.isDirectory()) results = results.concat(walk(full))
      else results.push(full)
    }
    return results
  }

  const allFiles = walk(srcDir)
  const images = allFiles.filter(f => /\.(jpe?g|png|svg)$/i.test(f))
  if (!images.length) {
    console.log('No images found in', srcDir)
    process.exit(0)
  }

  if (!sharp) {
    console.warn('`sharp` not found — conversion to WebP/AVIF will be skipped. Files will be copied to the output folder.\\nInstall sharp locally and re-run for conversions: `npm install sharp --save-optional`')
  } else {
    console.log('Using `sharp` for conversions — width=' + width + ', quality=' + quality)
  }

  for (const input of images) {
    const rel = path.relative(srcDir, input)
    const parsed = path.parse(rel)
    const outSubDir = path.join(outDir, parsed.dir)
    fs.mkdirSync(outSubDir, { recursive: true })

    const base = parsed.name
    const outWebP = path.join(outSubDir, base + '.webp')
    const outAvif = path.join(outSubDir, base + '.avif')
    const outSvg = path.join(outSubDir, parsed.base)
    const outOrig = path.join(outSubDir, parsed.base)

    console.log('Processing', rel)
    try {
      if (/\.svg$/i.test(input)) {
        fs.copyFileSync(input, outSvg)
        console.log('Copied SVG', outSvg)
        continue
      }

      if (!sharp) {
        // Fallback: copy original raster image to output
        fs.copyFileSync(input, outOrig)
        console.log('Copied (no sharp) raster image', outOrig)
        continue
      }

      // With sharp available, write WebP and AVIF resized versions
      await sharp(input).resize({ width }).withMetadata().webp({ quality }).toFile(outWebP)
      await sharp(input).resize({ width }).withMetadata().avif({ quality }).toFile(outAvif)
      console.log('Written', path.relative(outDir, outWebP), path.relative(outDir, outAvif))
    } catch (err) {
      console.error('Error processing', rel, err.message || err)
    }
  }
  console.log('Done. Optimized files are in', outDir)
}

main()
