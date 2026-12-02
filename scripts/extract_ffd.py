"""Extract the per-municipality Fundo de Financiamento da Descentralização (FFD) tables.

Usage: python3 scripts/extract_ffd.py

Reads the annex tables "Mapa - Fundo de Financiamento de Descentralização" from both PDFs
(lei 2026 art. 110, proposta 2027 art. 89) with `pdftotext -layout`, assigns each number to
its column by horizontal position (the 2026 table leaves empty cells blank instead of 0),
and checks that Saúde + Educação + Cultura + Ação Social = Total on every row.
Writes data/ffd_municipios.json. Exits with an error listing any row that does not add up.
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = {
    2026: ("OE2026_Lei_73-A_2025_final.pdf", 110),
    2027: ("OE2027_PPL_110-XVII_proposal.pdf", 89),
}
COLS = ["saude", "educacao", "cultura", "acao_social", "total"]
NUM = re.compile(r"\d{1,3}(?: \d{3})*")
NOISE = re.compile(r"DocBaseV|APOIO AO|CUMPRIMENTO|DIREÇÃO DE SERVIÇOS|PRESIDÊNCIA|Classificação|Segurança:|Processo:|^\d+ / \d+$|^\(euros\)$|Expandir")


def key(name):
    """Comparable municipality key: no accents, lower case, single spaces."""
    s = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s.replace("–", "-")).strip()


def pages(pdf):
    out = subprocess.run(["pdftotext", "-layout", str(ROOT / "sources" / pdf), "-"], capture_output=True, text=True, check=True).stdout
    return out.split("\f")


def header_centres(lines, i):
    """Column centres from the header row (and the 'Ação' line above it in the 2026 layout)."""
    h = lines[i]
    c = {}
    for col, word in [("saude", "Saúde"), ("educacao", "Educação"), ("cultura", "Cultura"), ("total", "Total")]:
        p = h.find(word)
        c[col] = p + len(word) / 2
    p = h.find("Ação")
    if p < 0:
        for j in range(max(0, i - 3), i):
            if "Ação" in lines[j]:
                p = lines[j].find("Ação")
    c["acao_social"] = p + 2 if p >= 0 else (c["cultura"] + c["total"]) / 2
    return c


def extract(year):
    pdf, art = DOCS[year]
    rows, started, done, centres, pending_name, tail = [], False, False, None, "", None
    first_page = None
    for pno, pg in enumerate(pages(pdf), start=1):
        lines = pg.splitlines()
        for i, line in enumerate(lines):
            if not started:
                if "Mapa" in line and "Fundo de Financiamento de Descentraliza" in line:
                    started, first_page = True, pno
                continue
            if done:
                break
            if "Município" in line and "Saúde" in line:
                centres = header_centres(lines, i)
                continue
            if centres is None or not line.strip():
                continue
            st = line.strip()
            if st.startswith(("Total", "Totais")) or ("Mapa" in st and "Descentraliza" not in st):
                done = True
                break
            if NOISE.search(st):
                continue
            m = NUM.search(line)
            if not m:
                # Name-only line: header words, the first part of a wrapped name (before the
                # numbers row), or the last part of one (after it).
                if st in ("Ação", "Social", "Ação Social") or len(st) > 45:
                    continue
                nxt = next((l for l in lines[i + 1:] if l.strip()), "")
                nm = NUM.search(nxt)
                next_is_named_row = bool(nm and nxt[: nm.start()].strip())
                if tail is None and next_is_named_row and rows:
                    tail = rows[-1]  # 2026 style: name starts on the numbers row, ends below
                if tail is not None:
                    tail["name"] = f"{tail['name']} {st}"
                    tail = None
                else:
                    pending_name = (pending_name + " " + st).strip()
                continue
            wrapped = not line[: m.start()].strip()
            if wrapped and len(NUM.findall(line)) < 4:
                continue  # page number, not a table row
            name = (pending_name + " " + line[: m.start()].strip()).strip()
            pending_name = ""
            vals = dict.fromkeys(COLS, 0)
            for n in NUM.finditer(line):
                mid = (n.start() + n.end()) / 2
                col = min(COLS, key=lambda c: abs(centres[c] - mid))
                vals[col] = int(n.group().replace(" ", ""))
            row = {"name": name, **vals}
            rows.append(row)
            tail = row if wrapped else None
            continue
        if done:
            break
    return rows, art, first_page


def main():
    out, bad = {}, []
    for year in DOCS:
        rows, art, page = extract(year)
        for r in rows:
            s = r["saude"] + r["educacao"] + r["cultura"] + r["acao_social"]
            if s != r["total"]:
                bad.append(f"{year} {r['name']}: parts {s} != total {r['total']}")
        out[year] = {"art": art, "page": page, "rows": rows}
        print(f"{year}: {len(rows)} municipalities, total {sum(r['total'] for r in rows):,} €")

    k26 = {key(r["name"]): r for r in out[2026]["rows"]}
    k27 = {key(r["name"]): r for r in out[2027]["rows"]}
    only26, only27 = sorted(set(k26) - set(k27)), sorted(set(k27) - set(k26))
    if only26 or only27:
        bad.append(f"names only in 2026: {only26}; only in 2027: {only27}")
    if bad:
        print("PROBLEMS:\n  " + "\n  ".join(bad))
        sys.exit(1)

    merged = []
    for k in sorted(k26):
        a, b = k26[k], k27[k]
        merged.append({"key": k, "name": re.sub(r"\s+", " ", a["name"]),
                       "y2026": {c: a[c] for c in COLS}, "y2027": {c: b[c] for c in COLS}})
    res = {"note": "Fundo de Financiamento da Descentralização per municipality, euros. Extracted by scripts/extract_ffd.py; every row checked (parts = total).",
           "source": {"2026": {"doc": "oe2026", "art": out[2026]["art"], "page": out[2026]["page"]}, "2027": {"doc": "oe2027", "art": out[2027]["art"], "page": out[2027]["page"]}},
           "municipios": merged}
    (ROOT / "data" / "ffd_municipios.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"OK: {len(merged)} municipalities -> data/ffd_municipios.json")


if __name__ == "__main__":
    main()
