"""Build the app's data bundle from the hand-curated sources in data/.

Usage: python3 scripts/build_app_data.py

Reads data/taxonomy.json, data/measures.json, data/key_figures.json, data/site.json and the extracted
articles, then:
  - validates area, sub-area, profile and stage ids
  - resolves each article reference to its PDF page and official title
  - prints every (measure -> article title) pair so wrong references are easy to spot
  - builds chart datasets from key_figures.json (numbers are never retyped)
  - writes app/src/generated/data.json and copies the source PDFs to app/public/fontes/
"""
import json, shutil, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
APP = ROOT / "app"

DOCS = {
    "oe2026": {"articles": "oe2026_law_articles.json", "pdf": "OE2026_Lei_73-A_2025_final.pdf",
               "label": "Lei n.º 73-A/2025 (OE2026)"},
    "oe2027": {"articles": "oe2027_proposal_articles.json", "pdf": "OE2027_PPL_110-XVII_proposal.pdf",
               "label": "Proposta de Lei n.º 110/XVII (OE2027)"},
}


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def default_doc(entry):
    if entry["y"] == 2026:
        return "oe2026"
    if entry["stage"] == "proposta":
        return "oe2027"
    return None


def key_figure(items, name):
    for it in items:
        if it["item"] == name:
            return it
    sys.exit(f"key_figures.json has no item {name!r}")


def build_charts(kf):
    items = kf["items"]
    m = 1_000_000

    def pair(name, idx=None):
        it = key_figure(items, name)
        a, b = it["2026"]["value"], it["2027_proposal"]["value"]
        if idx is not None:
            a, b = a[idx], b[idx]
        return {"v2026": round(a / m, 3), "v2027": round(b / m, 3),
                "art2026": it["2026"]["art"], "art2027": it["2027_proposal"]["art"]}

    autarquias = [
        {"label": "Municípios (FEF)", **pair("FEF municipal general grant (EUR)")},
        {"label": "Descentralização", **pair("Decentralisation fund total (EUR)")},
        {"label": "Freguesias", **pair("Parish general grant (EUR)")},
        {"label": "Fundo Social Municipal", **pair("Fundo Social Municipal (EUR)")},
        {"label": "Açores", **pair("Transfers to Azores / Madeira (EUR)", 0)},
        {"label": "Madeira", **pair("Transfers to Azores / Madeira (EUR)", 1)},
    ]
    irs = key_figure(items, "IRS full 2027 rate table (%)")
    debt = key_figure(items, "Max net increase in direct debt (EUR)")
    vat_ss = key_figure(items, "VAT transferred to Social Security (EUR)")
    exempt = key_figure(items, "Minimo de existencia (EUR/year, tax-free income)")
    return {
        "autarquias": autarquias,
        "irs2027": {"rates": irs["2027_proposal"]["value"], "art": irs["2027_proposal"]["art"]},
        "kpis": {
            "divida": {"v2026": debt["2026"]["value"], "v2027": debt["2027_proposal"]["value"],
                       "art2026": debt["2026"]["art"], "art2027": debt["2027_proposal"]["art"]},
            "ivaSS": {"v2026": vat_ss["2026"]["value"], "v2027": vat_ss["2027_proposal"]["value"],
                      "art2026": vat_ss["2026"]["art"], "art2027": vat_ss["2027_proposal"]["art"]},
            "minimo": {"v2026": exempt["2026"]["value"], "v2027": exempt["2027_proposal"]["value"],
                       "art2026": exempt["2026"]["art"], "art2027": exempt["2027_proposal"]["art"]},
        },
    }


def check_site(site, errors):
    try:
        date.fromisoformat(site["lastUpdated"])
    except ValueError:
        errors.append(f"site.json: lastUpdated {site['lastUpdated']!r} is not an ISO date (YYYY-MM-DD)")
    if not isinstance(site["allowIndexing"], bool):
        errors.append("site.json: allowIndexing must be true or false")
    if not site["siteUrl"]:
        print("WARNING: site.json siteUrl is empty", file=sys.stderr)
    elif not site["siteUrl"].startswith("https://"):
        errors.append("site.json: siteUrl must start with https://")
    for item in site["metodologia"]:
        if not item.get("title") or not item.get("text"):
            errors.append("site.json: every metodologia item needs a title and a text")


