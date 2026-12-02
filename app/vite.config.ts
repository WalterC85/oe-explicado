import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

interface Site { title: string; description: string; siteUrl: string; allowIndexing: boolean }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * Fills the page title, description, robots and social preview tags from data/site.json.
 * Crawlers need an absolute og:image URL, so it (and the canonical link) is only written once siteUrl is set.
 */
function siteMeta(): Plugin {
  return {
    name: 'site-meta',
    transformIndexHtml(html) {
      const site = JSON.parse(readFileSync(new URL('../data/site.json', import.meta.url), 'utf-8')) as Site
      const base = site.siteUrl.replace(/\/?$/, '/')
      const tags = [
        ...(site.allowIndexing ? [] : ['<meta name="robots" content="noindex, nofollow" />']),
        `<meta name="description" content="${esc(site.description)}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:locale" content="pt_PT" />`,
        `<meta property="og:title" content="${esc(site.title)}" />`,
        `<meta property="og:description" content="${esc(site.description)}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
      ]
      if (site.siteUrl) {
        tags.push(
          `<link rel="canonical" href="${esc(base)}" />`,
          `<meta property="og:url" content="${esc(base)}" />`,
          `<meta property="og:image" content="${esc(base)}og-image.png" />`,
          `<meta property="og:image:width" content="1200" />`,
          `<meta property="og:image:height" content="630" />`,
          `<meta property="og:image:alt" content="${esc(site.title)}" />`,
        )
      }
      return html
        .replace(/<title>.*<\/title>/, `<title>${esc(site.title)}</title>\n    ${tags.join('\n    ')}`)
    },
  }
}

// base './' so the built site works from any static host path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react(), siteMeta()],
})
