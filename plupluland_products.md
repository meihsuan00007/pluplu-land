# PluPlu Land 娃衣選品 — 商品資料檔

> 資料來源：7-11 賣貨便賣場 https://myship.7-11.com.tw/general/detail/GM2605058795102
> 擷取日期：2026-07-14 初建；2026-08-25 依賣場現況全量同步（59 項上架品＋3 項已下架保留展示；#12 已移除缺號）；2026-10-06 新增 #64–#68；2026-10-19 新增 #69–#72；2026-11-30 新增 #73–#81、移除 #65；2026-12-14 新增 #82–#85；2026-12-21 #84 併入 #61、新增 #86（共 83 項），並以 scripts/sync-myship-specs.py 將價格／款式／現貨預購／庫存全部對齊賣場
> 用途：官網商品頁建置（供 Claude Code 讀取）
> 圖片說明：圖片批次下載並壓縮至 `assets/images/products/`（原 CDN 網址對照見 `docs/products/image-map.md`；#30 首圖與 #55/#61/#62/#63 主圖為主理人另行提供之實拍照）；規格圖放 `variants/`

---

## 賣場基本資訊

- **賣場名稱**：PluPlu Land 娃衣選品
- **賣場主圖**：assets/images/products/00-storefront.jpg
- **聯絡方式**：Line@ `@plupluland_tw`

### 特殊優惠
- 收到產品後發限動標記，下次可折 NT$30

### 購物須知
- **現貨商品**：目前單較多，下單後 3–10 個工作天內出貨
- **預購商品**：下單即叫貨，需等 10–20 天，不接急單

### 注意事項
- **訂單規範**：無故取消訂單、未取貨一律黑名單不再交易。未成年者下單即視為已取得法定代理人同意。
- **取貨說明**：開箱請全程錄影！無影片恕無法處理售後。
- **退換商品**：售出後不接受個人因素（如尺寸、不喜歡）退換貨；除非商品有瑕疵，否則無 7 天鑑賞期。螢幕顯示及手作個體差異可能產生色差，非瑕疵，完美主義者請斟酌。
- **重新寄送**：若遭退回需重寄，請先匯款商品全額及運費。

---

## 商品列表

<!-- 欄位說明：
  - price: 售價（NT$）
  - original_price: 原價（NT$），與售價相同代表無折扣
  - status: 販售狀態（販售中 / 無庫存）
  - variants: 規格列表，格式「供貨方式｜規格名稱｜$價格｜庫存備註」（$價格為該款式售價，彈窗款式切換連動顯示）
  - image: 商品主圖 URL
-->

### 01.【日本livheart正貨】捏捏倉鼠玩偶 はむにぎり療癒小勞贖🐹
- **price**: 550
- **original_price**: 550
- **status**: 販售中
- **image**: assets/images/products/01-livheart-hamster-plush.jpg
- **variants**:
  - 現貨｜芝麻灰鼠仔｜$550
  - 現貨｜麻糬白鼠仔｜$550｜無庫存
  - 現貨｜黃豆米鼠仔｜$550｜無庫存
  - 現貨｜醬糰棕鼠仔｜$550｜無庫存

### 02.【織女手工系列】毛茸茸訂做兔耳帽（不含娃娃本體）
- **price**: 390
- **original_price**: 390
- **status**: 無庫存
- **image**: assets/images/products/02-knit-ear-hat.jpg
- **variants**:
  - 預購｜兔耳帽訂製色（需加Line確認後再下單）｜$390｜無庫存
  - 現貨｜奶白色（圖片色）｜$390｜無庫存

### 03. 😴好眠套組（睡衣＆懶骨頭可拆買）（不含娃娃本體）
- **price**: 190
- **price_max**: 290
- **original_price**: 190
- **status**: 販售中
- **image**: assets/images/products/03-sleep-set.jpg
- **variants**:
  - 現貨｜粉藍天使睡衣（含小帽帽）｜$190
  - 現貨｜粉紅天使睡衣（含小帽帽）｜$190
  - 現貨｜粉藍懶骨頭（含小枕頭）｜$290
  - 現貨｜粉紅懶骨頭（含小枕頭）｜$290

### 04. 元氣少女套裝（含鵝黃襯衫+氧氣感淺藍紗裙）（不含娃娃本體）
- **price**: 210
- **original_price**: 210
- **status**: 販售中
- **image**: assets/images/products/04-shirt-skirt-set.jpg
- **variants**:
  - 現貨｜元氣少女套裝｜$210

### 05. 百搭打底長版上衣（不含娃娃本體）
- **price**: 60
- **original_price**: 70
- **status**: 販售中（特價）
- **image**: assets/images/products/05-longline-top.jpg
- **variants**:
  - 現貨｜灰白格｜$60
  - 現貨｜白底黑點｜$60
  - 現貨｜紅白格｜$60
  - 現貨｜深藍白格｜$60
  - 現貨｜棕白格｜$60
  - 現貨｜黑白格｜$60
  - 現貨｜綠白格｜$60
  - 現貨｜淺藍白格｜$60
  - 現貨｜白底紅點｜$70｜無庫存
  - 現貨｜紅底白點｜$70｜無庫存

### 06. 雙層緹花蛋糕裙（不含娃娃本體）
- **price**: 75
- **original_price**: 90
- **status**: 販售中（特價）
- **image**: assets/images/products/06-tiered-jacquard-skirt.jpg
- **variants**:
  - 現貨｜暖陽黃｜$75
  - 現貨｜晨霧綠｜$75
  - 現貨｜初綻粉｜$75
  - 現貨｜奶油米｜$75
  - 現貨｜晴空藍｜$75
  - 現貨｜深夜黑｜$75

