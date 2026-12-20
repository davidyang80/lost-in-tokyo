#!/usr/bin/env python3
"""Match Zara's Tokyo List places to walks: keep those within MAX_M of a walk's path.

Input: scripts/zara_places.json, scripts/zara_coords.json, src/walks/paths.json
Output: src/walks/zara.json  {walkId: [spot, ...]}
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAX_M = 400
# 地名、车站这类条目和路线站点重复
SKIP_TYPES = {"Sublocality", "Subway Station", "Street Address", "Natural Feature"}

GROUP = {
    "Restaurants": "meal", "Curry": "meal", "Ramen & Noodles": "meal", "Yakiniku & BBQ": "meal",
    "Tempura & Katsu": "meal", "Late Night": "meal",
    "Sweets & Desserts": "sweet", "Bakeries": "sweet",
    "Cafes": "cafe",
    "Bars & Nightlife": "bar",
    "Shopping": "shop", "Bookstores": "shop",
    "Arts & Culture": "culture", "Explore & Attractions": "culture", "Nature & Parks": "culture",
    "Relax": "culture",
}

CATEGORY_ZH = {
    "Restaurants": "餐馆", "Curry": "咖喱", "Ramen & Noodles": "拉面 · 面", "Yakiniku & BBQ": "烤肉",
    "Tempura & Katsu": "天妇罗 · 炸物", "Late Night": "深夜食堂", "Sweets & Desserts": "甜点",
    "Bakeries": "面包", "Cafes": "咖啡", "Bars & Nightlife": "酒吧", "Shopping": "购物",
    "Bookstores": "书店", "Arts & Culture": "艺文", "Explore & Attractions": "景点",
    "Nature & Parks": "公园", "Relax": "放松",
}


def dist_to_segment(p, a, b):
    """Meters from (lng, lat) point p to segment ab, equirectangular; fine at city scale."""
    k = math.cos(math.radians(p[1]))
    ax, ay, bx, by, px, py = a[0] * k, a[1], b[0] * k, b[1], p[0] * k, p[1]
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy)) * 111_320


def dist_to_path(p, path):
    return min(dist_to_segment(p, path[i], path[i + 1]) for i in range(len(path) - 1))


def main():
    places = json.loads((ROOT / "scripts/zara_places.json").read_text())
    coords = json.loads((ROOT / "scripts/zara_coords.json").read_text())
    paths = json.loads((ROOT / "src/walks/paths.json").read_text())
    zh = json.loads((ROOT / "scripts/zara_zh.json").read_text())
    out = {}
    for wid, wp in paths.items():
        spots = []
        for p in places:
            c = coords.get(p["url"])
            if not c or p["type"] in SKIP_TYPES:
                continue
            d = dist_to_path((c[1], c[0]), wp["path"])
            if d > MAX_M:
                continue
            name_zh, summary_zh, *note_zh = zh.get(p["title"], ["", ""])
            spots.append({
                "name": p["title"],
                "nameZh": name_zh or None,
                "group": GROUP.get(p["category"], "culture"),
                "category": CATEGORY_ZH.get(p["category"], p["category"]),
                "lat": c[0],
                "lng": c[1],
                "rating": p["rating"],
                "reviews": p["reviewCount"],
                "featured": p["featured"],
                "note": (note_zh[0] if note_zh else p["note"]) or None,
                "summary": p["summary"] or None,
                "summaryZh": summary_zh or None,
                # Google 地图默认跟随访问地区显示日文
                "url": p["url"] + "?hl=en",
                "distance": round(d),
            })
        spots.sort(key=lambda s: (not s["featured"], s["distance"]))
        out[wid] = spots
        print(wid, len(spots))
    (ROOT / "src/walks/zara.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
