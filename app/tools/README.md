# Image Optimization Scripts

Quick reference for automating image conversion and JSX replacement.

## Scripts

### `convert-images.js`
Converts and copies images recursively from `assets/images/` to `public/images/optimized/`.

```powershell
npm run optimize-images
```

**CLI options:**
```powershell
node .\app\tools\convert-images.js --src=assets/images --out=public/images/optimized --width=1600 --quality=80
```

**Behavior:**
- ✅ With `sharp`: JPG/PNG → WebP + AVIF (1600px width, quality 80)
- ✅ Without `sharp`: Copies files as-is (no conversion)
- ✅ SVGs: Always copied without conversion

### `replace-imgs.js`
Replaces all `<img>` tags in TSX/JSX files with `<OptimizedImage>` components.

```powershell
npm run replace-imgs
```

**Features:**
- Converts `class` → `className`
- Preserves existing attributes (alt, title, data-*, etc.)
- Attempts to inject `width`/`height` from image metadata (if `sharp` available)
- Adds import statement if missing

### `replace-imgs-preview.js`
Non-destructive preview of replacements (generates `.preview` files for review).

```powershell
npm run replace-imgs-preview
```

## Complete Workflow

```powershell
# 1. Install optional sharp for conversions
npm install sharp --save-optional

# 2. Place images in assets/images/ (create if needed)

# 3. Convert to optimized formats
npm run optimize-images

# 4. Preview JSX replacements
npm run replace-imgs-preview

# 5. Review .preview files next to source files, then apply
npm run replace-imgs

# 6. Build and test
npm run build
npm run start
```

## Notes

- **sharp is optional.** Scripts gracefully fall back to copying files if not installed.
- **Review `.preview` files** before applying replacements—they show exactly what will change.
- **Width/height injection** requires `sharp`. Without it, you'll need to add dimensions manually or let Next.js IntelliSense assist.
- **Subdirectories** in `assets/images/` are preserved in `public/images/optimized/`.

See [IMAGE_WORKFLOW.md](IMAGE_WORKFLOW.md) for detailed step-by-step instructions.