### 07. 斜背牛角包（不含娃娃本體）
- **price**: 290
- **original_price**: 290
- **status**: 販售中
- **image**: assets/images/products/07-handknit-horn-bag.jpg
- **variants**:
  - 現貨｜黑｜$290
  - 現貨｜白｜$290
  - 現貨｜深棕｜$290｜無庫存

### 08.【韓國直送】珍珠項鍊（不含娃娃本體）
- **price**: 150
- **price_max**: 200
- **original_price**: 150
- **status**: 無庫存
- **image**: assets/images/products/08-pearl-necklace.jpg
- **variants**:
  - 現貨｜經典正圓｜$200｜無庫存
  - 現貨｜蝴蝶吊墜｜$200｜無庫存
  - 現貨｜愛心吊墜｜$200｜無庫存
  - 現貨｜不規則香檳色｜$150｜無庫存

### 09. 小香風洋裝（不含娃娃本體）
- **price**: 120
- **price_max**: 130
- **original_price**: 120
- **status**: 販售中
- **image**: assets/images/products/09-tweed-dress.jpg
- **variants**:
  - 現貨｜小香風洋裝 - 長版藍｜$130
  - 現貨｜小香風洋裝 - 短版綠｜$120
  - 現貨｜小香風洋裝 - 短版棕｜$120
  - 現貨｜小香風洋裝 - 長版紫｜$130｜無庫存

### 10. 工作圍兜兜（不含娃娃本體）
- **price**: 30
- **original_price**: 38
- **status**: 販售中（特價）
- **image**: assets/images/products/10-work-apron.jpg
- **variants**:
  - 現貨｜米色｜$30

### 11. 率性牛仔吊帶褲（不含娃娃本體）
- **price**: 130
- **original_price**: 130
- **status**: 無庫存
- **image**: assets/images/products/11-denim-overalls.jpg
- **variants**:
  - 現貨｜淺藍｜$130｜無庫存

### 13.【織女手工系列】水果露耳帽帽（不含娃娃本體）
- **price**: 290
- **original_price**: 290
- **status**: 無庫存
- **image**: assets/images/products/13-fruit-earflap-hat.jpg
- **variants**:
  - 現貨｜蘋果｜$290｜無庫存
  - 現貨｜蜜桃｜$290｜無庫存

### 14.【韓國直送】🍎蘋果小波浪寶寶髮帶（露耳款）（不含娃娃本體）
- **price**: 130
- **original_price**: 130
- **status**: 無庫存
- **image**: assets/images/products/14-strawberry-headband.jpg
- **variants**:
  - 現貨｜蘋果｜$130｜無庫存

### 15.【韓國直送】小精靈三角針織帽（露耳款）（不含娃娃本體）
- **price**: 150
- **original_price**: 150
- **status**: 無庫存
- **image**: assets/images/products/15-elf-triangle-hat.jpg
- **variants**:
  - 現貨｜咖棕｜$150｜無庫存

### 16.【韓國直送】🐥小雞頭套（露耳款）（不含娃娃本體）
- **price**: 130
- **original_price**: 130
- **status**: 無庫存
- **image**: assets/images/products/16-chick-headpiece.jpg
- **variants**:
  - 現貨｜單一規格｜$130｜無庫存

### 17.【韓國直送】探險寶寶套組：針織相機包/針織小棕帽（不含娃娃本體）
- **price**: 95
- **price_max**: 120
- **original_price**: 95
- **status**: 無庫存
- **image**: assets/images/products/17-ski-set.jpg
- **variants**:
  - 現貨｜針織小棕帽｜$120｜無庫存
  - 現貨｜針織相機包｜$95｜無庫存

### 18. 野餐出遊套組🧺：格紋小布包/田園草帽（不含娃娃本體）
- **price**: 40
- **price_max**: 45
- **original_price**: 40
- **status**: 販售中
- **image**: assets/images/products/18-plaid-schoolbag.jpg
- **variants**:
  - 現貨｜格紋小布包 - 紅｜$45
  - 現貨｜格紋小布包 - 藍｜$45
  - 現貨｜格紋小布包 - 粉｜$45
  - 現貨｜遮陽草帽（鼠鼠尺寸）｜$40

### 19.【織女手工系列】飲料提袋（不含娃娃本體）
- **price**: 40
- **original_price**: 40
- **status**: 販售中
- **image**: assets/images/products/19-drink-bag.jpg
- **variants**:
  - 現貨｜肩背珍珠白｜$40
  - 現貨｜【織女手工系列】斜背煦暖桃｜$90｜無庫存
  - 現貨｜【織女手工系列】斜背流光染｜$90｜無庫存
  - 現貨｜【織女手工系列】斜背果韻紅｜$90｜無庫存
  - 現貨｜【織女手工系列】斜背森野綠｜$90｜無庫存
  - 現貨｜【織女手工系列】斜背奶白兔｜$90｜無庫存