def main():
    tax = load("taxonomy.json")
    site = load("site.json")
    src = load("measures.json")
    kf = load("key_figures.json")
    arts = {k: {a["number"]: a for a in load(v["articles"])["articles"]} for k, v in DOCS.items()}

    macros = {m["id"]: {s["id"] for s in m["subs"]} for m in tax["macros"]}
    profiles = {p["id"] for p in tax["profiles"]}
    stages = {s["id"] for s in tax["stages"]}
    errors, ids = [], set()
    check_site(site, errors)

    for m in src["measures"]:
        mid = m["id"]
        if mid in ids:
            errors.append(f"{mid}: duplicate id")
        ids.add(mid)
        if m["macro"] not in macros:
            errors.append(f"{mid}: unknown macro {m['macro']}")
        elif m["sub"] not in macros[m["macro"]]:
            errors.append(f"{mid}: sub {m['sub']} not in macro {m['macro']}")
        for p in m["profiles"]:
            if p not in profiles:
                errors.append(f"{mid}: unknown profile {p}")
        for e in m["entries"]:
            if e["stage"] not in stages:
                errors.append(f"{mid}: unknown stage {e['stage']}")
            if "art" not in e:
                continue
            doc = e.get("doc") or default_doc(e)
            if not doc:
                errors.append(f"{mid}: entry {e['y']}/{e['stage']} has art but no doc")
                continue
            a = arts[doc].get(e["art"])
            if not a:
                errors.append(f"{mid}: {doc} has no article {e['art']}")
                continue
            e["doc"] = doc
            e["page"] = a["page"]
            e["artTitle"] = a["title"]
            print(f"  {mid:28s} {doc} art.{e['art']:<4} p.{a['page']:<4} {a['title']}")

    if errors:
        print("\nERRORS:\n  " + "\n  ".join(errors))
        sys.exit(1)

    out = {
        "site": {k: v for k, v in site.items() if k != "note"},
        "taxonomy": tax,
        "measures": src["measures"],
        "foraDoOrcamento": src["fora_do_orcamento"],
        "fontesImprensa": src["fontes_imprensa"],
        "docs": {k: {"label": v["label"], "pdf": f"fontes/{v['pdf']}"} for k, v in DOCS.items()},
        "charts": build_charts(kf),
        "counts": {"artigos2026": len(arts["oe2026"]), "artigos2027": len(arts["oe2027"]), "alteracoes2027": 343},
    }
    geo = json.loads((DATA / "geo" / "municipios_continente.json").read_text(encoding="utf-8"))
    out["mapaFonte"] = geo["source"]
    gen = APP / "src" / "generated"
    gen.mkdir(parents=True, exist_ok=True)
    (gen / "data.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    # Municipal map data: per-municipality FFD figures (extract_ffd.py) + boundaries (build_geo.py)
    ffd = load("ffd_municipios.json")
    by_key = {m["key"]: m for m in ffd["municipios"]}
    missing = [m["name"] for m in geo["municipios"] if m["key"] not in by_key]
    if missing:
        sys.exit(f"map municipalities without budget data: {missing}")
    mapa = {"viewBox": geo["viewBox"], "source": ffd["source"], "geoSource": geo["source"],
            "municipios": [{**{k: g[k] for k in ("name", "distrito", "nuts3", "d")},
                            "y2026": by_key[g["key"]]["y2026"], "y2027": by_key[g["key"]]["y2027"]}
                           for g in geo["municipios"]]}
    (gen / "mapa.json").write_text(json.dumps(mapa, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"map: {len(mapa['municipios'])} municipalities -> {gen / 'mapa.json'}")

    if not site["allowIndexing"]:
        print("search engines: page marked noindex (site.json allowIndexing = false)")

    pub = APP / "public" / "fontes"
    pub.mkdir(parents=True, exist_ok=True)
    for v in DOCS.values():
        dst = pub / v["pdf"]
        if not dst.exists():
            shutil.copyfile(ROOT / "sources" / v["pdf"], dst)
    print(f"\nOK: {len(src['measures'])} measures -> {gen / 'data.json'}")


if __name__ == "__main__":
    main()
