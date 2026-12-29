# -*- coding: utf-8 -*-
"""從 7-11 賣貨便賣場頁面全量同步「商品相簿照片」到官網。

用法：
    python scripts/sync-myship-gallery.py                 # 連線抓最新賣場頁
    python scripts/sync-myship-gallery.py --html x.html   # 用已存檔的頁面（離線）

做的事：
1. 解析賣場頁內嵌的商品 JSON（data-product 屬性），取得每項商品的完整相簿
   照片順序、各規格的對應照片。
2. **瑕疵品過濾**：規格名稱含「微瑕／瑕疵／出清／NG」的款式一律不進官網
   （主理人指定，2026-08-28）；只屬於這些款式的照片也不會下載。
   另外 `EXCLUDED_IMAGES` 是主理人逐張指定的「永久不上架照片」，每次同步都會跳過。
3. **重複照片自動略過**：用影像內容指紋（dHash＋aHash＋色彩簽章）比對，賣場自己
   重複上傳的同一張照片只留一張；官網已經有的主圖與規格圖直接**沿用既有路徑**，
   不重複下載也不重複存檔。色彩簽章是必要的：娃衣常常「同一個構圖、只有顏色不同」，
   只看灰階會把不同顏色誤判成同一張。
4. 其餘新照片壓縮後存進 assets/images/products/gallery/，並替每張相簿照片產一份
   200px 小圖到 assets/images/products/thumbs/（彈窗縮圖列用，省手機流量）。
5. 產出 docs/products/gallery-map.json（給 build-products-json.py 讀）與
   docs/products/gallery-map.md（人看的對照表）。

⚠️ 相簿清單會被 build-products-json.py 寫進 content/products-store.json 的
   gallery 欄位，那個欄位是產出物，請勿手改。
"""

import argparse
import html as html_mod
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
STORE_URL = "https://myship.7-11.com.tw/general/detail/GM2605058795102"
CDN = "https://myship.7-11.com.tw/i/cgdm/GM2605058795102/"
IMG_DIR = ROOT / "assets" / "images" / "products"
VARIANT_DIR = IMG_DIR / "variants"
GALLERY_DIR = IMG_DIR / "gallery"
THUMB_DIR = IMG_DIR / "thumbs"
OUT_JSON = ROOT / "docs" / "products" / "gallery-map.json"
OUT_MD = ROOT / "docs" / "products" / "gallery-map.md"

MAX_DIM = 1200
QUALITY = 82
# 彈窗縮圖列用的小圖（56x56 顯示，存 200px 就綽綽有餘）。
# 不做的話手機開一次彈窗要載 25 張 1200px 原圖，很吃流量。
THUMB_DIM = 200
THUMB_QUALITY = 70
CACHE_DIR = None   # --cache 指定時改讀本機已下載的 CDN 原始圖
IMG_EXTS = (".jpg", ".jpeg", ".png", ".webp")

# 瑕疵／出清款：不建立、不顯示在官網（主理人指定，2026-08-28）
DEFECT_RE = re.compile(r"微瑕|瑕疵|出清|NG款|NG品|B品|福利品|格外品")
# 加購用的規格（小毛梳加購、加購領帶…）不是款式，不上官網；只綁在這種規格上的照片
# （每項商品相簿裡的小毛梳宣傳照）也不進官網相簿（主理人指定，2026-11-30）
ADDON_RE = re.compile(r"加購")

# 同一張照片的判定門檻（dHash 64 bit ＋ aHash 64 bit 的漢明距離總和）
DUP_IN_GALLERY = 4   # 賣場自己重複上傳的同一張
DUP_VS_LOCAL = 6     # 與官網既有主圖／規格圖是同一張
# 兩張圖任一格的 RGB 差超過這個值就一定不是同一張（擋「同構圖不同色」被誤併）
MAX_COLOR_GAP = 24

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36",
    "Referer": STORE_URL,
}