### 20. 迷你配件 - 飲料、糖果系列（不含娃娃本體）
- **price**: 20
- **price_max**: 40
- **original_price**: 20
- **status**: 販售中
- **image**: assets/images/products/20-mini-drinks-candy.jpg
- **variants**:
  - 現貨｜【韓國直送】鋁罐飲料｜$40
  - 現貨｜【韓國直送】鋁罐百事｜$20
  - 現貨｜【韓國直送】 鋁罐雪碧｜$20
  - 現貨｜棒棒糖 - 橘紅白｜$30
  - 現貨｜棒棒糖 - 橘黃白｜$30
  - 現貨｜鼠鼠棒棒糖 - 可樂棕｜$25
  - 現貨｜鼠鼠棒棒糖 - 鳳梨黃｜$25
  - 現貨｜【韓國直送】 牛奶｜$20｜無庫存
  - 現貨｜【韓國直送】燒酒｜$30｜無庫存
  - 現貨｜【韓國直送】綠色汽水（吧？）｜$30｜無庫存
  - 現貨｜【韓國直送】鋁罐可樂｜$20｜無庫存
  - 現貨｜【韓國直送】棒棒冰 - 黃綠｜$15｜無庫存
  - 現貨｜【韓國直送】棒棒冰 - 粉紅｜$15｜無庫存
  - 現貨｜【韓國直送】 棒棒冰 - 橘｜$15｜無庫存
  - 現貨｜鼠鼠棒棒糖 - 草莓紅｜$25｜無庫存
  - 現貨｜鼠鼠棒棒糖 - 蜜桃粉｜$25｜無庫存
  - 現貨｜鼠鼠棒棒糖 - 蘇打藍｜$25｜無庫存
  - 現貨｜招財金元寶（含黃色蠟繩）｜$30｜無庫存
  - 現貨｜瓶裝芬達｜$30｜無庫存
  - 現貨｜起司｜$40｜無庫存
  - 現貨｜鋁箔包柳橙汁｜$40｜無庫存

### 21. 細閃燈芯絨洋裝/斗篷（不含娃娃本體）
- **price**: 120
- **price_max**: 180
- **original_price**: 120
- **status**: 販售中
- **image**: assets/images/products/21-velvet-dress-cape.jpg
- **variants**:
  - 現貨｜細閃燈芯絨斗篷｜$180
  - 現貨｜細閃燈芯絨洋裝｜$120

### 22. 田園碎花裙（不含娃娃本體）
- **price**: 120
- **original_price**: 120
- **status**: 販售中
- **image**: assets/images/products/22-floral-skirt.jpg
- **variants**:
  - 現貨｜松露灰棕｜$120
  - 現貨｜栗子咖啡｜$120

### 23. 蕾絲滾邊斗篷（不含娃娃本體）
- **price**: 65
- **original_price**: 65
- **status**: 販售中
- **image**: assets/images/products/23-lace-trim-cape.jpg
- **variants**:
  - 現貨｜棕（配米白色脖圍）｜$65
  - 現貨｜紅格紋｜$65
  - 現貨｜紅｜$65
  - 預購｜棕格紋｜$65｜無庫存

### 24. 文青鈕扣毛衣（不含娃娃本體）
- **price**: 130
- **original_price**: 130
- **status**: 販售中
- **image**: assets/images/products/24-cardigan.jpg
- **variants**:
  - 現貨｜黑｜$130
  - 現貨｜淺藍｜$130

### 25. 公主紗肩帶小香風洋裝（不含娃娃本體）
- **price**: 120
- **original_price**: 140
- **status**: 販售中（特價）
- **image**: assets/images/products/25-princess-tweed-dress.jpg
- **variants**:
  - 現貨｜白｜$120
  - 現貨｜黑｜$140｜無庫存

### 26. 迷你配件 - 珍珠奶茶🧋/水壺💧（不含娃娃本體）
- **price**: 30
- **price_max**: 50
- **original_price**: 30
- **status**: 販售中
- **image**: assets/images/products/26-mini-boba-bottle.jpg
- **variants**:
  - 現貨｜珍珠奶茶｜$50
  - 現貨｜水壺 - 白｜$30
  - 現貨｜水壺 - 藍｜$30｜無庫存
  - 現貨｜奶瓶 - 藍（售完不補）｜$30｜無庫存

### 27. 迷你配件 - 爆米花🍿（不含娃娃本體）
- **price**: 35
- **original_price**: 35
- **status**: 販售中
- **image**: assets/images/products/27-mini-popcorn-console.jpg
- **variants**:
  - 現貨｜爆米花 - 白🤍｜$35
  - 現貨｜爆米花 - 藍💙｜$35
  - 現貨｜爆米花 - 咖🤎｜$35
  - 現貨｜爆米花 - 紅❤️｜$35｜無庫存
  - 現貨｜爆米花 - 粉🩷｜$35｜無庫存

### 28.【韓國直送】小精靈三角針織帽 - 藍（不含娃娃本體）
- **price**: 135
- **original_price**: 135
- **status**: 無庫存
- **image**: assets/images/products/28-elf-triangle-hat-blue.jpg
- **variants**:
  - 現貨｜藍｜$135｜無庫存

### 29. 眼鏡、墨鏡 4.5cm（不含娃娃本體）
- **price**: 30
- **price_max**: 55
- **original_price**: 30
- **status**: 販售中
- **image**: assets/images/products/29-glasses-4-5cm.jpg
- **variants**:
  - 現貨｜眼鏡 - 4.5cm - 透棕框｜$30
  - 現貨｜墨鏡 - 4.5cm - 黑框灰片｜$35
  - 現貨｜眼鏡 - 4.5cm - 黑框透片｜$30
  - 現貨｜眼鏡 - 4.5cm - 透灰｜$30
  - 現貨｜蛙鏡護目鏡 - 4.5cm - 黑｜$55
  - 現貨｜眼鏡 - 4.5cm - 黑框藍片｜$35
  - 現貨｜眼鏡 - 4.5cm - 透框藍片｜$35
  - 現貨｜眼鏡 - 4.5cm - 透框湖綠｜$35
  - 現貨｜墨鏡 - 4.5cm - 白框｜$35
  - 現貨｜眼鏡 - 4.5cm - 棕框茶片｜$35
  - 現貨｜眼鏡 - 4.5cm - 紅藍3D電影院款｜$45
  - 現貨｜眼鏡 - 4.5cm - 豹紋框透片｜$35
  - 現貨｜眼鏡 - 4.5cm - 黑框茶片｜$35｜無庫存

