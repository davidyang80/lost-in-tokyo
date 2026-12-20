#!/usr/bin/env python3
"""Geocode museums / galleries near each walk via Nominatim (~1 req/s)."""
import json, subprocess, sys, time, urllib.parse

MUSEUMS = {
    "yanesen": ["朝倉彫塑館", "SCAI THE BATHHOUSE", "旧吉田屋酒店", "大名時計博物館", "弥生美術館", "横山大観記念館"],
    "ueno": ["国立西洋美術館", "国立科学博物館", "東京都美術館", "上野の森美術館", "東京藝術大学大学美術館"],
    "shitamachi": ["貨幣博物館", "三井記念美術館"],
    "kiyosumi": ["深川江戸資料館", "芭蕉記念館", "すみだ北斎美術館", "刀剣博物館", "相撲博物館", "江戸東京博物館"],
    "kuramae": ["江戸下町伝統工芸館", "復興記念館", "郵政博物館"],
    "kagurazaka": ["印刷博物館", "東京理科大学 近代科学資料館", "宮城道雄記念館"],
    "nakameguro": ["旧朝倉家住宅", "ヒルサイドフォーラム"],
    "marunouchi": ["三菱一号館美術館", "東京ステーションギャラリー", "静嘉堂@丸の内", "インターメディアテク", "アーティゾン美術館", "資生堂ギャラリー", "ポーラ ミュージアム アネックス", "メゾンエルメス"],
    "megurofudo": ["目黒区美術館", "東京都庭園美術館", "目黒寄生虫館", "松岡美術館"],
    "komaba": ["日本近代文学館", "駒場博物館"],
    "okushibuya": ["渋谷区立松濤美術館", "戸栗美術館"],
    "omotesando": ["太田記念美術館", "エスパス ルイ・ヴィトン東京", "岡本太郎記念館", "明治神宮ミュージアム", "ワタリウム美術館"],
    "shibuyaebisu": ["東京都写真美術館", "山種美術館", "白根記念渋谷区郷土博物館・文学館", "國學院大學博物館"],
    "shinjukugyoen": ["消防博物館", "新宿御苑 旧洋館御休所"],
    "yotsuya": ["消防博物館", "民音音楽博物館", "東京おもちゃ美術館"],
    "waseda": ["早稲田大学演劇博物館", "會津八一記念博物館", "早稲田大学歴史館"],
}


def geocode(q):
    params = {"q": q, "format": "jsonv2", "limit": 1, "countrycodes": "jp", "accept-language": "ja",
              "viewbox": "139.60,35.76,139.85,35.58", "bounded": 1}
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params)
    raw = subprocess.check_output(["curl", "-s", "--max-time", "25", "-A", "voyage-guide-walks/1.0", url])
    try:
        res = json.loads(raw)
    except json.JSONDecodeError:
        return None
    if not res:
        return None
    r = res[0]
    return {"lat": round(float(r["lat"]), 5), "lng": round(float(r["lon"]), 5), "display": r["display_name"][:80]}


def main():
    out = {}
    for rid, names in MUSEUMS.items():
        out[rid] = {}
        for name in names:
            hit = geocode(name)
            print(rid, name, hit, flush=True)
            out[rid][name] = hit
            time.sleep(1.1)
    path = sys.argv[1] if len(sys.argv) > 1 else "scripts/walks_museums_output.json"
    with open(path, "w") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