# 賣場商品編號（Cgdd_Id）→ 官網商品編號。用這個對應，賣場換主圖或改品名都不受影響。
ID_MAP = {
    "2605071158964150": "01", "2607051246289319": "02", "2606271234037268": "03",
    "2607111255017373": "04", "2607131257869074": "05", "2607111255005699": "06",
    "2607131258194504": "07", "2607081250396664": "08", "2607081250380009": "09",
    "2607061247591774": "10", "2607021242058186": "11", "2607061247237663": "13",
    "2606281235727155": "14", "2606241229991383": "15", "2606241229998947": "16",
    "2606281235706848": "17", "2606281235544587": "18", "2606281235855590": "19",
    "2607111255129039": "20", "2606271234023005": "21", "2606241230092913": "22",
    "2606241230069118": "23", "2606241230041943": "24", "2606241230015905": "25",
    "2606281235815487": "26", "2606231228363361": "27", "2606231228389428": "28",
    "2605051156683747": "29", "2607061247195419": "30", "2605051156663071": "31",
    "2606111210329933": "32", "2606111210272814": "33", "2605271188588873": "34",
    "2605271188597622": "35", "2605071159060759": "37", "2605091162833021": "38",
    "2605081160646905": "39", "2605051156715516": "40", "2605071160056710": "41",
    "2606111210312055": "42", "2605051156705458": "43", "2605281189630081": "45",
    "2605071159018327": "46", "2608101298772824": "48", "2608101298762008": "49",
    "2607241273980223": "50", "2608051291508043": "51", "2607221271580099": "52",
    "2607291281682808": "53", "2608051291462297": "54", "2607301282023393": "55",
    "2607261276591242": "56", "2607301282765164": "57", "2607261276506251": "58",
    "2607301282787467": "59", "2608141305368095": "60", "2608221317091584": "61",
    "2608191312438228": "62", "2608191312410619": "63",
    # 2026-10-06 全量同步新增（編號照賣場建檔先後排）
    "2609021333705522": "64", "2609131349436525": "66",
    "2609301371415301": "67",
    # #68 領帶：賣場 2026-10 下架後重新上架（舊賣場編號 2610061380029078 已消失），
    # 六色與 13 張照片完全相同，主理人指定沿用 #68（2026-10-19）
    "2610071381056288": "68",
    # 2026-10-19 全量同步新增（編號照賣場建檔先後排）
    "2610071381711096": "69", "2610141390997030": "70", "2610171395208737": "71",
    "2610171395216412": "72",
    # 2026-11-30 全量同步新增（編號照賣場建檔先後排）；
    # #65 鬆弛感草編包（2609041335604775）賣場下架，主理人指定自官網移除
    "2610221402013147": "73",  # 戴著珍珠耳環的小鼠頭巾
    "2611041420976138": "74",  # 麂皮保暖飛行帽
    "2611041421110919": "75",  # 胖呼呼蝴蝶翅膀
    "2611081427562539": "76",  # 休閒吊帶褲
    "2611131434591339": "77",  # 精靈套裝 - 聖誕限定
    "2611141435673741": "78",  # 完美剪裁褲
    "2611171440000070": "79",  # 認真運動服套裝
    "2611211445647176": "80",  # 棉花糖被窩（含枕頭）☁️💤
    # #81 上班族商務套裝 2026-12 賣場下架，改名「乖乖換制服上學套裝」重新上架（同 6 種組合、同價），
    # 主理人指定沿用 #81（2026-12-14）
    "2612111474406843": "81",  # 上班族商務套裝
    # 2026-12-14 全量同步新增
    "2612011459894139": "82",  # 綁繃帶的梵谷小鼠
    "2612121475781975": "83",  # 遛鼠兜風網袋
    # #84 小胖蜂套裝洋裝款（2612121476701555）2026-12 賣場併入 #61 成為「洋裝款」，官網移除 #84（缺號）
    # 2026-12-21 全量同步新增
    "2611061424123888": "86",  # 蜜桃遮陽髮帶
    # 2026-12-28 全量同步新增
    "2612221490228326": "87",  # 冬季限定配色洋裝
    "2612231492342348": "88",  # 祇園小鼠和服
    "2612111474383532": "85",  # 讓你的小鼠成為澀谷辣妹ギャル吧！
}

# 賣場上不是商品的品項（例：個別客人的訂製下單區），同步時直接略過、不上官網
IGNORED_IDS = {
    "2612111474358574": "訂製品項：訂製客人專用下單區（2026-12-14）",
}