### 30. 眼鏡、墨鏡 6cm（不含娃娃本體）
- **price**: 40
- **price_max**: 60
- **original_price**: 40
- **status**: 販售中
- **image**: assets/images/products/30-glasses-6cm.jpg
- **variants**:
  - 現貨｜眼鏡 - 6cm - 漸層藍粉｜$45
  - 現貨｜眼鏡 - 6cm - 透框湖綠｜$40
  - 現貨｜眼鏡 - 6cm - 透框藍片｜$40
  - 現貨｜眼鏡 - 6cm - 透框粉橘｜$40
  - 現貨｜眼鏡 - 6cm - 黑框藍片｜$40
  - 現貨｜墨鏡 - 6cm - 黑框｜$45
  - 現貨｜眼鏡 - 6cm - 黑框茶片｜$40
  - 現貨｜墨鏡 - 6cm - 白框｜$45
  - 現貨｜眼鏡 - 6cm - 黑框透片（請備註方框或圓框）｜$40
  - 現貨｜護目鏡 - 6cm - 透明｜$60
  - 現貨｜貓眼造型墨鏡 - 6cm - 白框黑片｜$50
  - 預購｜眼鏡 - 6cm - 漸層粉綠｜$40｜無庫存
  - 現貨｜眼鏡 - 6cm - 漸層粉黃（售完不補）｜$40｜無庫存
  - 現貨｜眼鏡 - 6cm - 透棕框｜$40｜無庫存
  - 預購｜眼鏡 - 6cm - 透框茶片｜$45｜無庫存
  - 預購｜眼鏡 - 6cm - 粉框粉片｜$45｜無庫存

### 31. 針織口水巾（不含娃娃本體）
- **price**: 50
- **original_price**: 50
- **status**: 販售中
- **image**: assets/images/products/31-knit-bib.jpg
- **variants**:
  - 現貨｜柑仔白橘｜$50
  - 現貨｜櫻桃黃粉｜$50
  - 現貨｜櫻桃黃白｜$50
  - 現貨｜蝴蝶結黃紫｜$50
  - 現貨｜櫻桃藍白｜$50
  - 現貨｜小花黃粉｜$50
  - 現貨｜櫻桃藍紅｜$50
  - 現貨｜小花粉藍｜$50
  - 現貨｜蝴蝶結白藍｜$50
  - 現貨｜草莓白粉｜$50
  - 現貨｜熊熊藍（售完不補）｜$50｜無庫存
  - 現貨｜寶寶藍｜$50｜無庫存
  - 現貨｜蘋果切片｜$50｜無庫存

### 32.【織女手工系列】清宮頭飾 打造你的鼠鼠後宮（不含娃娃本體）
- **price**: 350
- **price_max**: 420
- **original_price**: 350
- **status**: 販售中
- **image**: assets/images/products/32-qing-headdress.jpg
- **variants**:
  - 預購｜金旗頭（中分彈力繩款）｜$350
  - 預購｜皇帝帽（彈力繩款）｜$350
  - 預購｜莞貴人縹色玉纖纖｜$420
  - 預購｜莞嬪嬛嬛最得朕心｜$390
  - 預購｜瑛貴人三阿哥退下｜$380
  - 預購｜粉旗頭（中分彈力繩款）｜$330｜無庫存
  - 預購｜紫旗頭（中分彈力繩款）｜$330｜無庫存

### 33. 南瓜套裝萬聖節戰袍（不含娃娃本體）
- **price**: 200
- **original_price**: 200
- **status**: 無庫存
- **image**: assets/images/products/33-halloween-pumpkin-bag.jpg
- **variants**:
  - 現貨｜南瓜套裝｜$200｜無庫存

### 34. 蕾絲蝴蝶結洋裝（不含娃娃本體）
- **price**: 150
- **original_price**: 150
- **status**: 販售中
- **image**: assets/images/products/34-lace-bow-dress.jpg
- **variants**:
  - 現貨｜灰｜$150

### 35. 流蘇牛仔洋裝☀️/野餐藤編提籃（不含娃娃本體）
- **price**: 15
- **price_max**: 90
- **original_price**: 15
- **status**: 販售中
- **image**: assets/images/products/35-denim-fringe-dress.jpg
- **variants**:
  - 現貨｜短版｜$90
  - 現貨｜野餐藤編提籃｜$60
  - 現貨｜蝴蝶結+別針（需自行黏，請備註款式A~I）｜$15
  - 現貨｜長版（售完不補）｜$110｜無庫存

### 36. 粉嫩莫內花園裙（不含娃娃本體）
- **price**: 120
- **original_price**: 120
- **status**: 無庫存（賣場已下架，保留展示）
- **image**: assets/images/products/36-lolita-flower-skirt.jpg
- **variants**:
  - 現貨｜粉色花園｜$120｜無庫存
  - 預購｜紫色花園｜$120｜無庫存

