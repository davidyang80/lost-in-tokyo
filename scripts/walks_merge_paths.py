#!/usr/bin/env python3
import json, subprocess, copy

BASE = "/Users/davidyang/Documents/David KPMG/CIBRC AI/voyage-guide"

# lat, lng — curated / OSM
CORRECTED = {
    "megurofudo": [
        (35.63399, 139.71583),
        (35.63180, 139.71280),
        (35.63207, 139.71364),
        (35.62885, 139.70925),
        (35.62520, 139.69850),
        (35.62535, 139.70268),
        (35.62020, 139.70383),
    ],
    "jiyugaoka": [
        (35.60542, 139.66115),
        (35.60811, 139.66096),
        (35.60750, 139.66480),
        (35.60783, 139.66855),
    ],
    "okushibuya": [
        (35.66885, 139.69315),
        (35.66618, 139.69205),
        (35.66664, 139.69243),
        (35.67199, 139.68897),
        (35.66967, 139.68860),
    ],
    "omotesando": [
        (35.67316, 139.70228),
        (35.65945, 139.70915),
        (35.66224, 139.71726),
        (35.66586, 139.70515),
        (35.66843, 139.70580),
    ],
    "shibuyaebisu": [
        (35.66025, 139.70205),
        (35.65727, 139.70342),
        (35.65838, 139.70222),
        (35.64204, 139.71356),
    ],
    "shinjukugyoen": [
        (35.68575, 139.71045),
        (35.68507, 139.70955),
        (35.69253, 139.70577),
    ],
    "yotsuya": [
        (35.68607, 139.73023),
        (35.68533, 139.72253),
        (35.69001, 139.72563),
        (35.69011, 139.72261),
        (35.68775, 139.72017),
    ],
    "waseda": [
        (35.70572, 139.72135),
        (35.70320, 139.72648),
        (35.70394, 139.72546),
        (35.70755, 139.72015),
        (35.70894, 139.72158),
    ],
}


def osrm_path(pts):
    coords = ";".join(f"{lng},{lat}" for lat, lng in pts)
    url = f"https://routing.openstreetmap.de/routed-foot/route/v1/foot/{coords}?overview=full&geometries=geojson"
    raw = subprocess.check_output(["curl", "-s", "--max-time", "60", url])
    data = json.loads(raw)
    route = data["routes"][0]
    line = [[round(x, 5), round(y, 5)] for x, y in route["geometry"]["coordinates"]]
    return {
        "distance": round(route["distance"]),
        "duration": round(route["duration"]),
        "path": line,
    }


def main():
    with open(f"{BASE}/scripts/walks_geocode_output.json") as f:
        gen = json.load(f)

    with open(f"{BASE}/src/walks/paths.json") as f:
        paths = json.load(f)

    for rid, pts in gen["paths"].items():
        if rid in CORRECTED:
            pts_new = osrm_path(CORRECTED[rid])
            paths[rid] = pts_new
            print(rid, "corrected", pts_new["distance"])
        else:
            paths[rid] = pts
            print(rid, "from output", pts["distance"])

    with open(f"{BASE}/src/walks/paths.json", "w") as f:
        json.dump(paths, f, separators=(",", ":"))
    print("merged", len([k for k in paths if k in gen["paths"]]), "new paths")


if __name__ == "__main__":
    main()