# 永久不上架的照片（主理人逐張裁示，2026-10-06 建立）：
# 填賣場 CDN 檔名，後面註明是哪項商品、為什麼不上，例：
#     "2601011234567890.jpg": "#67 飄飄紗裙：主理人指定不上架",
# 列在這裡的照片每次全量同步都會跳過，不會因為重跑腳本又回到官網：
#  - 之前已下載進 gallery/ 的同一張（含縮圖）會一併刪掉；
#  - 賣場換個檔名重新上傳的同一張照片，用影像指紋比對也會擋下；
#  - 如果某個規格綁的就是這張照片，該規格只是不跳圖，商品與規格本身照常上架。
# ⚠️ 官網自己存的主圖（{編號}-xxx.jpg）與 variants/ 款式圖不會被自動刪換，
#    腳本偵測到它們跟不上架照片是同一張時會印出提醒，要人工換掉。
EXCLUDED_IMAGES = {
}

# 賣場已下架、官網保留展示的品項：沒有賣場相簿，只用官網既有照片組相簿
KEPT_OFFLINE = {"36", "41", "44", "47",
                # 2026-12-28 賣場一次下架 16 項（多半原本就賣完），主理人指定下架品也保留、以半透明完售卡片排在最底部
                "04", "08", "11", "13", "14", "15", "16", "17", "28", "38", "45", "46", "53", "58", "59", "80"}

# 解析結果少於這個數字就視為賣場頁面改版、直接中止（避免把正確資料洗掉）
MIN_PRODUCTS = 40


# ---------- 影像指紋 ----------

def fingerprint(source):
    """回傳 (dhash, ahash, 色彩簽章)；同一張原始照片即使被重新壓縮縮圖過，指紋幾乎不變。
    dHash／aHash 只看灰階（構圖與明暗），**看不出顏色**；娃衣常常是「同一個構圖、
    只有顏色不同」的實拍照，光靠灰階會把不同色誤判成同一張，所以另外存一組
    8x8 的 RGB 簽章，比對時兩個條件都要通過。"""
    try:
        src = io.BytesIO(source) if isinstance(source, bytes) else source
        with Image.open(src) as im:
            rgb = im.convert("RGB")
            color = list(rgb.resize((8, 8), Image.LANCZOS).getdata())
            gray = rgb.convert("L")
            d = list(gray.resize((9, 8), Image.LANCZOS).getdata())
            a = list(gray.resize((8, 8), Image.LANCZOS).getdata())
    except Exception:
        return None
    dh = 0
    for r in range(8):
        for c in range(8):
            dh = (dh << 1) | (1 if d[r * 9 + c] > d[r * 9 + c + 1] else 0)
    avg = sum(a) / len(a)
    ah = 0
    for v in a:
        ah = (ah << 1) | (1 if v > avg else 0)
    return dh, ah, color


def distance(f1, f2):
    """灰階指紋距離；顏色差太多的話直接回傳一個大數字，不會被當成同一張。"""
    if not f1 or not f2:
        return 999
    color_gap = max(
        max(abs(p[c] - q[c]) for c in range(3)) for p, q in zip(f1[2], f2[2])
    )
    if color_gap > MAX_COLOR_GAP:
        return 999
    return bin(f1[0] ^ f2[0]).count("1") + bin(f1[1] ^ f2[1]).count("1")


# ---------- 賣場頁解析 ----------