### 37. 暖暖針織毛衣（不含娃娃本體）
- **price**: 100
- **price_max**: 130
- **original_price**: 100
- **status**: 販售中
- **image**: assets/images/products/37-knit-sweater.jpg
- **variants**:
  - 現貨｜條紋藍底黃條｜$100
  - 現貨｜細條紋藍白｜$100
  - 現貨｜麻花棕｜$130
  - 現貨｜麻花酒紅｜$130
  - 現貨｜麻花米｜$100｜無庫存
  - 現貨｜灰底白滾邊｜$100｜無庫存

### 38. 小香風披肩，內有兩款（不含娃娃本體）
- **price**: 185
- **original_price**: 185
- **status**: 販售中
- **image**: assets/images/products/38-tweed-shawl.jpg
- **variants**:
  - 現貨｜黑｜$185
  - 現貨｜金絲白（售完不補）｜$150｜無庫存

### 39. 迷你行李箱🧳（不含娃娃本體）
- **price**: 15
- **price_max**: 35
- **original_price**: 15
- **status**: 販售中
- **image**: assets/images/products/39-mini-suitcase.jpg
- **variants**:
  - 現貨｜透明白拉桿｜$15
  - 現貨｜透明黑拉桿｜$35

### 40. 軟Q毛毛圍脖（不含娃娃本體）
- **price**: 30
- **original_price**: 30
- **status**: 販售中
- **image**: assets/images/products/40-plush-slippers.jpg
- **variants**:
  - 現貨｜米白色｜$30
  - 現貨｜栗棕色｜$30

### 41. 應該有防水的雨衣☔️（不含娃娃本體）
- **price**: 70
- **original_price**: 70
- **status**: 無庫存
- **image**: assets/images/products/41-raincoat.jpg
- **variants**:
  - 現貨｜透明熊耳｜$70｜無庫存

### 42. 超軟Q造型頭套（不含娃娃本體）
- **price**: 130
- **price_max**: 140
- **original_price**: 130
- **status**: 販售中
- **image**: assets/images/products/42-soft-headpiece.jpg
- **variants**:
  - 現貨｜咕咕雞｜$130
  - 現貨｜蘋果（含斜背蘋果裝飾）｜$140

### 43. 毛絨絨斗篷披肩（不含娃娃本體）
- **price**: 70
- **original_price**: 80
- **status**: 販售中（特價）
- **image**: assets/images/products/43-fluffy-cape.jpg
- **variants**:
  - 現貨｜莓果紅｜$70
  - 現貨｜森林綠｜$70
  - 現貨｜栗子棕｜$70

### 44.【韓國直送】蘋果托特包，可斜背（不含娃娃本體）
- **price**: 160
- **original_price**: 160
- **status**: 無庫存（賣場已下架，保留展示）
- **image**: assets/images/products/44-strawberry-knit-bag.jpg
- **variants**:
  - 現貨｜紅｜$160｜無庫存

### 45. 夢幻渲染彩紗裙（不含娃娃本體）
- **price**: 190
- **original_price**: 190
- **status**: 無庫存
- **image**: assets/images/products/45-gradient-tulle-dress.jpg
- **variants**:
  - 現貨｜夢幻渲染彩紗裙｜$190｜無庫存

### 46. 花苞吊帶裙🌹（不含娃娃本體）
- **price**: 160
- **original_price**: 160
- **status**: 無庫存
- **image**: assets/images/products/46-flower-suspender-skirt.jpg
- **variants**:
  - 現貨｜粉（售完不補）｜$160｜無庫存

### 47. 仙氣公主澎澎裙（不含娃娃本體）
- **price**: 290
- **original_price**: 290
- **status**: 無庫存（賣場已下架，保留展示）
- **image**: assets/images/products/47-princess-puff-skirt.jpg
- **variants**:
  - 現貨｜粉｜$290｜無庫存

### 48. 針織開襟小外套（不含娃娃本體）
- **price**: 160
- **original_price**: 180
- **status**: 販售中（特價）
- **image**: assets/images/products/48-knit-cardigan.jpg
- **variants**:
  - 現貨｜茉莉白｜$160
  - 現貨｜丁香紫｜$160
  - 現貨｜水仙黃｜$160
  - 現貨｜暮瑰粉｜$160

### 49. 完美版型條紋T（不含娃娃本體）
- **price**: 80
- **original_price**: 80
- **status**: 販售中
- **image**: assets/images/products/49-striped-tee.jpg
- **variants**:
  - 現貨｜灰白｜$80
  - 現貨｜綠白｜$80
  - 現貨｜紅白｜$80
  - 現貨｜深藍白｜$80
  - 現貨｜黑白｜$80
  - 現貨｜棕白｜$80
  - 現貨｜淺藍白｜$80

### 50. 甜美格紋蝴蝶結洋裝（含髮飾）（不含娃娃本體）
- **price**: 190
- **original_price**: 190
- **status**: 販售中
- **image**: assets/images/products/50-plaid-bow-dress.jpg
- **variants**:
  - 現貨｜藍色｜$190
  - 現貨｜黃色｜$190
  - 現貨｜紫色｜$190
  - 現貨｜綠色｜$190
  - 現貨｜粉紅色｜$190｜無庫存

### 51. 點點派對裙╰（*°▽°*）╯（不含娃娃本體）
- **price**: 130
- **original_price**: 130
- **status**: 販售中
- **image**: assets/images/products/51-dot-party-dress.jpg
- **variants**:
  - 現貨｜點點派對裙｜$130

