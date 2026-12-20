#!/usr/bin/env python3
"""Resolve coordinates for Zara's Tokyo List places via their Google Maps place ids.

Input: scripts/zara_places.json (the PLACES array from zaraintokyo.com)
Output: scripts/zara_coords.json  {url: [lat, lng] | null}; resumable.
"""
import json, re, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLACES = json.loads((HERE / "zara_places.json").read_text())
OUT = HERE / "zara_coords.json"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36"
COORD = re.compile(r"\[null,null,(3[0-9]\.[0-9]+),(1[34][0-9]\.[0-9]+)\]")


def fetch(url: str) -> str:
    return subprocess.run(
        ["curl", "-sL", "--max-time", "20", "-A", UA, url], capture_output=True, text=True
    ).stdout


def coords(place: dict):
    page = fetch(place["url"])
    m = re.search(r'href="(/maps/preview/place[^"]+)"', page)
    if not m:
        return None
    body = fetch("https://www.google.com" + m.group(1).replace("&amp;", "&"))
    hit = COORD.search(body)
    return [round(float(hit.group(1)), 5), round(float(hit.group(2)), 5)] if hit else None


def resolve(p: dict):
    try:
        c = coords(p)
    except Exception as e:  # noqa: BLE001
        print("ERR", p["title"], e)
        c = None
    time.sleep(0.5)
    return p, c


def main():
    done = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = [p for p in PLACES if done.get(p["url"]) is None]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for i, (p, c) in enumerate(pool.map(resolve, todo)):
            done[p["url"]] = c
            print(i, p["title"], c, flush=True)
            if i % 20 == 0:
                OUT.write_text(json.dumps(done, ensure_ascii=False))
    OUT.write_text(json.dumps(done, ensure_ascii=False))


if __name__ == "__main__":
    main()