def fetch_html(offline):
    if offline:
        return Path(offline).read_text(encoding="utf-8")
    req = urllib.request.Request(STORE_URL, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.read().decode("utf-8")
    except Exception as e:
        print("抓不到賣貨便賣場頁面，請確認網路後再試一次。")
        print("（技術細節：%s）" % e)
        sys.exit(1)


def parse_products(page):
    """回傳 [{cgdd_id, name, images, dropped_specs, dropped_images}]"""
    found = {}
    for raw in re.findall(r'data-product="([^"]*)"', page):
        try:
            obj = json.loads(html_mod.unescape(raw))
        except json.JSONDecodeError:
            continue
        if obj["Cgdd_Id"] in IGNORED_IDS:
            continue
        found.setdefault(obj["Cgdd_Id"], obj)
    out = []
    for obj in sorted(found.values(), key=lambda o: o["Cgdd_Ordering"]):
        specs = obj.get("Spec") or []
        keep_imgs = {
            s.get("Cgds_CgimImagePath") for s in specs
            if not DEFECT_RE.search(s.get("Cgds_Spec") or "")
            and not ADDON_RE.search(s.get("Cgds_Spec") or "")
        }
        dropped_specs = [s.get("Cgds_Spec") for s in specs if DEFECT_RE.search(s.get("Cgds_Spec") or "")]
        defect_only = {
            s.get("Cgds_CgimImagePath") for s in specs
            if (DEFECT_RE.search(s.get("Cgds_Spec") or "") or ADDON_RE.search(s.get("Cgds_Spec") or ""))
            and s.get("Cgds_CgimImagePath")
        } - keep_imgs
        images = [
            i["Cgim_Image_Path"]
            for i in sorted(obj.get("Images") or [], key=lambda x: x["Cgim_Ordering"])
            if i["Cgim_Image_Path"] not in defect_only
            and i["Cgim_Image_Path"] not in EXCLUDED_IMAGES
        ]
        spec_images = {}
        for sp in specs:
            name, img = sp.get("Cgds_Spec") or "", sp.get("Cgds_CgimImagePath")
            if img and img not in EXCLUDED_IMAGES and not DEFECT_RE.search(name) and not ADDON_RE.search(name):
                spec_images[name] = img
        out.append({
            "cgdd_id": obj["Cgdd_Id"],
            "name": obj["Cgdd_Product_Name"],
            "images": images,
            "spec_images": spec_images,
            "dropped_specs": dropped_specs,
            "dropped_images": sorted(defect_only),
            # 這項商品出現在永久不上架清單裡的照片（相簿或規格綁定圖）
            "excluded": sorted(
                ({i["Cgim_Image_Path"] for i in obj.get("Images") or []}
                 | {s.get("Cgds_CgimImagePath") for s in specs if s.get("Cgds_CgimImagePath")})
                & set(EXCLUDED_IMAGES)
            ),
        })
    return out


def download(name):
    if CACHE_DIR:                       # --cache：改讀先前抓好的原始檔，不重連賣場
        cached = Path(CACHE_DIR) / name
        if cached.exists():
            return cached.read_bytes()
    req = urllib.request.Request(CDN + name, headers=HEADERS)
    for _ in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = resp.read()
            if len(data) >= 1024:
                return data
        except Exception:
            pass
    return None


def save_compressed(data, dest):
    """壓縮存檔；資料不是合法圖片時回傳 False，由呼叫端跳過這一張，不讓整批中斷。"""
    try:
        return _save_compressed(data, dest)
    except Exception as e:
        print("  x 這張圖存檔失敗（可能不是合法圖片）：%s／%s" % (dest.name, e))
        return False


def _save_compressed(data, dest):
    with Image.open(io.BytesIO(data)) as im:
        if im.mode != "RGB":
            im = im.convert("RGB")
        im.thumbnail((MAX_DIM, MAX_DIM), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=QUALITY, optimize=True, progressive=True)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(buf.getvalue())
    return True


def thumb_path(rel_path):
    """相簿照片 → 對應的縮圖路徑（把 products/ 換成 products/thumbs/，子資料夾照舊）"""
    return THUMB_DIR / Path(rel_path).relative_to("assets/images/products")


def make_thumbs(gallery_map):
    """替相簿裡的每張照片產一份小圖給縮圖列用；已存在且比原圖新的就跳過。"""
    made = skipped = failed = 0
    for paths in gallery_map.values():
        for rp in paths:
            src = ROOT / rp
            dest = thumb_path(rp).with_suffix(".jpg")
            if dest.exists() and dest.stat().st_mtime >= src.stat().st_mtime:
                skipped += 1
                continue
            try:
                with Image.open(src) as im:
                    if im.mode != "RGB":
                        im = im.convert("RGB")
                    im.thumbnail((THUMB_DIM, THUMB_DIM), Image.LANCZOS)
                    buf = io.BytesIO()
                    im.save(buf, "JPEG", quality=THUMB_QUALITY, optimize=True, progressive=True)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(buf.getvalue())
                made += 1
            except Exception as e:
                print("  x 縮圖失敗：%s／%s" % (rp, e))
                failed += 1
    return made, skipped, failed


def sweep_unused(gallery_map):
    """刪掉 gallery/ 與 thumbs/gallery/ 裡已經沒有任何商品用到的照片。
    會出現這種檔案的情況：賣場刪了某張照片、或商品下架後重新上架（賣場檔名全部換新，
    舊檔名那份就沒人用了）。這兩個資料夾只放本腳本下載的照片，所以清掉不會誤刪
    主理人自己放的主圖或 variants/ 款式圖。回傳刪掉的檔案數。"""
    used = {Path(rp).name for paths in gallery_map.values() for rp in paths
            if rp.startswith("assets/images/products/gallery/")}
    # 只清「這次有同步到」的商品；暫時從賣場頁面消失的商品（賣場維護、下架中）
    # 不在 gallery_map 裡，它的照片一律保留，等重新上架或主理人決定再處理
    synced = set(gallery_map)
    removed = 0
    for folder in (GALLERY_DIR, THUMB_DIR / "gallery"):
        if not folder.exists():
            continue
        for f in folder.glob("*.jpg"):
            if f.name.split("-", 1)[0] in synced and f.name not in used:
                f.unlink()
                removed += 1
    return removed


def local_files_of(pid):
    """該商品在官網既有的照片（主圖 ＋ 規格圖），用來沿用既有路徑。"""
    paths = []
    for f in sorted(IMG_DIR.glob(pid + "-*")):
        if f.is_file() and f.suffix.lower() in IMG_EXTS:
            paths.append(f)
    if VARIANT_DIR.exists():
        for f in sorted(VARIANT_DIR.glob(pid + "_*")):
            if f.is_file() and f.suffix.lower() in IMG_EXTS:
                paths.append(f)
    return paths


def rel(p):
    return str(p.relative_to(ROOT)).replace("\\", "/")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--html", help="改讀已存檔的賣場頁（離線用）")
    ap.add_argument("--cache", help="改讀先前抓好的 CDN 原始圖資料夾（離線用）")
    args = ap.parse_args()
    global CACHE_DIR
    CACHE_DIR = args.cache

    page = fetch_html(args.html)
    products = parse_products(page)
    print("賣場品項：%d 項" % len(products))

    # 賣場改版導致解析不到商品時，一定要在寫檔前停手，
    # 否則會把上一次正確的 gallery-map.json 洗成空的，所有商品的相簿悄悄退回只剩主圖
    if len(products) < MIN_PRODUCTS:
        print("只解析到 %d 項商品（正常應該有 %d 項以上），可能是賣場頁面改版了。"
              % (len(products), MIN_PRODUCTS))
        print("為了避免蓋掉上一次正確的相簿資料，這次不寫任何檔案。")
        sys.exit(1)

    unknown = [p for p in products if p["cgdd_id"] not in ID_MAP]
    if unknown:
        print("以下賣場品項還沒對應到官網編號，請補進 ID_MAP：")
        for p in unknown:
            print("  %s  %s" % (p["cgdd_id"], p["name"]))
        sys.exit(1)

    gallery_map = {}
    alias_map = {}   # 既有規格圖 → 相簿裡的同一張照片（多顏色共用合照時用）
    variant_images = {}   # {商品編號: {賣場規格名: 相簿路徑}}，補官網還沒有規格圖的款式
    rows = []
    stat = {"reuse": 0, "new": 0, "dup": 0, "cached": 0, "fail": 0, "excluded": 0}
    dropped_report = []

    for p in products:
        pid = ID_MAP[p["cgdd_id"]]
        if p["dropped_specs"]:
            dropped_report.append((pid, p["name"], p["dropped_specs"]))
        # 永久不上架的照片：清掉之前下載過的檔案，並記下指紋，
        # 賣場換檔名重傳的同一張也擋得住
        blocked = []
        for name in p["excluded"]:
            dest = GALLERY_DIR / ("%s-%s.jpg" % (pid, Path(name).stem))
            fp = fingerprint(dest) if dest.exists() else fingerprint(download(name) or b"")
            if fp:
                blocked.append(fp)
            for f in (dest, thumb_path(rel(dest))):
                if f.exists():
                    f.unlink()
                    stat["excluded"] += 1
        locals_ = []
        for f in local_files_of(pid):
            fp = fingerprint(f)
            if any(distance(fp, b) <= DUP_VS_LOCAL for b in blocked):
                print("  ! #%s 官網自己存的 %s 和「永久不上架」的照片是同一張，"
                      "腳本不會自動刪換，請人工換掉這張圖" % (pid, rel(f)))
                continue
            locals_.append((f, fp))
        entries = []          # [(官網路徑, 指紋)]
        cdn_to_path = {}      # 賣場 CDN 檔名 → 官網相簿路徑（用來接規格圖）
        for cdn_name in p["images"]:
            dest = GALLERY_DIR / ("%s-%s.jpg" % (pid, Path(cdn_name).stem))
            data = None
            if dest.exists():
                fingerprint_ = fingerprint(dest)
                stat["cached"] += 1
            else:
                data = download(cdn_name)
                if data is None:
                    print("  x #%s 下載失敗：%s" % (pid, cdn_name))
                    stat["fail"] += 1
                    continue
                fingerprint_ = fingerprint(data)
            # 0) 與永久不上架的照片是同一張（賣場換檔名重傳）：略過
            if any(distance(fingerprint_, b) <= DUP_VS_LOCAL for b in blocked):
                if dest.exists():
                    dest.unlink()
                    stat["cached"] -= 1
                stat["excluded"] += 1
                continue
            # 1) 賣場自己重複上傳的同一張照片：略過
            if any(distance(fingerprint_, e[1]) <= DUP_IN_GALLERY for e in entries):
                stat["dup"] += 1
                same = next(e for e in entries if distance(fingerprint_, e[1]) <= DUP_IN_GALLERY)
                cdn_to_path[cdn_name] = same[0]
                if dest.exists():
                    dest.unlink()          # 之前誤存過的重複檔一併清掉
                    stat["cached"] -= 1
                continue
            # 2) 官網已經有這張（主圖或規格圖）：沿用既有路徑
            hit = min(locals_, key=lambda e: distance(fingerprint_, e[1])) if locals_ else None
            if hit and distance(fingerprint_, hit[1]) <= DUP_VS_LOCAL:
                entries.append((rel(hit[0]), fingerprint_))
                cdn_to_path[cdn_name] = rel(hit[0])
                stat["reuse"] += 1
                if dest.exists():
                    dest.unlink()
                    stat["cached"] -= 1
                continue
            # 3) 全新照片：壓縮後存進 gallery/
            if data is not None:
                if not save_compressed(data, dest):
                    stat["fail"] += 1
                    continue
                stat["new"] += 1
            entries.append((rel(dest), fingerprint_))
            cdn_to_path[cdn_name] = rel(dest)

        # 官網既有的規格圖要嘛本來就在相簿裡，要嘛：
        #  - 與相簿某張是同一張（例如多個顏色共用一張合照）→ 記進別名表，
        #    build 腳本會把該規格的圖改指到相簿裡那一張，彈窗才跳得到；
        #  - 相簿裡完全沒有（主理人自己拍的）→ 補進相簿末尾。
        for f, fingerprint_ in locals_:
            path = rel(f)
            if any(path == e[0] for e in entries):
                continue
            same = next((e for e in entries if distance(fingerprint_, e[1]) <= DUP_VS_LOCAL), None)
            if same:
                alias_map[path] = same[0]
            else:
                entries.append((path, fingerprint_))

        gallery_map[pid] = [e[0] for e in entries]
        # 賣場本來就替每個規格綁了照片，把它換算成官網相簿路徑交給 build 腳本，
        # 官網才不會有「點了顏色但照片不動」的款式（例如 #48 針織開襟小外套四色）
        vimgs = {}
        for spec_name, cdn_name in p["spec_images"].items():
            path = cdn_to_path.get(cdn_name)
            if path:
                vimgs[spec_name] = path
        if vimgs:
            variant_images[pid] = vimgs
        rows.append((pid, p["name"], len(p["images"]), len(entries)))

    # 賣場已下架、官網保留展示的品項：沿用上一次同步時的整本相簿（照片早已下載在 gallery/），
    # 再補上官網既有主圖與款式圖；否則下架當下相簿會只剩主圖，舊照片還會被下面的清理誤刪（2026-12-28 修正）
    try:
        prev_items = json.loads(OUT_JSON.read_text(encoding="utf-8")).get("items", {})
    except (OSError, ValueError):
        prev_items = {}
    for pid in sorted(KEPT_OFFLINE):
        kept, seen = [], []
        prev = [ROOT / p for p in prev_items.get(pid, [])]
        candidates = [p for p in prev if p.exists()] + [f for f in local_files_of(pid) if f not in prev]
        for f in candidates:
            fingerprint_ = fingerprint(f)
            same = next((k for k, sf in zip(kept, seen) if distance(fingerprint_, sf) <= DUP_VS_LOCAL), None)
            if same:
                alias_map[rel(f)] = same
                continue
            seen.append(fingerprint_)
            kept.append(rel(f))
        if kept:
            gallery_map[pid] = kept
            rows.append((pid, "（賣場已下架，官網保留展示）", 0, len(kept)))

    t_made, t_skipped, t_failed = make_thumbs(gallery_map)

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(
        json.dumps({"source": STORE_URL,
                    "items": dict(sorted(gallery_map.items())),
                    "aliases": dict(sorted(alias_map.items())),
                    "variant_images": dict(sorted(variant_images.items()))},
                   ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8", newline="\n",
    )

    md = [
        "# 商品相簿對照表（賣貨便相簿 → 官網彈窗輪播）",
        "",
        "> 由 `scripts/sync-myship-gallery.py` 產出，**請勿手改**。",
        "> 「沿用」＝這張照片官網已經有（主圖或規格圖），直接用既有路徑，不重複存檔。",
        "",
        "- 賣場品項：%d 項" % len(products),
        "- 沿用既有照片 %d 張、新增照片 %d 張、沿用上次已下載 %d 張、略過賣場重複上傳 %d 張"
        % (stat["reuse"], stat["new"], stat["cached"], stat["dup"]),
        "",
        "## 各商品相簿張數",
        "",
        "| 編號 | 品名 | 賣場相簿 | 官網相簿（去重後） |",
        "|---|---|---|---|",
    ]
    for pid, name, n_src, n_out in sorted(rows):
        md.append("| %s | %s | %d | %d |" % (pid, name, n_src, n_out))
    md += ["", "## 已濾除的瑕疵／出清款（不會出現在官網）", ""]
    if dropped_report:
        for pid, name, specs in sorted(dropped_report):
            md.append("- **#%s %s**" % (pid, name))
            for s in specs:
                md.append("  - %s" % s)
    else:
        md.append("（本次沒有偵測到瑕疵／出清款）")
    md.append("")
    OUT_MD.write_text("\n".join(md), encoding="utf-8", newline="\n")

    vanished = sorted(set(ID_MAP.values()) - set(gallery_map) - KEPT_OFFLINE)
    if vanished:
        print("提醒：這幾項在賣場頁面上找不到了（可能已下架）：%s" % "、".join(vanished))
        print("      它們的相簿會退回只剩主圖。要保留完整展示的話，把編號加進 KEPT_OFFLINE。")

    print("OK 沿用 %d 張、新增 %d 張、沿用上次已下載 %d 張、略過重複 %d 張、失敗 %d 張"
          % (stat["reuse"], stat["new"], stat["cached"], stat["dup"], stat["fail"]))
    print("  賣場規格圖對應：%d 項商品、%d 個規格" % (len(variant_images), sum(len(v) for v in variant_images.values())))
    print("  縮圖列小圖：新產 %d 張、沿用 %d 張、失敗 %d 張" % (t_made, t_skipped, t_failed))
    # 清舊照片放在最後：對照表都寫好了、而且這次沒有任何下載失敗才清，
    # 中途出錯時寧可留著舊檔，也不要讓對照表指到已刪掉的照片
    if stat["fail"] == 0:
        swept = sweep_unused(gallery_map)
        print("  清掉已經沒有商品用到的舊照片：%d 個檔案（含縮圖）" % swept)
    else:
        print("  這次有照片下載失敗，先不清舊照片（下次全部成功時會再清）")
    print("  已濾除瑕疵／出清款：%d 個規格" % sum(len(d[2]) for d in dropped_report))
    print("  永久不上架照片：清單 %d 張、本次擋下或清除 %d 個檔案" % (len(EXCLUDED_IMAGES), stat["excluded"]))
    print("  對照表：%s" % rel(OUT_MD))


if __name__ == "__main__":
    main()
