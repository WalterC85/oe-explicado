"""Extract articles from a Portuguese State Budget PDF into JSON.

Usage: python extract_articles.py <input.pdf> <output.json> <budget_year> <status>

Splits the text into top-level articles ("Artigo N.º"), keeping only articles whose
number follows the previous one in sequence. This skips the articles quoted inside
amendments to other codes (e.g. «Artigo 68.º» of the IRS code). Records the PDF page
where each article starts, and removes the headers/footers of the Portal das Finanças
copy.
"""
import json, re, subprocess, sys

NOISE = re.compile(
    r"^(APOIO AO CUMPRIMENTO|DocBaseV/\d+|DIREÇÃO DE SERVIÇOS DE COMUNICAÇÃO.*|CUMPRIMENTO|"
    r"PRESIDÊNCIA DO CONSELHO DE MINISTROS|\d+ / \d+|\d+|Classificação:.*|Segurança: P.*|Processo:)$"
)
ART = re.compile(r"^Artigo (\d+)\.º\s*$")


def pages(pdf):
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
    for p in range(1, n + 1):
        txt = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), pdf, "-"], capture_output=True, text=True).stdout
        yield p, [l.rstrip() for l in txt.splitlines()]


def extract(pdf):
    articles, cur, expected = [], None, 1
    annex_started = False
    for p, lines in pages(pdf):
        for line in lines:
            s = line.strip()
            if not s or NOISE.match(s):
                continue
            m = ART.match(s)
            if m and int(m.group(1)) == expected and not annex_started:
                cur = {"number": expected, "title": None, "page": p, "lines": []}
                articles.append(cur)
                expected += 1
                continue
            if cur is None:
                continue
            if re.match(r"^(ANEXO|Anexo) I\b", s) and cur["number"] == expected - 1 and "entra em vigor" in " ".join(cur["lines"]):
                annex_started = True
                cur = None
                continue
            if cur["title"] is None:
                cur["title"] = s
            else:
                cur["lines"].append(s)
    for a in articles:
        a["text"] = "\n".join(a.pop("lines"))
    return articles


if __name__ == "__main__":
    pdf, out, year, status = sys.argv[1:5]
    arts = extract(pdf)
    json.dump({"budget_year": int(year), "status": status, "source_pdf": pdf, "articles": arts},
              open(out, "w"), ensure_ascii=False, indent=1)
    print(f"{len(arts)} articles -> {out}")