### 52. 樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️（不含娃娃本體）
- **price**: 60
- **price_max**: 90
- **original_price**: 70
- **status**: 販售中（特價）
- **image**: assets/images/products/52-swim-ring.jpg
- **variants**:
  - 現貨｜粉白條紋｜$60
  - 現貨｜任一顏色+小草帽優惠套組（請訂單備註顏色）｜$90
  - 現貨｜樂不濕鼠封底款 - 單顆櫻桃｜$65
  - 現貨｜樂不濕鼠封底款 - 草莓甜甜圈｜$65
  - 現貨｜樂不濕鼠封底款 - 白色獨角獸｜$80
  - 現貨｜樂不濕鼠封底款 - 兩顆櫻桃｜$90
  - 現貨｜西瓜可愛雙面｜$70｜無庫存
  - 現貨｜藍白條紋｜$70｜無庫存
  - 現貨｜樂不濕鼠封底款 - 粉粉火鶴｜$80｜無庫存

### 53. 下班後放鬆浴袍（不含娃娃本體）
- **price**: 90
- **original_price**: 90
- **status**: 無庫存
- **image**: assets/images/products/53-bathrobe.jpg
- **variants**:
  - 現貨｜藍｜$90｜無庫存

### 54.【織女手工系列】溫馴小羊頭套（不含娃娃本體）
- **price**: 180
- **price_max**: 450
- **original_price**: 180
- **status**: 販售中
- **image**: assets/images/products/54-lamb-hood.jpg
- **variants**:
  - 現貨｜溫馴小羊頭套｜$180
  - 現貨｜澎澎洋裝 - 小羊配色｜$300
  - 現貨｜小羊頭套＋澎澎洋裝套裝優惠｜$450

### 55. 范特西小鼠🐹酷帥抽繩帽T（不含娃娃本體）
- **price**: 120
- **original_price**: 120
- **status**: 販售中
- **image**: assets/images/products/55-hoodie.jpg
- **variants**:
  - 現貨｜范特西紅｜$120
  - 現貨｜芥末黃｜$120
  - 現貨｜街頭灰｜$120
  - 現貨｜酷帥黑｜$120｜無庫存

### 56. 魔術大空間帆布斜背包（不含娃娃本體）
- **price**: 50
- **original_price**: 70
- **status**: 販售中（特價）
- **image**: assets/images/products/56-messenger-bag.jpg
- **variants**:
  - 現貨｜粉｜$50
  - 現貨｜黃｜$50
  - 現貨｜藍｜$70｜無庫存

### 57. 迷你配件 - 有聲相機（不含娃娃本體）
- **price**: 120
- **price_max**: 150
- **original_price**: 120
- **status**: 販售中
- **image**: assets/images/products/57-toy-camera.jpg
- **variants**:
  - 現貨｜黑相機・黑色蠟繩｜$120
  - 現貨｜黑相機・淺棕蠟繩｜$120
  - 現貨｜黑相機・深咖蠟繩｜$120
  - 現貨｜黑相機・蠟繩隨機出貨｜$120
  - 現貨｜棕相機・黑色蠟繩｜$150
  - 現貨｜棕相機・淺棕蠟繩｜$150
  - 現貨｜棕相機・深咖蠟繩｜$150
  - 現貨｜棕相機・蠟繩隨機出貨｜$150

### 58.【韓國直送】🌼雛菊小波浪寶寶髮帶（露耳款）（不含娃娃本體）
- **price**: 140
- **original_price**: 140
- **status**: 無庫存
- **image**: assets/images/products/58-daisy-headband.jpg
- **variants**:
  - 現貨｜藍｜$140｜無庫存
  - 現貨｜粉｜$140｜無庫存
  - 現貨｜白｜$140｜無庫存

### 59.【韓國直送】🌻波浪花花帽（露耳款）（不含娃娃本體）
- **price**: 90
- **original_price**: 90
- **status**: 無庫存
- **image**: assets/images/products/59-wave-flower-hat.jpg
- **variants**:
  - 現貨｜橘色｜$90｜無庫存

### 60. 活力素色T-shirt（不含娃娃本體）
- **price**: 70
- **original_price**: 100
- **status**: 販售中（特價）
- **image**: assets/images/products/60-plain-tee.jpg
- **variants**:
  - 現貨｜素色T - shirt - 淺綠｜$70
  - 現貨｜素色T - shirt - 淺藍綠｜$100｜無庫存
  - 現貨｜素色T - shirt - 深藍｜$100｜無庫存
  - 現貨｜素色T - shirt - 派大星粉｜$100｜無庫存
  - 現貨｜素色T - shirt - 黃｜$100｜無庫存

### 61.【織女手工系列】小胖蜂套裝🐝（不含娃娃本體）
- **price**: 490
- **original_price**: 490
- **status**: 無庫存
- **image**: assets/images/products/61-bee-set.jpg
- **variants**:
  - 現貨｜洋裝款｜$490｜無庫存
  - 現貨｜蜜蜂套裝｜$490｜無庫存

### 62. 貴族千鳥格裙（不含娃娃本體）
- **price**: 70
- **original_price**: 90
- **status**: 販售中（特價）
- **image**: assets/images/products/62-houndstooth-skirt.jpg
- **variants**:
  - 現貨｜粉｜$70
  - 現貨｜棕｜$70
  - 現貨｜綠｜$70
  - 現貨｜紅｜$90｜無庫存

### 63. 馬海毛質感毛衣（不含娃娃本體）
- **price**: 80
- **original_price**: 90
- **status**: 販售中（特價）
- **image**: assets/images/products/63-mohair-sweater.jpg
- **variants**:
  - 現貨｜粉紅｜$80
  - 現貨｜深咖｜$80
  - 現貨｜淺藍｜$80
  - 現貨｜緋紅｜$80
  - 現貨｜奶白｜$90｜無庫存
  - 現貨｜霧灰｜$90｜無庫存

