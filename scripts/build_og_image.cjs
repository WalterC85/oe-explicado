// Renders the social preview image (1200x630) to app/public/og-image.png.
// Usage: node scripts/build_og_image.cjs   (needs Playwright with Chromium; no network access)
// Text comes from data/site.json. Re-run when the title or the years covered change.
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const site = JSON.parse(fs.readFileSync(path.join(root, 'data', 'site.json'), 'utf-8'))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; background: #eceef4; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
         color: #17181d; padding: 48px; }
  .card { background: #fff; border-radius: 36px; height: 100%; padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between; }
  .mark { width: 88px; height: 88px; border-radius: 24px; background: linear-gradient(135deg, #a98bf5, #2a78d6); color: #fff;
          font-weight: 800; font-size: 38px; display: grid; place-items: center; letter-spacing: -1px; }
  h1 { font-size: 76px; font-weight: 800; letter-spacing: -2.5px; line-height: 1.05; }
  p { font-size: 30px; color: #5f6370; margin-top: 20px; white-space: nowrap; }
  .bars { display: flex; gap: 14px; align-items: flex-end; height: 72px; }
  .bars span { width: 26px; border-radius: 8px 8px 0 0; }
  .foot { display: flex; justify-content: space-between; align-items: flex-end; }
  .tag { font-size: 24px; color: #5a43b5; background: #ebe5fb; border-radius: 999px; padding: 10px 24px; font-weight: 600; }
</style></head><body><div class="card">
  <div class="mark">OE</div>
  <div><h1>${esc(site.title)}</h1><p>Lei do Orçamento 2026 · Proposta 2027 · em linguagem simples</p></div>
  <div class="foot">
    <span class="tag">Medidas por área · Para quem · Artigo da lei</span>
    <div class="bars" aria-hidden="true">
      <span style="height:44px;background:#2a78d6"></span><span style="height:58px;background:#eb6834"></span>
      <span style="height:72px;background:#2a78d6"></span><span style="height:52px;background:#eb6834"></span>
    </div>
  </div>
</div></body></html>`

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await page.setContent(html)
  const out = path.join(root, 'app', 'public', 'og-image.png')
  await page.screenshot({ path: out })
  await browser.close()
  console.log(`wrote ${out}`)
})()
