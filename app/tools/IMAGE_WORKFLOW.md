# Image optimization workflow

This folder contains scripts to convert and replace images for better performance.

## Step 1: Install dependencies (locally on your machine)

```powershell
cd C:\Users\User\Desktop\slm\app
npm install sharp --save-optional
```

**Optional:** `sharp` enables WebP/AVIF conversion and automatic width/height injection. If not installed, scripts will copy files and replace `<img>` tags without conversion.

## Step 2: Place your original assets

Create `assets/images/` and add your JPG/PNG/SVG files (subdirectories are preserved).

## Step 3: Convert images to optimized formats

```powershell
npm run optimize-images
```

**Output:** `public/images/optimized/...`

**Options:**
```powershell
# Custom source/output/quality:
node .\app\tools\convert-images.js --src=my-assets --out=public/images/opt --quality=75
```

- With `sharp` installed: converts JPG/PNG → WebP & AVIF (resized to 1600px, quality 80).
- Without `sharp`: copies files as-is.
- SVGs are always copied (no conversion).

## Step 4: Preview replacements (non-destructive)

```powershell
npm run replace-imgs-preview
```

This writes `.preview` files next to affected TSX/JSX files for manual review.

## Step 5: Apply replacements (destructive)

```powershell
npm run replace-imgs
```

This:
- Replaces all `<img>` tags with `<OptimizedImage>` components.
- Converts `class` → `className`.
- Attempts to inject `width`/`height` via `sharp` metadata (if installed).
- Adds the import statement if not present.

**Without `sharp`:** Width/height will not be injected. You can add them manually if needed.

## Step 6: Verify and build

```powershell
npm run build
npm run start
```

## Notes

- Always review `.preview` files before running `npm run replace-imgs`.
- The replacers preserve most attributes and handle both `<img />` and `<img></img>` forms.
- For best performance, ensure images are in `public/images/optimized/` and use the `<OptimizedImage>` component or Next.js `<Image>`.
- If you skip `sharp` installation, you can still use the optimization scripts—they will copy files without conversion. You can install `sharp` later and re-run to do actual conversions.