### 64.【織女手工系列】三角頭巾（不含娃娃本體）
- **price**: 140
- **original_price**: 140
- **status**: 販售中
- **image**: assets/images/products/64-triangle-kerchief.jpg
- **variants**:
  - 現貨｜三角頭巾 - 奶白｜$140
  - 預購｜三角頭巾 - 霧藍｜$140
  - 現貨｜三角頭巾 - 粉紫｜$140
  - 現貨｜三角頭巾 - 芥綠｜$140
  - 現貨｜三角頭巾 - 墨綠｜$140

### 66.【泰國訂製手工系列】傳統泰服（不含娃娃本體）
- **price**: 620
- **price_max**: 630
- **original_price**: 620
- **status**: 販售中
- **image**: assets/images/products/66-thai-outfit.jpg
- **variants**:
  - 現貨｜宮廷絳紅 - 褲裝｜$630
  - 現貨｜琉璃冰晶 - 褲裝｜$630
  - 現貨｜奶霜薄荷 - 褲裝｜$630
  - 現貨｜初陽暖金 - 褲裝｜$630
  - 現貨｜奶霜薄荷 - 裙裝｜$620
  - 現貨｜初陽暖金 - 裙裝｜$620
  - 現貨｜午夜星幕 - 裙裝｜$620
  - 現貨｜琉璃冰晶 - 裙裝｜$620
  - 現貨｜朱閣絳紗 - 裙裝｜$620
  - 現貨｜桃之夭夭 - 裙裝｜$620
  - 現貨｜青宮御苑 - 褲裝｜$620
  - 現貨｜暮霧煙紫 - 褲裝｜$620
  - 現貨｜金閣粉黛 - 裙裝｜$620
  - 現貨｜翡翠白玉 - 裙裝｜$620
  - 現貨｜金殿墨錦 - 裙裝｜$620
  - 現貨｜銀月丁香 - 裙裝｜$620｜無庫存

### 67. 飄飄紗裙（不含娃娃本體）
- **price**: 95
- **original_price**: 95
- **status**: 販售中
- **image**: assets/images/products/67-tulle-skirt.jpg
- **variants**:
  - 現貨｜白色｜$95

### 68. 2.5公分帥氣領帶（不含娃娃本體）
- **price**: 35
- **original_price**: 35
- **status**: 販售中
- **image**: assets/images/products/68-necktie.jpg
- **variants**:
  - 現貨｜黑｜$35
  - 現貨｜藍白斜紋｜$35
  - 現貨｜綠白斜紋｜$35
  - 現貨｜紅白斜紋｜$35
  - 現貨｜棕白斜紋｜$35
  - 現貨｜藏青白斜紋｜$35

### 69. 超好用小工具 - 小毛梳（不含娃娃本體）
- **price**: 10
- **price_max**: 60
- **original_price**: 10
- **status**: 販售中
- **image**: assets/images/products/69-mini-comb.jpg
- **variants**:
  - 現貨｜透明｜$10
  - 現貨｜收納盒（不含小毛梳）｜$50
  - 現貨｜收納盒（含小毛梳）｜$60

### 70.【手工訂製系列】清宮小鼠服（不含娃娃本體）
- **price**: 890
- **original_price**: 890
- **status**: 販售中
- **image**: assets/images/products/70-qing-outfit.jpg
- **variants**:
  - 預購｜惠嬪我就不能醉一回嗎｜$890
  - 預購｜莞嬪嬛嬛最得朕心｜$890
  - 預購｜華妃那就賞夏常在一丈紅吧｜$890
  - 預購｜瑛貴人三阿哥退下｜$890
  - 現貨｜浣碧又著粉鞋未免俗氣｜$890
  - 預購｜皇貴妃/皇上配色｜$890
  - 現貨｜水光浮荷影｜$890
  - 預購｜莞貴人縹色玉纖纖｜$890｜無庫存
  - 現貨｜刀鋒寶貝是我生性就不愛笑｜$890｜無庫存
  - 預購｜熹貴妃讓我覺得5B2C｜$890｜無庫存
  - 現貨｜粉色嬌嫩｜$890｜無庫存

### 71. 亞麻圓領洋裝（不含娃娃本體）
- **price**: 155
- **original_price**: 155
- **status**: 販售中
- **image**: assets/images/products/71-linen-dress.jpg
- **variants**:
  - 現貨｜粉｜$155
  - 現貨｜藍｜$155

### 72.【泰國訂製手工系列】條紋睡衣三件套（不含娃娃本體）
- **price**: 470
- **original_price**: 470
- **status**: 販售中
- **image**: assets/images/products/72-striped-pajamas.jpg
- **variants**:
  - 現貨｜粉橘｜$470
  - 現貨｜藍｜$470
  - 現貨｜粉｜$470
  - 現貨｜綠｜$470
  - 現貨｜黃｜$470｜無庫存

### 73.【織女手工系列】戴著珍珠耳環的小鼠頭巾（不含娃娃本體）
- **price**: 160
- **original_price**: 160
- **status**: 無庫存
- **image**: assets/images/products/73-pearl-earring-headscarf.jpg
- **variants**:
  - 預購｜戴著珍珠耳環的小鼠頭巾｜$160｜無庫存

### 74. 麂皮保暖飛行帽（不含娃娃本體）
- **price**: 155
- **original_price**: 155
- **status**: 販售中
- **image**: assets/images/products/74-aviator-hat.jpg
- **variants**:
  - 現貨｜棕｜$155

