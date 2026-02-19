const fs = require('fs')
const path = require('path')

async function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(ent => {
    const res = path.join(dir, ent.name)
    return ent.isDirectory() ? walk(res) : res
  })
}

function ensureImport(content) {
  if (/OptimizedImage/.test(content)) return content
  const importLine = "import OptimizedImage from '@/components/ui/OptimizedImage'\n"
  return importLine + content
}

async function getImageSize(rootDir, src) {
  // Resolve src paths that start with / or ./ to project files
  try {
    const sharp = (() => {
      try { return require('sharp') } catch (e) { return null }
    })()
    if (!sharp) return null // gracefully skip if sharp not available

    let p = src
    if (p.startsWith('/')) p = path.join(rootDir, p)
    else p = path.resolve(rootDir, p)

    if (!fs.existsSync(p)) return null
    const meta = await sharp(p).metadata()
    if (meta && meta.width && meta.height) return { width: meta.width, height: meta.height }
    return null
  } catch (e) {
    // Silently skip on error (file may not exist yet, or sharp had issues)
    return null
  }
}

async function replaceImgs(file) {
  let src = fs.readFileSync(file, 'utf8')
  if (!src.includes('<img')) return false

  const root = path.resolve(__dirname, '..')

  // Replace self-closing and normal img tags
  const replaced = await src.replace(/<img([^>]*)\/>/g, (match, inner) => {
    // extract attributes
    const attrs = {}
    inner.replace(/(\w+)=(\"([^\"]*)\"|\'([^\']*)\')/g, (_, k, __, v1, v2) => {
      attrs[k] = v1 || v2 || ''
    })

    // class -> className
    if (attrs.class) attrs.className = attrs.class, delete attrs.class

    const srcAttr = attrs.src || attrs.srcset || ''
    const altAttr = attrs.alt ? `alt={${JSON.stringify(attrs.alt)}}` : 'alt=""'

    // Build props string
    let props = ''
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'src') continue
      // keep string literal props
      props += ` ${k}={${JSON.stringify(v)}}`
    }

    // Try to get width/height via sharp (async not supported in replace callback easily), so we won't await here
    // Instead, leave width/height blank for post-processing: use a marker
    const srcValue = (attrs.src || '').trim().replace(/^\"|\"$/g, '').replace(/^\'|\'$/g, '')
    if (!srcValue) return match

    const widthHeightMarker = `__WIDTHHEIGHT__:${srcValue}`

    return `<OptimizedImage src={${JSON.stringify(srcValue)}} ${altAttr}${props} ${widthHeightMarker} />`
  })

  if (replaced === src) return false

  // Now post-process markers asynchronously to inject width/height
  const markerRegex = /__WIDTHHEIGHT__:(.*?)\s*\/?>/g
  let final = replaced
  const markers = Array.from(final.matchAll(/__WIDTHHEIGHT__:(.*?)\s*\/?>/g)).map(m => m[1])
  for (const srcValue of markers) {
    const size = await getImageSize(root, srcValue)
    const replacement = size ? `width={${size.width}} height={${size.height}}` : ''
    final = final.replace(`__WIDTHHEIGHT__:${srcValue}`, replacement)
  }

  final = ensureImport(final)
  fs.writeFileSync(file, final, 'utf8')
  return true
}

async function main() {
  // Check if sharp is available for width/height injection
  const sharp = (() => {
    try { return require('sharp') } catch (e) { return null }
  })()

  const root = path.resolve(__dirname, '..')
  const appDir = path.join(root, 'app')
  const files = (await walk(appDir)).filter(f => /\.(tsx|jsx|ts|js)$/.test(f))
  const changed = []
  for (const f of files) {
    try {
      if (await replaceImgs(f)) changed.push(f)
    } catch (e) {
      console.error('Error processing', f, e)
    }
  }
  console.log('Replaced images in', changed.length, 'files')
  if (changed.length) console.log(changed.join('\n'))
  
  if (!sharp) {
    console.warn('\nNOTE: `sharp` is not installed. Width/height attributes were not automatically injected.')
    console.warn('Install sharp and re-run for automatic width/height: `npm install sharp --save-optional && node ./app/tools/replace-imgs.js`')
  }
}

main()
