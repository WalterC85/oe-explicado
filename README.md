# OE explicado

A web page that explains the Portuguese State Budget (Orçamento do Estado) to citizens in plain Portuguese: the measures by area and sub-area, 2026 vs 2027, with a link to the source of each one.

- **2026:** Lei n.º 73-A/2025 (final law)
- **2027:** Proposta de Lei n.º 110/XVII (Government proposal). Parliament's amendments are marked "Só imprensa" until the final law is published.

Live site: https://walterc85.github.io/oe-explicado/


## Run locally

Requires Node 20+ and Python 3. `pdftotext`/`pdfinfo` (poppler) are only needed to re-extract the PDFs.

```bash
python3 scripts/build_app_data.py   # validates data/, writes app/src/generated/data.json, copies PDFs to app/public/fontes/
npm --prefix app install
npm --prefix app run dev            # http://localhost:5173
```

Production build: `npm --prefix app run build` (static files in `app/dist/`, relative paths, works on any static host).

## Layout

| Path | What |
|---|---|
| `sources/` | Official budget PDFs |
| `data/measures.json`, `data/taxonomy.json` | Hand-curated measures and the area / sub-area / profile taxonomy (edit these) |
| `data/site.json` | Last-updated date, search-engine switch, public URL, page description, methodology texts |
| `data/key_figures.json` | Hand-checked figures used by the charts |
| `data/*_articles.json`, `data/*_fulltext.txt` | Text extracted from the PDFs (`scripts/extract_articles.py`) |
| `data/ffd_municipios.json`, `data/geo/` | Per-municipality decentralisation fund (from the PDF annexes) and simplified official boundaries (CAOP 2025, DGT) for the map |
| `scripts/extract_ffd.py`, `scripts/build_geo.py` | Build the two map files above |
| `scripts/build_app_data.py` | Builds the app's data bundle and checks every article reference |
| `scripts/build_og_image.cjs` | Renders the social preview image `app/public/og-image.png` |
| `app/` | Vite + React + TypeScript front end |
| `.github/workflows/pages.yml` | Builds the site and publishes it to GitHub Pages on every push to `main` (runs only in the public repo) |

## Licence

- **Code** (scripts, app): [MIT](LICENSE).
- **Texts and data written for this project** (measure summaries, taxonomy, key figures, site texts): [CC BY 4.0](LICENSE-CONTENT.md). Reuse is allowed with credit.
- **Not covered:** the official budget PDFs in `sources/` (public legislative texts), the municipal boundaries (CAOP 2025, Direção-Geral do Território, CC BY 4.0: "Informação geográfica cedida pela Direção-Geral do Território") and the linked press articles, which keep their own terms.
