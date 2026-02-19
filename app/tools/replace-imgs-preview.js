const fs = require('fs')
const path = require('path')

function walk(dir) {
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

function replaceImgsContent(src) {
  if (!src.includes('<img')) return null

  const replaced = src.replace(/<img([^>]*)\/>/g, (match, inner) => {
    const attrs = {}
    inner.replace(/(\w+)=(\"([^\"]*)\"|\'([^\']*)\')/g, (_, k, __, v1, v2) => {
      attrs[k] = v1 || v2 || ''
    })
    if (attrs.class) attrs.className = attrs.class, delete attrs.class
    const alt = attrs.alt ? `alt={${JSON.stringify(attrs.alt)}}` : 'alt=""'
    let props = ''
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'src') continue
      props += ` ${k}={${JSON.stringify(v)}}`
    }
    const srcValue = (attrs.src || '').trim().replace(/^\"|\"$/g, '').replace(/^\'|\'$/g, '')
    if (!srcValue) return match
    return `<OptimizedImage src={${JSON.stringify(srcValue)}} ${alt}${props} />`
  })

  if (replaced === src) return null
  return ensureImport(replaced)
}

function main() {
  const root = path.resolve(__dirname, '..')
  const appDir = path.join(root, 'app')
  const files = walk(appDir).filter(f => /\.(tsx|jsx|ts|js)$/.test(f))
  const previews = []
  for (const f of files) {
    try {
      const src = fs.readFileSync(f, 'utf8')
      const replaced = replaceImgsContent(src)
      if (replaced) {
        const previewPath = f + '.preview'
        fs.writeFileSync(previewPath, replaced, 'utf8')
        previews.push(previewPath)
      }
    } catch (e) {
      console.error('Error reading', f, e)
    }
  }
  if (!previews.length) console.log('No previews generated (no <img> tags found).')
  else {
    console.log('Previews written for', previews.length, 'files:')
    previews.forEach(p => console.log('  ', p))
  }
}

main()
