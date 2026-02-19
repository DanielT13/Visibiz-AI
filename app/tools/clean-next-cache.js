const fs = require('fs')
const path = require('path')

function removePath(targetPath) {
  if (!fs.existsSync(targetPath)) return
  fs.rmSync(targetPath, { recursive: true, force: true })
  console.log(`[clean-next-cache] removed: ${targetPath}`)
}

function main() {
  const root = process.cwd()
  const pathsToRemove = [
    path.join(root, '.next'),
    path.join(root, 'tsconfig.tsbuildinfo'),
  ]

  pathsToRemove.forEach(removePath)
  console.log('[clean-next-cache] done')
}

main()
