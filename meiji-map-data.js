/* ============================================================================
   meiji-map-data.js — 明治大学「明治生のミカタ」キャンパスマップ用データ
   ============================================================================
   作成: 2026-12-16 (調査・制作フェーズ / マップ担当)
   目的: 4キャンパスとも Eito 提供の公式キャンパスマップ画像 +
         建物ピンで 4キャンパス（駿河台・和泉・生田・中野）の
         マップを実現する。
   使い方: index.html のメインスクリプト（<script>(function(){ "use strict";
         var PERIODS = ... のブロック）の直前で
         <script src="meiji-map-data.js"></script> として読み込む。
         window.MEIJI_MAP として公開される。アプリ側の IIFE からは
         window.MEIJI_MAP を経由して参照する（グローバル汚染はこれ1つだけ）。

   出典の原則:
   - 建物名・配置・住所・電話番号・最寄り駅はすべて明治大学公式情報で確認済み。
     出典URLは MAP-SPEC-2026-12-16.md に一覧化してある。
   - 公式マップ画像：2026-12-17、Eito 本人が提供した公式キャンパスマップ
     画像（駿河台・和泉・生田・中野）を使い、建物ピンを重ねる。Eito の指示による。
     中野は同日追加で提供された。公式ページへのリンクも維持する。
     ピン座標は提供画像を目視して決めた概略位置（%）。猿楽町校舎・
     米沢嘉博記念図書館は公式画像に表示がなく位置を特定できないため
     ピンなし（建物一覧・チップには載り、名前の表示は従来どおり）。
   - 教室→建物の対応は courses-rich の note「地区:X。」を正解データとして
     実測し、light データ (21,295件) でカバレッジを検証済み。
     検証結果はファイル末尾の COVERAGE を参照。
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* 1. キャンパス                                                       */
  /* ------------------------------------------------------------------ */
  /* center: アプリ既存の GEO_CAMPUS 値（ジオコーダ近似・Eito確認待ちのまま継承）。
     geoBox は center を中心に緯度 ±0.0045° / 経度 ±0.0045° とする。
     旧 MAP_GEO_BOX (駿河台のみ, lat 35.6802-35.6892 / lon 139.7268-139.7378)
     は中心が GEO_CAMPUS と一致しない（約1.5kmずれている）ため本データで置き換える。
     出席管理のジオフェンス判定そのものは本ファイルでは変更しない。 */
  var CAMPUSES = {
    surugadai: {
      id: "surugadai", name: "駿河台", nameEn: "Surugadai",
      address: "〒101-8301 東京都千代田区神田駿河台1-1",
      tel: "03-3296-4545",
      station: "御茶ノ水駅（JR・丸ノ内線）徒歩約3分／新御茶ノ水駅（千代田線）徒歩約5分／神保町駅（三田・新宿・半蔵門線）徒歩約5分",
      mapUrl: "https://www.meiji.ac.jp/koho/campus_guide/suruga/campus.html",
      center: { lat: 35.6979661, lon: 139.7612914 }
    },
    izumi: {
      id: "izumi", name: "和泉", nameEn: "Izumi",
      address: "〒168-8555 東京都杉並区永福1-9-1",
      tel: "03-5300-1121",
      station: "明大前駅（京王線・井の頭線）徒歩約5分",
      mapUrl: "https://www.meiji.ac.jp/koho/campus_guide/izumi/campus.html",
      center: { lat: 35.6711328, lon: 139.6481328 }
    },
    ikuta: {
      id: "ikuta", name: "生田", nameEn: "Ikuta",
      address: "〒214-8571 神奈川県川崎市多摩区東三田1-1-1",
      tel: "044-934-7171",
      station: "小田急線 生田駅 南口 徒歩約10分",
      mapUrl: "https://www.meiji.ac.jp/koho/campus_guide/ikuta/campus.html",
      center: { lat: 35.61281, lon: 139.5486683 }
    },
    nakano: {
      id: "nakano", name: "中野", nameEn: "Nakano",
      address: "〒164-8525 東京都中野区中野4-21-1",
      tel: "03-5343-8000",
      station: "JR中野駅 北口 徒歩約8分",
      mapUrl: "https://www.meiji.ac.jp/koho/campus_guide/nakano/campus.html",
      center: { lat: 35.7066708, lon: 139.6592747 }
    },
    /* 4キャンパス以外。黒川農場は生田キャンパスとは別の農場で、略図SVGの対象外。
       マップではなくテキストカードで案内する。 */
    kurokawa: {
      id: "kurokawa", name: "黒川農場", nameEn: "Kurokawa Farm",
      address: "神奈川県川崎市麻生区黒川（生田キャンパスとは別の農場です）",
      tel: "", station: "",
      mapUrl: "", center: null, noMap: true
    }
  };
  var CAMPUS_ORDER = ["surugadai", "izumi", "ikuta", "nakano"];
  var GEO_HALF = 0.0045; /* 約500m。旧ボックス幅(約1km)と同程度 */

  function geoBoxFor(campusId) {
    var c = CAMPUSES[campusId];
    if (!c || !c.center) return null;
    return {
      latMin: c.center.lat - GEO_HALF, latMax: c.center.lat + GEO_HALF,
      lonMin: c.center.lon - GEO_HALF, lonMax: c.center.lon + GEO_HALF
    };
  }
  /* 現在地ピンをSVG上の % 位置に換算する（既存 mapGeoOnOpen と同じ等距円筒投影）。
     戻り値 {x, y} は 0-100 の百分率。ボックス外なら null。 */
  function pinPercent(lat, lon, campusId) {
    var b = geoBoxFor(campusId);
    if (!b) return null;
    if (lat < b.latMin || lat > b.latMax || lon < b.lonMin || lon > b.lonMax) return null;
    return {
      x: (lon - b.lonMin) / (b.lonMax - b.lonMin) * 100,
      y: (b.latMax - lat) / (b.latMax - b.latMin) * 100
    };
  }

  /* ------------------------------------------------------------------ */
  /* 2. 建物                                                             */
  /* ------------------------------------------------------------------ */
  /* key: キャンパス接頭辞付きのグローバル一意キー。SVG の data-bldg と一致させる。
     kind: "classroom" = 教室が割り当てられる建物（room 解決の到達先）
           "sports"    = 体育施設（room 解決の到達先だが教室ではない）
           "other"     = 教室の割り当てがない建物（建物一覧のみ）
     svg: 略図SVG内にブロックがあるか。false の建物は建物一覧のみに載る。
     floors: 教室のある階（公式情報で確認できた範囲。未確認は ""）。 */
  var BUILDINGS = {
    surugadai: [
      { key: "s-liberty",        name: "リバティタワー",        short: "リバティタワー", kind: "classroom", svg: true,  floors: "地下1階〜16階（教室）", note: "23階建て。教室は 1xxx 番台（1階=1桁目が1）" },
      { key: "s-bldg12",         name: "12号館",                short: "12号館",          kind: "classroom", svg: true,  floors: "", note: "教室は 2xxx 番台" },
      { key: "s-academycommon",  name: "アカデミーコモン",      short: "アカデミーコモン", kind: "classroom", svg: true,  floors: "", note: "教室は 3xxx 番台。1階に cafe Pensee、博物館・阿久悠記念館" },
      { key: "s-global",         name: "グローバルフロント",    short: "グローバルフロント", kind: "classroom", svg: true,  floors: "", note: "教室は 4xxx 番台。1階グローバルホール" },
      { key: "s-kenkyuto",       name: "研究棟",                short: "研究棟",          kind: "other", svg: true,  floors: "", note: "1階に子どものこころクリニック" },
      { key: "s-daigakukaikan",  name: "大学会館",              short: "大学会館",        kind: "other", svg: true,  floors: "", note: "2階に学生相談室（駿河台）" },
      { key: "s-bldg10",         name: "10号館",                short: "10号館",          kind: "other", svg: true,  floors: "", note: "" },
      { key: "s-bldg14",         name: "14号館",                short: "14号館",          kind: "other", svg: true,  floors: "", note: "" },
      { key: "s-shikonkan",      name: "紫紺館",                short: "紫紺館",          kind: "other", svg: true,  floors: "", note: "" },
      { key: "s-sarugaku",       name: "猿楽町校舎",            short: "猿楽町校舎",      kind: "other", svg: true,  floors: "", note: "" },
      { key: "s-manga",          name: "米沢嘉博記念図書館・現代マンガ図書館", short: "米沢嘉博記念図書館", kind: "other", svg: true, floors: "", note: "" }
    ],
    izumi: [
      { key: "i-first",      name: "第一校舎",              short: "第一校舎",        kind: "classroom", svg: true,  floors: "2階 202〜214／3階 301〜317／4階 401〜415", note: "教室は 3桁番号（1桁目=階）。2階に学生相談室（和泉）" },
      { key: "i-media",      name: "メディア棟",            short: "メディア棟",      kind: "classroom", svg: true,  floors: "", note: "教室は M+3桁（M201 など）" },
      { key: "i-learningsq", name: "ラーニングスクエア",    short: "ラーニングスクエア", kind: "classroom", svg: true, floors: "", note: "教室は LS+3桁（LS402 など）" },
      { key: "i-liaison",    name: "リエゾン棟",            short: "リエゾン棟",      kind: "classroom", svg: true,  floors: "1階 L1・L2・L3・L5・L6／3階 L9", note: "教室は L1〜L6・L9" },
      { key: "i-library",    name: "和泉図書館",            short: "和泉図書館",      kind: "other", svg: true,  floors: "", note: "" },
      { key: "i-izumonomori", name: "和泉の杜",             short: "和泉の杜",        kind: "other", svg: true,  floors: "", note: "学生食堂" },
      { key: "i-gym",        name: "体育館（西棟・東棟）",  short: "体育館",          kind: "sports", svg: true,  floors: "", note: "体育施設・サブホール・メインホール・柔道場・剣道場など。グラウンド併設" },
      { key: "i-mgv",        name: "MGV（Meiji Global Village）", short: "MGV",        kind: "other", svg: true,  floors: "", note: "" },
      { key: "i-koseikaikan", name: "厚生会館（明大マート）", short: "厚生会館",       kind: "other", svg: true,  floors: "", note: "売店（明大マート）" },
      { key: "i-kenkyuto",   name: "研究棟",                short: "研究棟",          kind: "other", svg: true,  floors: "", note: "" },
      { key: "i-kenkyuto2",  name: "第二研究棟",            short: "第二研究棟",      kind: "other", svg: true,  floors: "", note: "" },
      { key: "i-club2",      name: "第二学生会館",          short: "第二学生会館",    kind: "other", svg: true,  floors: "", note: "" },
      { key: "i-clubA",      name: "部室センターA棟",       short: "部室センターA棟", kind: "other", svg: true,  floors: "", note: "" }
    ],
    ikuta: [
      { key: "k-first-1",    name: "第一校舎1号館",         short: "第一校舎1号館",   kind: "other", svg: true,  floors: "", note: "農学部エリア A" },
      { key: "k-first-2",    name: "第一校舎2号館",         short: "第一校舎2号館",   kind: "classroom", svg: true, floors: "", note: "農学部エリア B。教室は 2-xxx 番台" },
      { key: "k-first-3",    name: "第一校舎3号館",         short: "第一校舎3号館",   kind: "classroom", svg: true, floors: "", note: "農学部エリア C。教室は 3-xxx 番台" },
      { key: "k-first-4",    name: "第一校舎4号館",         short: "第一校舎4号館",   kind: "classroom", svg: true, floors: "", note: "農学部エリア D。教室は 4-xxx 番台" },
      { key: "k-first-5",    name: "第一校舎5号館",         short: "第一校舎5号館",   kind: "other", svg: true,  floors: "", note: "農学部エリア E" },
      { key: "k-first-6",    name: "第一校舎6号館",         short: "第一校舎6号館",   kind: "classroom", svg: true, floors: "", note: "教室は 6-xxx 番台" },
      { key: "k-central",    name: "中央校舎",              short: "中央校舎",        kind: "other", svg: true,  floors: "", note: "2階に学生相談室（生田）" },
      { key: "k-bldg-a",     name: "第二校舎A館",           short: "第二校舎A館",     kind: "classroom", svg: true, floors: "", note: "教室は A+3〜4桁（A201 など）" },
      { key: "k-bldg-d",     name: "第二校舎D館",           short: "第二校舎D館",     kind: "classroom", svg: true, floors: "", note: "教室は D+3桁（D201 など）" },
      { key: "k-bldg-4",     name: "第二校舎4号館",         short: "第二校舎4号館",   kind: "other", svg: true,  floors: "", note: "理工学部エリア G" },
      { key: "k-bldg-5",     name: "第二校舎5号館",         short: "第二校舎5号館",   kind: "other", svg: true,  floors: "", note: "理工学部エリア H" },
      { key: "k-bldg-6",     name: "第二校舎6号館",         short: "第二校舎6号館",   kind: "other", svg: true,  floors: "", note: "理工学部エリア I" },
      { key: "k-centerforest", name: "センターフォレスト",  short: "センターフォレスト", kind: "classroom", svg: true, floors: "1階〜3階に生田図書館", note: "教室は CF+3桁（CF201 など）。生田図書館は1階〜3階" },
      { key: "k-cafeteria",  name: "食堂館スクエア21",      short: "食堂館スクエア21", kind: "other", svg: true,  floors: "", note: "学生食堂" },
      { key: "k-studenthall", name: "学生会館・32号棟",     short: "学生会館",        kind: "other", svg: true,  floors: "", note: "" },
      { key: "k-noborito",   name: "登戸研究所資料館",      short: "登戸研究所資料館", kind: "other", svg: true,  floors: "", note: "" },
      { key: "k-rsc",        name: "地域産学連携研究センター", short: "地域産学連携研究センター", kind: "other", svg: true, floors: "", note: "" },
      { key: "k-minamihokujo", name: "南圃場",               short: "南圃場",          kind: "other", svg: true,  floors: "", note: "圃場（農場）。緑地として表示" },
      { key: "k-gym",        name: "体育館",                short: "体育館",          kind: "sports", svg: true,  floors: "", note: "体育施設。グラウンド・テニスコート併設" }
    ],
    nakano: [
      { key: "n-high",    name: "高層棟",                  short: "高層棟",          kind: "classroom", svg: true,  floors: "1階 多目的室109／2階 201〜208／3階 301〜314／4階 402〜414／5階 501〜516／6階 研究セミナー室／13階 1302／14階 1404・1427", note: "教室は 3桁番号（1桁目=階）・1302・1404・1427。1階にラーニング・ラウンジ、6階にクロスフィールドラウンジ" },
      { key: "n-low",     name: "低層棟",                  short: "低層棟",          kind: "classroom", svg: true,  floors: "1階 学生食堂／2階 中野図書館／4階 学生相談室（中野）／5階 ホール", note: "ホールは低層棟5階。アトリウムで高層棟と接続" },
      { key: "n-lowhall", name: "低層棟5階 ホール",        short: "ホール",          kind: "classroom", svg: false, floors: "5階", note: "SVG上は低層棟ブロックをハイライトする（別ブロックなし）" }
    ],
    kurokawa: [
      { key: "kurokawa-farm", name: "黒川農場", short: "黒川農場", kind: "other", svg: false, floors: "", note: "農学部実習農場。略図の対象外" }
    ]
  };
  /* n-lowhall は SVG 上の独立ブロックがないため、ハイライト時は n-low を光らせる。
     （resolver は n-lowhall を返すが、UI 側でこの表を引いて置き換える。） */
  var HIGHLIGHT_ALIAS = { "n-lowhall": "n-low" };

  /* ------------------------------------------------------------------ */
  /* 2b. 公式マップ画像と建物ピン（2026-12-17）                          */
  /* ------------------------------------------------------------------ */
  /* OFFICIAL_MAP: キャンパス → 公式マップ画像ファイル。null は画像なし
     （現在なし）。
     MAP_PINS: 建物キー → 公式画像上の概略位置（%）。提供画像を目視して
     決めたもの。公式画像に表示がない建物（猿楽町校舎・米沢嘉博記念図書館）
     はピンなし。ピンは .map-bldg として既存のハイライト（.hit）と共用する。 */
  var OFFICIAL_MAP = {
    surugadai: "map-surugadai-official.jpg",
    izumi: "map-izumi-official.jpg",
    ikuta: "map-ikuta-official.jpg",
    nakano: "map-nakano-official.jpg"
  };
  var MAP_PINS = {
    surugadai: {
      "s-liberty": { x: 28, y: 64 },
      "s-bldg12": { x: 58, y: 73 },
      "s-academycommon": { x: 60, y: 56 },
      "s-global": { x: 90, y: 53 },
      "s-kenkyuto": { x: 33, y: 47 },
      "s-daigakukaikan": { x: 51, y: 69 },
      "s-bldg10": { x: 44, y: 31 },
      "s-bldg14": { x: 51, y: 14 },
      "s-shikonkan": { x: 12, y: 89 }
    },
    izumi: {
      "i-first": { x: 60, y: 47 },
      "i-media": { x: 50, y: 73 },
      "i-learningsq": { x: 19, y: 75 },
      "i-liaison": { x: 88, y: 56 },
      "i-library": { x: 90, y: 69 },
      "i-izumonomori": { x: 17, y: 58 },
      "i-gym": { x: 36, y: 17 },
      "i-mgv": { x: 74, y: 12 },
      "i-koseikaikan": { x: 36, y: 52 },
      "i-kenkyuto": { x: 81, y: 31 },
      "i-kenkyuto2": { x: 89, y: 37 },
      "i-club2": { x: 33, y: 42 },
      "i-clubA": { x: 10, y: 50 }
    },
    ikuta: {
      "k-first-1": { x: 45, y: 15 },
      "k-first-2": { x: 51, y: 27 },
      "k-first-3": { x: 36, y: 27 },
      "k-first-4": { x: 68, y: 33 },
      "k-first-5": { x: 48, y: 31 },
      "k-first-6": { x: 68, y: 27 },
      "k-central": { x: 51, y: 43 },
      "k-bldg-a": { x: 33, y: 52 },
      "k-bldg-d": { x: 33, y: 72 },
      "k-bldg-4": { x: 37, y: 65 },
      "k-bldg-5": { x: 51, y: 72 },
      "k-bldg-6": { x: 30, y: 57 },
      "k-centerforest": { x: 30, y: 46 },
      "k-cafeteria": { x: 67, y: 39 },
      "k-studenthall": { x: 67, y: 44 },
      "k-noborito": { x: 90, y: 15 },
      "k-rsc": { x: 82, y: 86 },
      "k-minamihokujo": { x: 48, y: 8 },
      "k-gym": { x: 18, y: 64 }
    },
    nakano: {
      "n-high": { x: 21, y: 74 },
      "n-low": { x: 27, y: 53 }
    }
  };

  function buildingByKey(key) {
    var cids = Object.keys(BUILDINGS);
    for (var i = 0; i < cids.length; i++) {
      var list = BUILDINGS[cids[i]];
      for (var j = 0; j < list.length; j++) {
        if (list[j].key === key) return { campus: cids[i], building: list[j] };
      }
    }
    return null;
  }
  function highlightKeyFor(key) { return HIGHLIGHT_ALIAS[key] || key; }

  /* 既存 UI の配列形式に合わせた一覧（既存コードは TAB_BLDGS[i]=[key,label,sub]、
     TAB_FACS[i]=[name, keys(Array可), desc] を前提にしている）。
     建物一覧は「教室のある建物 + その他主要建物」をキャンパス順に並べる。
     sub にはキャンパス名を入れる（検索チップの表示用）。 */
  var TAB_BLDGS = [];
  CAMPUS_ORDER.forEach(function (cid) {
    BUILDINGS[cid].forEach(function (b) {
      if (b.key === "n-lowhall") return; /* 低層棟に統合（別ブロックなし） */
      TAB_BLDGS.push([b.key, b.name, CAMPUSES[cid].name + (b.floors ? "・" + b.floors : "")]);
    });
  });
  var TAB_FACS = [
    /* 駿河台 */
    ["中央図書館", ["s-liberty"], "リバティタワー内"],
    ["学生食堂（スカイラウンジ暁）", ["s-liberty"], "リバティタワー内"],
    ["岸本辰雄ホール", ["s-liberty"], "リバティタワー内"],
    ["cafe Pensee", ["s-academycommon"], "アカデミーコモン1階"],
    ["博物館・阿久悠記念館", ["s-academycommon"], "アカデミーコモン内"],
    ["学生相談室（駿河台）", ["s-daigakukaikan"], "大学会館2階"],
    ["子どものこころクリニック", ["s-kenkyuto"], "研究棟1階"],
    /* 和泉 */
    ["和泉図書館", ["i-library"], "和泉キャンパス内"],
    ["和泉の杜（学生食堂）", ["i-izumonomori"], "和泉キャンパス内"],
    ["明大マート（和泉）", ["i-koseikaikan"], "厚生会館内"],
    ["学生相談室（和泉）", ["i-first"], "第一校舎2階"],
    /* 生田 */
    ["生田図書館", ["k-centerforest"], "センターフォレスト1階〜3階"],
    ["食堂館スクエア21", ["k-cafeteria"], "生田キャンパス内"],
    ["学生相談室（生田）", ["k-central"], "中央校舎2階"],
    /* 中野 */
    ["中野図書館", ["n-low"], "低層棟2階"],
    ["学生食堂（中野）", ["n-low"], "低層棟1階"],
    ["ラーニング・ラウンジ", ["n-high"], "高層棟1階"],
    ["クロスフィールドラウンジ", ["n-high"], "高層棟6階"],
    ["学生相談室（中野）", ["n-low"], "低層棟4階"]
  ];

  /* ------------------------------------------------------------------ */
  /* 3. 教室 → 建物 → キャンパス の解決                                  */
  /* ------------------------------------------------------------------ */
  /* 入力: room = light データの room 値（例 "LS402", "L1011", "A201", "301"）。
     fac  = 学部名（例 "法学部"）。term = "spring" | "autumn"（任意）。
     出力: 旧 parseRoomToken と同じ形 {key, token, floor, room, label} に
           campus / confidence / note を加えたもの。解決できない場合は null。
           ただし建物までは分からずキャンパスだけ分かる場合は
           {key: null, campus, confidence: "campus-only", ...} を返す。
     confidence: "verified"  = 公式情報で確認済みの対応
                 "estimated" = 推定（note に理由を書く。UIでは「推定」と表示する）
                 "campus-only" = キャンパスは分かるが建物は未確認
                 "unknown"   = 分からない（UIではマップを開かない）
     注意:
     - light データには note（地区）がないため、room + fac だけで判定する。
       rich データの note「地区:X。」が既に読み込まれている場合は、アプリ側で
       note を優先して campus を上書きすること（roomsOfCourse の注記走査を維持）。
     - 「春：L1083、秋：L1011」のような学期別表記や「6-004・6-005」
       「403/404」のような複数教室は、resolveRoom が term / 最初の1件を処理する。
     - 旧 parseRoomToken は旧形式 "N-NNN" / "紀-NNN" を前提にしていた。
       明治データには "紀-xxx" は存在せず、"N-NNN" は生田の第一校舎 N号館
       （2-200 など）である。旧実装は 167/21,295 件しか拾えていなかった。 */
  var NAKANO_FAC = { "国際日本学部": true, "総合数理学部": true };
  var SCI_FAC = { "理工学部": true, "農学部": true };

  function normRoom(s) {
    s = (s || "").replace(/[\u3000\s]+/g, " ").replace(/^\s+|\s+$/g, "");
    /* 全角英数字 → 半角（データに全角が混ざる場合の保険） */
    s = s.replace(/[Ａ-Ｚａ-ｚ０-９]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
    return s;
  }

  /* 日本語の教室名・施設名 → 建物（学部を問わないもの。学部で変わるものは下の分岐で処理）。
     出典: 明治大学公式ページ（学部時間割表の教室凡例・教室設備一覧・MIND無線LAN設置場所ほか）。
     詳細は MAP-SPEC-2026-12-16.md の対応表を参照。 */
  var JP_ROOMS = {
    /* 和泉・体育館（学部はいずれも和泉で体育を受ける学部。理工・農の実績なし） */
    "体育施設": ["izumi", "i-gym", null, "verified", ""],
    "サブホール": ["izumi", "i-gym", null, "verified", ""],
    "メインホール": ["izumi", "i-gym", null, "verified", ""],
    "柔道場": ["izumi", "i-gym", null, "verified", ""],
    "剣道場": ["izumi", "i-gym", null, "verified", ""],
    "フィットネスルーム": ["izumi", "i-gym", null, "verified", ""],
    "クライミングウォール": ["izumi", "i-gym", null, "verified", ""],
    "ゴルフレンジ": ["izumi", "i-gym", null, "verified", ""],
    "テニスコート": ["izumi", "i-gym", null, "verified", ""],
    "テニス場": ["izumi", "i-gym", null, "verified", ""],
    "プール": ["izumi", "i-gym", null, "verified", ""],
    "グラウンド": ["izumi", "i-gym", null, "verified", ""],
    "スポーツルームA": ["izumi", "i-gym", null, "verified", ""],
    "スポーツルームB": ["izumi", "i-gym", null, "verified", ""],
    "スポーツルームC": ["izumi", "i-gym", null, "verified", ""],
    "体育館SR11": ["izumi", "i-gym", null, "estimated", "SR11の展開は未確認。体育系科目のため体育館と推定"],
    "卓球場": ["izumi", "i-gym", null, "estimated", "卓球場の建物は公式で未確認。体育系科目のため体育館と推定"],
    "ゴルフ練習場": ["izumi", "i-gym", null, "estimated", "ゴルフ練習場の建物は公式で未確認。体育系科目のため体育館と推定"],
    "スポーツルーム11": ["izumi", "i-gym", null, "estimated", "スポーツルーム11の建物は未確認。商学部（和泉）の体育系科目のため体育館と推定"],
    /* 駿河台・リバティタワー地下（文学部時間割表の教室凡例で確認） */
    "スポーツルーム": ["surugadai", "s-liberty", null, "verified", "リバティタワー地下"],
    "スポーツホール": ["surugadai", "s-liberty", null, "verified", "リバティタワー地下"],
    /* 駿河台・グローバルフロント1階 */
    "グローバルホール": ["surugadai", "s-global", 1, "verified", "グローバルフロント1階グローバルホール"],
    "GFホール": ["surugadai", "s-global", 1, "verified", "グローバルフロント1階グローバルホール"],
    /* 中野（学部はいずれも国際日本・総合数理） */
    "ホール": ["nakano", "n-lowhall", 5, "verified", "低層棟5階"],
    "交流ギャラリー": ["nakano", "n-high", 1, "verified", "高層棟1階 多目的室109（交流ギャラリー）"],
    "多目的": ["nakano", "n-high", 1, "estimated", "高層棟1階 多目的室109と推定"],
    "多目的室": ["nakano", "n-high", 1, "estimated", "高層棟1階 多目的室109と推定"],
    "研究セミナー室1": ["nakano", "n-high", 6, "verified", "高層棟6階 研究セミナー室1"],
    "研究セミナー室2": ["nakano", "n-high", 6, "verified", "高層棟6階 研究セミナー室2"],
    "研究セミナー室3": ["nakano", "n-high", 6, "verified", "高層棟6階 研究セミナー室3"],
    /* 黒川農場（4キャンパス外） */
    "農場": ["kurokawa", "kurokawa-farm", null, "verified", "生田キャンパスとは別の農場です"],
    /* 生田（建物は未確認のためキャンパスのみ） */
    "数学科演習室": ["ikuta", null, null, "campus-only", "建物は公式で未確認"],
    "工作工場": ["ikuta", null, null, "campus-only", "建物は公式で未確認"],
    "格技室": ["ikuta", null, null, "campus-only", "建物は公式で未確認"]
  };

  function result(campus, key, token, floor, confidence, note) {
    var b = key ? buildingByKey(key) : null;
    if (floor === 0) floor = null; /* "004" のような階不明の 0 は null にする */
    return {
      key: key, token: token, floor: floor, room: token,
      label: b ? b.building.name + (floor ? " " + floor + "階" : "") : (CAMPUSES[campus] ? CAMPUSES[campus].name : ""),
      campus: campus, confidence: confidence, note: note || ""
    };
  }

  /* 1トークン（単一の教室表記）を解決する。 */
  function parseRoomToken(tok, fac, term) {
    var raw = normRoom(tok);
    if (!raw) return null;
    /* オンライン授業・海外実習など物理教室がないもの */
    if (raw === "オンライン" || raw.indexOf("海外実習") === 0) return null;
    /* 末尾の「教室」を落とす（例 "301教室" → "301"） */
    if (/^\d{3}教室$/.test(raw)) raw = raw.slice(0, 3);
    var jp = JP_ROOMS[raw];
    if (jp) return result(jp[0], jp[1], raw, jp[2], jp[3], jp[4]);
    var m, d1, floor;
    /* 学部で変わる日本語名 */
    if (raw === "実験室") {
      if (NAKANO_FAC[fac]) return result("nakano", "n-high", raw, null, "verified", "階は未確認");
      if (SCI_FAC[fac]) return result("ikuta", null, raw, null, "campus-only", "建物は公式で未確認");
      return null;
    }
    /* 和泉: M+3桁 → メディア棟 / LS+3桁 → ラーニングスクエア */
    m = /^M(\d{3})([A-Z]{1,2})?$/.exec(raw);
    if (m) return result("izumi", "i-media", raw, parseInt(m[1].charAt(0), 10), "verified", "");
    m = /^LS(\d{3})([A-Z]{1,2})?$/.exec(raw);
    if (m) return result("izumi", "i-learningsq", raw, parseInt(m[1].charAt(0), 10), "verified", "");
    /* 和泉: リエゾン棟 L1/L2/L3/L5/L6（1階）・L9（3階） */
    m = /^L([123569])$/.exec(raw);
    if (m) return result("izumi", "i-liaison", raw, m[1] === "9" ? 3 : 1, "verified", "");
    /* 駿河台: L+4桁 → リバティタワー（L1011 など） */
    m = /^L(\d{4})([A-Z])?$/.exec(raw);
    if (m) return result("surugadai", "s-liberty", raw, parseInt(m[1].slice(1, 3), 10), "verified", "");
    m = /^LT(\d{4})$/.exec(raw);
    if (m) return result("surugadai", "s-liberty", raw, parseInt(m[1].slice(1, 3), 10), "verified", "");
    /* 駿河台: G+3〜4桁 → グローバルフロント */
    m = /^G(\d{3,4})([A-Z])?$/.exec(raw);
    if (m) return result("surugadai", "s-global", raw, m[1].length === 4 ? parseInt(m[1].slice(1, 3), 10) : parseInt(m[1].charAt(0), 10), "verified", "");
    /* 駿河台: c+4桁 → 12号館（小文字cの意味は未確認のため推定扱い） */
    m = /^c(\d{4})$/.exec(raw);
    if (m) return result("surugadai", "s-bldg12", raw, parseInt(m[1].slice(1, 3), 10), "estimated", "c の意味は公式で未確認。2xxx 番台のため12号館と推定");
    /* 生田: CF+3桁 → センターフォレスト */
    m = /^CF(\d{3})$/.exec(raw);
    if (m) return result("ikuta", "k-centerforest", raw, parseInt(m[1].charAt(0), 10), "verified", "");
    /* 生田: A+3〜4桁 → 第二校舎A館 */
    m = /^A(\d{3,4})([A-Z])?$/.exec(raw);
    if (m) return result("ikuta", "k-bldg-a", raw, parseInt(m[1].charAt(0), 10), "verified", "");
    /* 生田: D+3桁 → 第二校舎D館 */
    m = /^D(\d{3})$/.exec(raw);
    if (m) return result("ikuta", "k-bldg-d", raw, parseInt(m[1].charAt(0), 10), "verified", "");
    /* 生田: DB+2桁 → 建物未確認 */
    m = /^DB(\d{2})$/.exec(raw);
    if (m) return result("ikuta", null, raw, null, "campus-only", "DB の建物は公式で未確認");
    /* 和泉: SR+数字 → 体育館（推定） */
    m = /^SR(\d+)$/.exec(raw);
    if (m) return result("izumi", "i-gym", raw, null, "estimated", "SR の展開は未確認。体育系科目のため体育館と推定");
    if (raw === "FR") return result("izumi", "i-gym", raw, null, "estimated", "FR の展開は未確認。体育系科目のため体育館と推定");
    /* 生田: N-xxx → 第一校舎N号館（旧 parseRoomToken の "N-NNN" はこれ） */
    m = /^(\d{1,2})-(\d{3})$/.exec(raw);
    if (m) return result("ikuta", "k-first-" + m[1], raw, parseInt(m[2].charAt(0), 10), "verified", "");
    /* 駿河台: L2SHB / L3SHB → リバティタワー（推定。SHBの展開は未確認） */
    m = /^L([23])SHB$/.exec(raw);
    if (m) return result("surugadai", "s-liberty", raw, null, "estimated", "SHB の展開は未確認。政経学部の運動学演習のためリバティタワー地下のスポーツホールと推定");
    /* 4桁（+英字）: 1桁目が建物、2〜3桁目が階（駿河台の公式凡例）。
       ただし学部でキャンパスが変わる。 */
    m = /^(\d)(\d{3})([A-Z]{0,2})$/.exec(raw);
    if (m) {
      d1 = m[1]; floor = parseInt(m[2].slice(0, 2), 10);
      if (SCI_FAC[fac]) {
        /* 生田の 0xxx / 4xxx / 5xxx / 6xxx は建物未確認 */
        if (d1 === "0" || d1 === "4" || d1 === "5" || d1 === "6")
          return result("ikuta", null, raw, null, "campus-only", "生田の " + d1 + "xxx 番台の建物は公式で未確認");
        return result("ikuta", null, raw, null, "campus-only", "建物は公式で未確認");
      }
      if (NAKANO_FAC[fac]) {
        /* 中野の 13xx / 14xx は「13階・14階」なので階の取り方が違う */
        if (d1 === "1" && (m[2].charAt(0) === "3" || m[2].charAt(0) === "4"))
          return result("nakano", "n-high", raw, parseInt(d1 + m[2].charAt(0), 10), "verified", "");
        return result("nakano", "n-high", raw, floor, "verified", "");
      }
      var sBldg = { "1": "s-liberty", "2": "s-bldg12", "3": "s-academycommon", "4": "s-global" }[d1];
      if (sBldg) return result("surugadai", sBldg, raw, floor, "verified", "");
      return result("surugadai", null, raw, null, "campus-only", "建物は公式で未確認");
    }
    /* 3桁+英字（308A・403N・411B など。駿河台の公式凡例の例） */
    m = /^(\d)(\d{2})([A-Z]+)$/.exec(raw);
    if (m) {
      d1 = m[1]; floor = parseInt(m[2], 10);
      if (SCI_FAC[fac]) return result("ikuta", null, raw, null, "campus-only", "建物は公式で未確認");
      if (NAKANO_FAC[fac]) return result("nakano", "n-high", raw, floor, "verified", "");
      var sBldg2 = { "3": "s-academycommon", "4": "s-global" }[d1];
      if (sBldg2) return result("surugadai", sBldg2, raw, floor, "verified", "");
      return result("surugadai", null, raw, null, "campus-only", "建物は公式で未確認");
    }
    /* 3桁のみ: 和泉・第一校舎か中野・高層棟かは学部で分ける。
       例外は 2,822件中 約23件（0.8%。他学部の科目が他キャンパスで開講される場合）。 */
    m = /^(\d{3})$/.exec(raw);
    if (m) {
      floor = parseInt(m[1].charAt(0), 10);
      if (NAKANO_FAC[fac]) return result("nakano", "n-high", raw, floor, "verified", "");
      return result("izumi", "i-first", raw, floor, "verified", "");
    }
    return null;
  }

  /* 複数教室・学期別表記の room 値を解決する。
     - "春：L1083、秋：L1011" → term に合う方を使う（term 未指定は春）。
     - "6-004・6-005" "403/404" "A201、A202" → 最初の1件を使う。
     戻り値は parseRoomToken と同じ形。解決できない場合は null。 */
  function resolveRoom(room, fac, term) {
    var r = normRoom(room);
    if (!r) return null;
    var m = /春：([^、]+)、秋：([^、]+)/.exec(r);
    if (m) {
      r = (term === "autumn" ? m[2] : m[1]);
      r = normRoom(r);
    }
    var first = r.split(/[・／/、,\s]+/)[0];
    return parseRoomToken(first, fac, term);
  }

  /* ------------------------------------------------------------------ */
  /* 4. カバレッジ（2026-12-16 に light データ 21,295件で実測）          */
  /* ------------------------------------------------------------------ */
  var COVERAGE = {
    total: 21295,
    emptyRoom: 6798,          /* 教室なし（31.9%）。マップ導線なし（従来どおり） */
    roomBearing: 14497,
    verifiedBuilding: 13176, /* 建物まで確認済み（90.9% / 教室ありのうち。実験室60件を含む） */
    estimated: 143,           /* 推定（c/SHB/SR/FR/卓球場など。1.0%） */
    campusOnly: 1130,         /* キャンパスは分かるが建物は未確認（7.8%） */
    online: 32,               /* オンライン等（マップなし） */
    unmatched: 16,            /* "00BLA" のみ。16件（0.1%）。意味は未確認 */
    /* 建物まで解決できるのは verified + estimated = 13,319件（教室ありの91.9%）。
       建物別（教室ありの件数。node で本ファイルを courses-light.js に当てて実測） */
    byBuilding: {
      "s-liberty": 3729, "s-bldg12": 243, "s-academycommon": 92, "s-global": 86,
      "i-media": 2645, "i-first": 1760, "i-learningsq": 1029, "i-gym": 539, "i-liaison": 88,
      "k-bldg-a": 904, "k-centerforest": 435, "k-first-2": 94, "k-first-6": 94,
      "k-first-3": 30, "k-first-4": 10, "k-bldg-d": 199,
      "n-high": 1211, "n-lowhall": 52, "kurokawa-farm": 79
    }
  };

  window.MEIJI_MAP = {
    CAMPUSES: CAMPUSES,
    CAMPUS_ORDER: CAMPUS_ORDER,
    BUILDINGS: BUILDINGS,
    HIGHLIGHT_ALIAS: HIGHLIGHT_ALIAS,
    OFFICIAL_MAP: OFFICIAL_MAP,
    MAP_PINS: MAP_PINS,
    TAB_BLDGS: TAB_BLDGS,
    TAB_FACS: TAB_FACS,
    buildingByKey: buildingByKey,
    highlightKeyFor: highlightKeyFor,
    geoBoxFor: geoBoxFor,
    pinPercent: pinPercent,
    parseRoomToken: parseRoomToken,
    resolveRoom: resolveRoom,
    COVERAGE: COVERAGE
  };
})();
