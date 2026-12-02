"""Simplify the official municipal boundaries into small SVG paths for the app.

Usage: python3 scripts/build_geo.py <folder with CAOP GeoJSON pages>

Input: GeoJSON pages downloaded from DGT's OGC API (CAOP 2025, Continente, collection
"municipios", CRS84 lon/lat), e.g.
  https://ogcapi.dgterritorio.gov.pt/collections/municipios/items?f=json&limit=100&offset=0|100|200
Output: data/geo/municipios_continente.json, with one pre-projected SVG path per municipality
and the key used to join it to data/ffd_municipios.json. Pure Python, no GIS libraries.

Each ring is simplified on its own (Douglas-Peucker), so neighbouring borders can differ by
a fraction of a pixel at the sizes the app draws; the map's white stroke hides this.
"""
import json, math, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIDTH = 400           # SVG units across mainland Portugal
TOL = 0.35            # simplification tolerance in SVG units (~0.5 km)
MIN_RING_AREA = 0.6   # drop islets smaller than this (SVG units²), e.g. tiny river islands


def key(name):
    s = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s.replace("–", "-")).strip()


def dp(pts, tol):
    """Douglas-Peucker on a list of (x, y)."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-12
    imax, dmax = 0, 0.0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm
        if d > dmax:
            imax, dmax = i, d
    if dmax <= tol:
        return [pts[0], pts[-1]]
    return dp(pts[: imax + 1], tol)[:-1] + dp(pts[imax:], tol)


def ring_area(pts):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]))) / 2


def main():
    folder = Path(sys.argv[1])
    feats = []
    for p in sorted(folder.glob("*.geojson")):
        feats += json.loads(p.read_text(encoding="utf-8"))["features"]

    # Equirectangular projection, x scaled by cos(mean latitude); y flipped for SVG.
    lons = [c[0] for f in feats for poly in f["geometry"]["coordinates"] for ring in poly for c in ring]
    lats = [c[1] for f in feats for poly in f["geometry"]["coordinates"] for ring in poly for c in ring]
    k = math.cos(math.radians((min(lats) + max(lats)) / 2))
    x0, x1, y0, y1 = min(lons) * k, max(lons) * k, min(lats), max(lats)
    s = WIDTH / (x1 - x0)
    height = (y1 - y0) * s
    proj = lambda lon, lat: ((lon * k - x0) * s, (y1 - lat) * s)

    out, npts = [], 0
    for f in feats:
        parts = []
        for poly in f["geometry"]["coordinates"]:
            for ri, ring in enumerate(poly):
                pts = [proj(lon, lat) for lon, lat in ring[:-1]]
                if ri == 0 and ring_area(pts) < MIN_RING_AREA and len(f["geometry"]["coordinates"]) > 1:
                    break  # skip whole islet polygon
                # A closed ring starts and ends on the same point, which Douglas-Peucker cannot
                # handle; split it at the vertex farthest from the start and simplify both halves.
                fx, fy = pts[0]
                far = max(range(len(pts)), key=lambda i: (pts[i][0] - fx) ** 2 + (pts[i][1] - fy) ** 2)
                simp = dp(pts[: far + 1], TOL)[:-1] + dp(pts[far:] + [pts[0]], TOL)[:-1]
                if len(simp) < 3:
                    continue
                npts += len(simp)
                parts.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in simp) + "Z")
        pr = f["properties"]
        out.append({"dtmn": pr["dtmn"], "name": pr["municipio"], "key": key(pr["municipio"]),
                    "distrito": pr["distrito_ilha"], "nuts3": pr["nuts3"], "d": "".join(parts)})

    out.sort(key=lambda m: m["dtmn"])
    res = {"note": "Municipal boundaries simplified from CAOP 2025 (Continente), Direção-Geral do Território, via ogcapi.dgterritorio.gov.pt. Built by scripts/build_geo.py.",
           "source": "Informação geográfica cedida pela Direção-Geral do Território (CAOP 2025, licença CC BY 4.0); limites simplificados para este mapa",
           "viewBox": f"0 0 {WIDTH} {height:.1f}", "municipios": out}
    dst = ROOT / "data" / "geo" / "municipios_continente.json"
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(res, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    ffd = {m["key"] for m in json.loads((ROOT / "data" / "ffd_municipios.json").read_text(encoding="utf-8"))["municipios"]}
    geo = {m["key"] for m in out}
    print(f"{len(out)} municipalities, {npts} points, {dst.stat().st_size / 1024:.0f} KB, viewBox {res['viewBox']}")
    print("in budget table but not on map:", sorted(ffd - geo))
    print("on map but not in budget table:", sorted(geo - ffd))


if __name__ == "__main__":
    main()
