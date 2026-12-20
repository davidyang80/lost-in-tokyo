#!/usr/bin/env python3
"""One-off: geocode route stop sequences and fetch OSRM foot paths."""
import json, subprocess, time, urllib.parse

ROUTES = {
    "megurofudo": {
        "queries": [
            "目黒駅 西口",
            "大円寺 行人坂",
            "雅叙園東京",
            "太鼓橋 目黒川",
            "瀧泉寺 目黒不動",
            "林試の森公園",
            "武蔵小山駅",
        ],
        "manual": {},
    },
    "jiyugaoka": {
        "queries": [
            "九品仏駅",
            "九品仏浄真寺",
            "九品仏川緑道",
            "自由が丘駅",
        ],
        "manual": {},
    },
    "komaba": {
        "queries": [
            "駒場東大前駅",
            "日本民藝館",
            "旧前田家本邸 洋館",
            "駒場公園",
        ],
        "manual": {},
    },
    "okushibuya": {
        "queries": [
            "渋谷スクランブル交差点",
            "SHIBUYA PUBLISHING BOOKSELLERS",
            "Fuglen Tokyo",
            "代々木八幡宮",
            "代々木八幡駅",
        ],
        "manual": {},
    },
    "omotesando": {
        "queries": [
            "明治神宮 南参道",
            "表参道ヒルズ",
            "根津美術館",
            "キャットストリート",
            "明治神宮前駅",
        ],
        "manual": {},
    },
    "shibuyaebisu": {
        "queries": [
            "宮下パーク",
            "渋谷リバーストリート",
            "渋谷スクランブルスクエア",
            "恵比寿ガーデンプレイス",
        ],
        "manual": {},
    },
    "shinjukugyoen": {
        "queries": [
            "新宿御苑 新宿門",
            "新宿御苑",
            "新宿三丁目駅",
        ],
        "manual": {},
    },
    "shinjukunight": {
        "queries": [
            "花園神社 新宿",
            "新宿ゴールデン街",
            "思い出横丁",
            "新宿西口駅",
        ],
        "manual": {},
    },
    "yotsuya": {
        "queries": [
            "四ツ谷駅 麹町口",
            "須賀神社",
            "新宿歴史博物館",
            "津の守弁財天",
            "四谷三丁目駅",
        ],
        "manual": {},
    },
    "waseda": {
        "queries": [
            "早稲田駅 東京メトロ",
            "草間彌生美術館",
            "漱石山房記念館",
            "早稲田大学国際文学館",
            "大隈講堂",
        ],
        "manual": {},
    },
}

FOOD = {
    "megurofudo": [
        ("とんき 目黒", "meal"),
        ("星巴克 目黒駅", "cafe"),
        ("Sabile", "cafe"),
    ],
    "jiyugaoka": [
        ("ラ・ヴィータ 自由が丘", "snack"),
        ("モンブラン 自由が丘", "snack"),
        ("古桑庵", "snack"),
    ],
    "komaba": [
        ("カフェ ノロ", "cafe"),
        ("リトルビーンズ 駒場", "meal"),
    ],
    "okushibuya": [
        ("365日 神宮前", "snack"),
        ("PATH 神宮前", "cafe"),
        ("リトルナップコーヒーロースターズ", "cafe"),
    ],
    "omotesando": [
        ("まい泉 青山", "meal"),
        ("Koffee Mameya", "cafe"),
        ("NEZUCAFE", "cafe"),
        ("原宿餃子楼", "meal"),
    ],
    "shibuyaebisu": [
        ("AFURI 恵比寿", "meal"),
        ("恵比寿横丁", "meal"),
        ("YEBISU BREWERY", "meal"),
    ],
    "shinjukugyoen": [
        ("ハンベルク 新宿御苑前", "snack"),
        ("Il Lumione 二幸", "cafe"),
    ],
    "shinjukunight": [
        ("つな八", "meal"),
        ("風来居 新宿", "meal"),
        ("ベルク 思い出横丁", "meal"),
        ("中村屋 新宿", "snack"),
    ],
    "yotsuya": [
        ("たいやき わかば", "snack"),
        ("鳳林楼 荒木町", "meal"),
        ("鈴傳", "meal"),
    ],
    "waseda": [
        ("メルシー", "meal"),
        ("カフェ ゴトー", "cafe"),
        ("大隈庭園", "cafe"),
    ],
}


def geocode(q, box=None):
    params = {"q": q, "format": "jsonv2", "limit": 1, "countrycodes": "jp", "accept-language": "ja"}
    if box:
        params["viewbox"] = box
        params["bounded"] = 1
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params)
    raw = subprocess.check_output(
        ["curl", "-s", "--max-time", "25", "-A", "voyage-guide-walks/1.0", url]
    )
    try:
        res = json.loads(raw)
    except json.JSONDecodeError:
        return None
    if not res:
        return None
    return round(float(res[0]["lat"]), 5), round(float(res[0]["lon"]), 5)


def osrm_path(pts: list[tuple[float, float]]) -> dict:
    coords = ";".join(f"{lng},{lat}" for lat, lng in pts)
    url = f"https://routing.openstreetmap.de/routed-foot/route/v1/foot/{coords}?overview=full&geometries=geojson"
    raw = subprocess.check_output(
        ["curl", "-s", "--max-time", "60", "-A", "voyage-guide-walks/1.0", url]
    )
    data = json.loads(raw)
    route = data["routes"][0]
    line = [[round(x, 5), round(y, 5)] for x, y in route["geometry"]["coordinates"]]
    return {
        "distance": round(route["distance"]),
        "duration": round(route["duration"]),
        "path": line,
    }


def main():
    boxes = {
        "megurofudo": "139.680,35.640,139.730,35.610",
        "jiyugaoka": "139.645,35.615,139.680,35.595",
        "komaba": "139.660,35.675,139.695,35.648",
        "okushibuya": "139.680,35.675,139.715,35.655",
        "omotesando": "139.690,35.690,139.725,35.655",
        "shibuyaebisu": "139.690,35.670,139.720,35.635",
        "shinjukugyoen": "139.685,35.700,139.715,35.680",
        "shinjukunight": "139.685,35.700,139.710,35.685",
        "yotsuya": "139.710,35.695,139.735,35.678",
        "waseda": "139.705,35.720,139.735,35.695",
    }
    out_stops = {}
    out_food = {}
    for rid, cfg in ROUTES.items():
        pts = []
        box = boxes.get(rid)
        for q in cfg["queries"]:
            hit = geocode(q + " 東京", box)
            print(rid, q, hit)
            if hit:
                pts.append(hit)
            time.sleep(1.05)
        out_stops[rid] = pts
        foods = []
        for fq, _ in FOOD.get(rid, []):
            hit = geocode(fq, box)
            print(rid, "food", fq, hit)
            if hit:
                foods.append({"q": fq, "lat": hit[0], "lng": hit[1]})
            time.sleep(1.05)
        out_food[rid] = foods

    paths = {}
    for rid, pts in out_stops.items():
        if len(pts) < 2:
            print("SKIP path", rid, "not enough points")
            continue
        try:
            paths[rid] = osrm_path(pts)
            print(rid, paths[rid]["distance"], "m")
        except Exception as e:
            print("OSRM fail", rid, e)
        time.sleep(1)

    base = "/Users/davidyang/Documents/David KPMG/CIBRC AI/voyage-guide"
    with open(f"{base}/scripts/walks_geocode_output.json", "w") as f:
        json.dump({"stops": out_stops, "food": out_food, "paths": paths}, f, indent=1)
    print("wrote walks_geocode_output.json")


if __name__ == "__main__":
    main()