### 75. 胖呼呼蝴蝶翅膀（不含娃娃本體）
- **price**: 60
- **original_price**: 60
- **status**: 販售中
- **image**: assets/images/products/75-butterfly-wings.jpg
- **variants**:
  - 現貨｜粉蝶｜$60
  - 現貨｜藍蝶｜$60
  - 現貨｜黃蝶｜$60
  - 現貨｜白蝶｜$60
  - 現貨｜紫蝶（售完不補）｜$60｜無庫存

### 76. 休閒吊帶褲（不含娃娃本體）
- **price**: 190
- **original_price**: 190
- **status**: 販售中
- **image**: assets/images/products/76-casual-overalls.jpg
- **variants**:
  - 現貨｜卡其｜$190

### 77.【泰國訂製手工系列】精靈套裝 - 聖誕限定（不含娃娃本體）
- **price**: 580
- **original_price**: 580
- **status**: 無庫存
- **image**: assets/images/products/77-christmas-elf-set.jpg
- **variants**:
  - 現貨｜洋裝款｜$580｜無庫存
  - 現貨｜褲裝款｜$580｜無庫存

### 78.【泰國訂製手工系列】完美剪裁褲（不含娃娃本體）
- **price**: 220
- **original_price**: 220
- **status**: 販售中
- **image**: assets/images/products/78-tailored-pants.jpg
- **variants**:
  - 現貨｜白｜$220
  - 現貨｜米白｜$220
  - 現貨｜黑｜$220
  - 現貨｜藏青｜$220

### 79.【泰國訂製手工系列】認真運動服套裝（不含娃娃本體）
- **price**: 500
- **original_price**: 500
- **status**: 販售中
- **image**: assets/images/products/79-sport-set.jpg
- **variants**:
  - 現貨｜全白褲裝｜$500
  - 現貨｜湖水綠褲裝｜$500
  - 現貨｜黑褲裝｜$500
  - 現貨｜藏青褲裝｜$500
  - 現貨｜酒紅褲裝｜$500｜無庫存
  - 現貨｜淺藍褲裝｜$500｜無庫存

### 80. 棉花糖被窩（含枕頭）☁️💤（不含娃娃本體）
- **price**: 200
- **original_price**: 200
- **status**: 販售中
- **image**: assets/images/products/80-marshmallow-bed.jpg
- **variants**:
  - 現貨｜棉花糖被窩｜$200

### 81.【泰國訂製手工系列】乖乖換制服上學套裝（不含娃娃本體）
- **price**: 450
- **original_price**: 450
- **status**: 販售中
- **image**: assets/images/products/81-school-uniform-set.jpg
- **variants**:
  - 現貨｜白襯衫+藏青褲｜$450
  - 現貨｜白襯衫+黑褲｜$450
  - 現貨｜藍白條紋襯衫+藏青褲｜$450
  - 現貨｜藍白條紋襯衫+黑褲｜$450
  - 現貨｜淺藍襯衫+藏青褲｜$450
  - 現貨｜淺藍襯衫+黑褲｜$450

### 82.【織女手工系列】綁繃帶的梵谷小鼠（不含娃娃本體）
- **price**: 420
- **original_price**: 420
- **status**: 無庫存
- **image**: assets/images/products/82-van-gogh-bandage.jpg
- **variants**:
  - 預購｜綁繃帶的梵谷小鼠｜$420｜無庫存

### 83.【織女手工系列】遛鼠兜風網袋（不含娃娃本體）
- **price**: 240
- **original_price**: 240
- **status**: 販售中
- **image**: assets/images/products/83-mesh-carrier.jpg
- **variants**:
  - 現貨｜蝶豆花冰茶（無金屬扣）｜$240
  - 現貨｜海鹽奶蓋（無金屬扣）｜$240
  - 現貨｜檸檬蘇打（無金屬扣）｜$240
  - 現貨｜葡萄果昔（無金屬扣）｜$240｜無庫存

### 85. 讓你的小鼠成為澀谷辣妹ギャル吧！（不含娃娃本體）
- **price**: 35
- **price_max**: 120
- **original_price**: 35
- **status**: 販售中
- **image**: assets/images/products/85-shibuya-gal.jpg
- **variants**:
  - 現貨｜豹紋小洋裝｜$120
  - 現貨｜眼鏡 - 4.5cm - 豹紋框透片｜$35
  - 現貨｜星星腰帶兩件套｜$50｜無庫存
  - 現貨｜馬海毛質感毛衣 - 深咖｜$90｜無庫存

### 86.【織女手工系列】蜜桃遮陽髮帶（不含娃娃本體）
- **price**: 180
- **original_price**: 180
- **status**: 無庫存
- **image**: assets/images/products/86-peach-sun-headband.jpg
- **variants**:
  - 現貨｜蜜桃遮陽髮帶｜$180｜無庫存

---

## 給 Claude Code 的實作備註

1. **圖片**：主圖與規格圖皆已下載至 `assets/images/products/`（規格圖在 `variants/`，檔名 `{編號}_{規格名}.jpg`）。
2. **無庫存規格**：規格列表中標註「無庫存」者，官網顯示為「售完」不可選。
3. **供貨方式**：「現貨」出貨 3–10 個工作天、「預購」需 10–20 天，商品頁顯示對應出貨說明。
4. **共 83 項商品**：其中 16 項整品項無庫存（#08、#13、#14、#15、#16、#17、#28、#36、#41、#44、#45、#46、#47、#53、#58、#59）；#36、#44、#47 為賣場已下架之保留展示品。
5. **特價商品**：以 status「販售中（特價）」標示（賣場規格價低於原價者）。
