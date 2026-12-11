(function () {
  'use strict';

  const STORAGE_KEY = 'mhf_sim_lang_v1';
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'ja';
  let _isApplying = false;
  let _observerTimer = null;

  // MHFZ-Ferias-English-Project / Standard EN Terminology Dictionary
  const DICT = {
    // Header & Global
    "MHF-ZZ ダメージシミュレータ": "MHF-ZZ Damage Simulator",
    "💬 フィードバック": "💬 Feedback",
    "📜 更新履歴 (Changelog)": "📜 Changelog",
    "更新履歴": "Changelog",

    // Changelog entries
    "・UIの日英切り替え（JP / EN）を全タブ・全プルダウン・動的表示・連続狩猟リストまで全面拡大": "・Expanded JP / EN language support across all tabs, dropdowns, dynamic labels, and the Consecutive Hunt queue",
  "・ステータス（獅子奮迅）のスリップダメージ計算への反映漏れを修正": "・Fixed Shishifunjin status multiplier calculation for slip damage",
  "・DPS予測テーブルのコンボ列の非表示・カスタム削除・初期コンボ復元・共有コピーボタンの動作を修正": "・Fixed hide, delete, restore, and share-copy actions for combo columns in the DPS table",
    "・画面右下に更新履歴（Changelog）パネルを追加": "・Added the Changelog panel at the bottom-right corner",
    "・一般公開リリース（3カラム構成・全武器種対応）": "・Public release (3-column layout, all weapon types supported)",
    "・連続狩猟（最大5頭）＆制限時間クリア判定を追加": "・Added Consecutive Hunt queue (up to 5 monsters) & quest time-limit clear check",
    "・UIの日英切り替え（JP / EN）対応（順次拡大中）": "・Added JP / EN UI language toggle (expanding incrementally)",
    "・ヘッダにGitHub Issuesフィードバックリンクを設置": "・Added GitHub Issues feedback link in the header",

    // Section Headings
    "1. 武器設定": "1. Weapon Setup",
    "2. 武器性能・切れ味": "2. Weapon Stats & Sharpness",
    "3. スキル・火力補正": "3. Skills & Damage Modifiers",
    "5. 計算結果（部位 × モーション一覧）": "5. Results (Part × Motion List)",
    "ダメージ・肉質一覧": "Damage / Hitzones",
    "DPS予測（代表コンボ）": "DPS Forecast (Signature Combos)",
    "状態異常・部位怯み・破壊": "Status / Stagger / Part Break",

    // Section 1: Weapon Setup
    "武器種": "Weapon Type",
    "並び順": "Sort By",
    "武器倍率順": "By Raw Attack",
    "会心付倍率順": "By Effective Raw",
    "属性値順": "By Element",
    "状態異常値順": "By Status",
    "名前順": "By Name",
    "登録順": "By Default Order",
    "武器名検索（部分一致）": "Search Weapon Name (Partial)",
    "例: ガラティーン": "e.g., Galatine",
    "▼ 3軸フィルタ（種類・リーチ・入手区分）": "▼ 3-Axis Filter (Category / Reach / Source)",
    "▲ 3軸フィルタ（種類・リーチ・入手区分）": "▲ 3-Axis Filter (Category / Reach / Source)",
    "種類": "Category",
    "すべて": "All",
    "リーチ（複数選択可）": "Reach (Multi-select)",
    "極短": "Extreme Short",
    "短": "Short",
    "中": "Medium",
    "長": "Long",
    "極長": "Extreme Long",
    "入手区分（複数選択可）": "Source (Multi-select)",
    "通常": "Standard",
    "猟団": "Guild",
    "祭": "Festa",
    "迎撃": "Interception",
    "パローネ": "Pallone",
    "韋駄天": "Idaten",
    "イベント": "Event",
    "カフェ": "Cafe",
    "ネカフェ": "Net Cafe",
    "ガチャ": "Gacha",
    "くじ": "Lottery",
    "キット": "Kit",
    "パッケ": "Package",
    "特典": "Bonus",
    "シリアル": "Serial",
    "狩人祭": "Hunter Festival",
    "大航祭": "Great Caravan",
    "狩衛戦": "Hunter Defense",
    "天廊": "Sky Corridor",
    "属性": "Element",
    "状態異常": "Status",
    "なし": "None",
    "該当武器: 0件": "Matching Weapons: 0",
    "前へ": "Prev",
    "次へ": "Next",
    "解除": "Reset",
    "武器": "Weapon",
    "強化レベル（進化 / G級）": "Upgrade Level (Evo / G-Rank)",
    "直接入力（カスタム）": "Manual Input (Custom)",
    "カスタム入力中": "Custom Input Active",
    "武器データ読み込み中...": "Loading weapon data...",
    "武器データ読込失敗:": "Failed to load weapon data:",
    "初期化エラー:": "Initialization Error:",

    // Weapon Types
    "片手剣": "Sword & Shield",
    "双剣": "Dual Blades",
    "大剣": "Great Sword",
    "太刀": "Long Sword",
    "ハンマー": "Hammer",
    "狩猟笛": "Hunting Horn",
    "ランス": "Lance",
    "ガンランス": "Gunlance",
    "スラッシュアックスF": "Switch Axe F",
    "穿龍棍": "Tonfa",
    "マグネットスパイク": "Magnet Spike",
    "ライトボウガン": "Light Bowgun",
    "ヘビィボウガン": "Heavy Bowgun",
    "弓": "Bow",

    // Weapon Categories
    "通常武器": "Standard",
    "剛種武器": "Goushu",
    "天嵐武器": "Tenran",
    "覇種武器": "Hashu",
    "G級武器": "G-Rank",
    "G級技巧武器": "G-Technique",
    "G級進化": "G-Evolution",
    "G級進化武器": "G-Evolution",
    "辿異": "Zenith",
    "辿異武器": "Zenith",
    "辿異進化": "Zenith Evolution",
    "辿異進化武器": "Zenith Evolution",
    "進化": "Evolution",
    "進化武器": "Evolution",
    "始種": "Origin",
    "始種武器": "Origin",
    "遷悠": "Exotic",
    "遷悠武器": "Exotic",
    "烈種武器": "Retsushu",
    "不明": "Unknown",

    // Elements & Statuses
    "火": "Fire",
    "水": "Water",
    "雷": "Thunder",
    "氷": "Ice",
    "龍": "Dragon",
    "炎": "Blaze",
    "炎 (火70%+龍70%)": "Blaze (Fire 70% + Dragon 70%)",
    "雷極": "Lightning",
    "雷極 (雷70%+龍70%)": "Lightning (Thunder 70% + Dragon 70%)",
    "光": "Light",
    "光 (火70%+雷70%)": "Light (Fire 70% + Thunder 70%)",
    "天翔": "Tenshou",
    "天翔 (火30%+水100%+雷70%)": "Tenshou (Fire 30% + Water 100% + Thunder 70%)",
    "熾凍": "Frozen Seraphim",
    "熾凍 (火80%+氷80%+龍40%)": "Frozen Seraphim (Fire 80% + Ice 80% + Dragon 40%)",
    "黒焔": "Black Flame",
    "黒焔 (火50%+龍150%)": "Black Flame (Fire 50% + Dragon 150%)",
    "奏": "Music",
    "奏 (水100%+氷100%)": "Music (Water 100% + Ice 100%)",
    "闇": "Dark",
    "闇 (氷80%+龍80%)": "Dark (Ice 80% + Dragon 80%)",
    "風": "Wind",
    "風 (雷80%+氷80%)": "Wind (Thunder 80% + Ice 80%)",
    "響": "Sound",
    "響 (水100%+龍100%)": "Sound (Water 100% + Dragon 100%)",
    "紅魔": "Crimson Demon",
    "紅魔 (火150%+龍50%)": "Crimson Demon (Fire 150% + Dragon 50%)",
    "灼零": "Scorching Zero",
    "灼零 (火125%+氷125%)": "Scorching Zero (Fire 125% + Ice 125%)",
    "皇鳴": "Imperial Thunder",
    "皇鳴 (雷150%+龍50%)": "Imperial Thunder (Thunder 150% + Dragon 50%)",
    "毒": "Poison",
    "麻痺": "Paralysis",
    "睡眠": "Sleep",
    "爆破": "Blast",
    "気絶": "Stun",
    "異常": "Status",

    // Section 2: Weapon Stats & Sharpness
    "武器倍率": "Raw Attack",
    "会心率(%)": "Affinity (%)",
    "属性種別": "Element Type",
    "属性値": "Element Value",
    "状態異常種別": "Status Type",
    "状態異常値": "Status Value",
    "表示攻撃力": "Display Attack",
    "有効武器倍率": "Effective Raw",
    "合計会心率": "Total Affinity",
    "実効値": "Effective Value",
    "切れ味（上:通常 / 下:+1）": "Sharpness (Top: Base / Bottom: +1)",
    "計算切れ味": "Active Sharpness",
    "空色 (1.80)": "Cyan (1.80)",
    "紫 (1.60)": "Purple (1.60)",
    "白 (1.50)": "White (1.50)",
    "白 (1.05)": "White (1.05)",
    "青 (1.325)": "Blue (1.325)",
    "緑 (1.125)": "Green (1.125)",
    "黄 (1.00)": "Yellow (1.00)",
    "黄 (1.10)": "Yellow (1.10)",
    "橙 (0.75)": "Orange (0.75)",
    "赤 (0.50)": "Red (0.50)",
    "赤 (1.15)": "Red (1.15)",
    "スタイル（型）": "Hunting Style",
    "地の型": "Earth Style",
    "地ノ型": "Earth Style",
    "天の型": "Heaven Style",
    "天ノ型": "Heaven Style",
    "嵐の型": "Storm Style",
    "嵐ノ型": "Storm Style",
    "極の型": "Extreme Style",
    "極ノ型": "Extreme Style",

    // Section 3: Tabs
    "スキル": "Skills",
    "アイテム・旋律": "Items / Melodies",
    "秘伝書・極征": "Hiden / Conquest",
    "シジル・剣晶": "Sigils / Crystals",
    "武器固有": "Weapon Unique",

    // Skills
    "剛撃": "Strong Attack",
    "剛撃+1": "Strong Attack +1",
    "剛撃+2": "Strong Attack +2",
    "剛撃+3": "Strong Attack +3",
    "剛撃+4": "Strong Attack +4",
    "剛撃+5": "Strong Attack +5",
    "剛撃+6": "Strong Attack +6",
    "一閃": "Issen",
    "一閃+1": "Issen +1",
    "一閃+2": "Issen +2",
    "一閃+3": "Issen +3",
    "見切り": "Critical Eye",
    "見切り+1": "Critical Eye +1",
    "見切り+2": "Critical Eye +2",
    "見切り+3": "Critical Eye +3",
    "見切り+4": "Critical Eye +4",
    "見切り+5": "Critical Eye +5",
    "不退ノ構": "Determination",
    "痛撃": "Weakness Exploit",
    "閃転": "Critical Conversion",
    "閃転強化+1": "Crit Conversion Up +1",
    "閃転強化+2": "Crit Conversion Up +2",
    "猛進": "Rush",
    "雌伏": "Vengeance",
    "纏雷": "Thunder Clad",
    "幕無": "Ceaseless",
    "血気活性": "Bloodlust",
    "血気活性【強化】": "Bloodlust Up",
    "底力 / 血気活性": "Adrenaline / Bloodlust",
    "火事場力+1": "Adrenaline +1",
    "火事場力+2": "Adrenaline +2",
    "巧撃": "Combat Supremacy",
    "消費特効": "Consumption Exploit",
    "一点突破": "Pinpoint",
    "一匹狼": "Lone Wolf",
    "吸血": "Vampirism",
    "適応撃": "Adaptation",
    "適応撃+1": "Adaptation +1",
    "適応撃+2": "Adaptation +2",
    "闘覇": "Furious",
    "餓狼": "Starving Wolf",
    "餓狼+1": "Starving Wolf +1",
    "餓狼+2": "Starving Wolf +2",
    "属性攻撃強化": "Elemental Attack Up",
    "属性特効": "Elemental Exploit",
    "火属性【大】": "Fire Attack Large",
    "水属性【大】": "Water Attack Large",
    "雷属性【大】": "Thunder Attack Large",
    "氷属性【大】": "Ice Attack Large",
    "龍属性【大】": "Dragon Attack Large",
    "状態異常強化": "Status Attack Up",
    "劇物取扱皆伝": "Obscurity",
    "獅子奮迅": "Vigorous",
    "変撃": "Dissolver",
    "氷界創生": "Frostbite",
    "氷界創生強化": "Frostbite Up",
    "支援": "Assistance",
    "絆": "Bonds",
    "剣術+2": "Swordsmanship +2",
    "反射": "Reflect",
    "反射+1": "Reflect +1",
    "反射+2": "Reflect +2",
    "反射+3": "Reflect +3",
    "反射+3＋強化": "Reflect +3 + Up",
    "弾強化": "Shot Up",
    "矢強化": "Arrow Up",
    "通常弾 (1.10)": "Normal Shot (1.10)",
    "貫通弾 (1.10)": "Pierce Shot (1.10)",
    "散弾 (1.30)": "Pellet Shot (1.30)",
    "連射矢 (1.10)": "Rapid Arrow (1.10)",
    "貫通矢 (1.10)": "Pierce Arrow (1.10)",
    "拡散矢 (1.30)": "Spread Arrow (1.30)",
    "無属性強化": "Non-Elemental Boost",
    "心配性": "Worrier",
    "刹那の守り【大】": "Instant Guard Large",
    "G級防具ボーナス": "G-Rank Armor Bonus",
    "始種防具ボーナス": "Origin Armor Bonus",
    "秘伝スキル": "Hiden Skill",
    "秘伝・極ノ型解放状態": "Hiden Extreme Style Unlock",
    "秘伝・極ノ型追加倍率": "Hiden Extreme Style Bonus",
    "1段階": "Stage 1",
    "2段階": "Stage 2",
    "3段階": "Stage 3",
    "【強化】3段階": "[Up] Stage 3",
    "段階0": "Stage 0",
    "段階1": "Stage 1",
    "段階2": "Stage 2",
    "段階3": "Stage 3",
    "段階0 武器倍率補正": "Stage 0 Raw Bonus",
    "段階1 武器倍率補正": "Stage 1 Raw Bonus",
    "段階2 武器倍率補正": "Stage 2 Raw Bonus",
    "段階3 武器倍率補正": "Stage 3 Raw Bonus",
    "最大": "Max",
    "累積半分目安": "Half Stack (Est.)",
    "3部位": "3 Parts",
    "3部位以上": "3+ Parts",
    "1部位": "1 Part",
    "2部位": "2 Parts",
    "4部位": "4 Parts",
    "5部位": "5 Parts",
    "≪辿異：スキル枠拡張+1≫": "≪Zenith: Skill Slot +1≫",
    "（強化：猶予+4秒）": "(Upgraded: +4s Window)",

    // Items / Melodies
    "護符・爪": "Powercharm / Powertalon",
    "飯 / 鬼人薬": "Food / Demondrug",
    "飯小 / 鬼人薬": "Food Small / Demondrug",
    "飯大 / 鬼人薬G": "Food Large / Mega Demondrug",
    "SR飯中": "SR Food Medium",
    "SR飯大": "SR Food Large",
    "種 / 丸薬": "Seed / Pill",
    "怪力の種": "Might Seed",
    "怪力の丸薬": "Might Pill",
    "攻撃力UP【小】": "Attack Up Small",
    "攻撃力UP【大】": "Attack Up Large",
    "攻撃力UP【大】重ねがけ": "Attack Up Large (Stacked)",
    "攻撃力UP旋律": "Attack Up Melody",
    "属性攻撃強化旋律": "Elemental Attack Up Melody",
    "属性強化薬【全】": "All-Elemental Drink",
    "攻撃の薬": "Attack Potion",
    "フィーチャー武器": "Featured Weapon",
    "狩人珠：暴れ撃ち": "Caravan Gem: Violent Strike",
    "狩人珠：武器術": "Caravan Gem: Weapon Art",
    "武器術【小】": "Weapon Art Small",
    "武器術【中】": "Weapon Art Medium",
    "武器術【大】": "Weapon Art Large",

    // Hiden / Conquest
    "GSR攻撃力": "GSR Attack Bonus",
    "MMカンスト": "MM Maxed",
    "MM上限解放": "MM Limit Unlocked",
    "秘伝書会心率(%)": "Hiden Affinity (%)",
    "秘伝開眼奥義": "Hiden Awakening",
    "極征クエスト【極】": "Conquest Quest [Extreme]",

    // Sigils / Crystals
    "シジル": "Sigil",
    "シジル倍率": "Sigil Raw",
    "シジル会心(%)": "Sigil Affinity (%)",
    "シジル属性": "Sigil Element",
    "シジル状態異常": "Sigil Status",
    "シジル会心ダメ補正": "Sigil Crit Damage",
    "モーション強化シジル": "Motion Value Sigil",
    "剣晶": "Elemental Crystals",
    "火炎剣+1 (火300)": "Fire Crystal +1 (Fire 300)",
    "火炎剣+2 (火600)": "Fire Crystal +2 (Fire 600)",
    "火炎剣+3 (火800)": "Fire Crystal +3 (Fire 800)",
    "水激剣+1 (水300)": "Water Crystal +1 (Water 300)",
    "水激剣+2 (水600)": "Water Crystal +2 (Water 600)",
    "水激剣+3 (水800)": "Water Crystal +3 (Water 800)",
    "雷神剣+1 (雷300)": "Thunder Crystal +1 (Thunder 300)",
    "雷神剣+2 (雷600)": "Thunder Crystal +2 (Thunder 600)",
    "雷神剣+3 (雷800)": "Thunder Crystal +3 (Thunder 800)",
    "氷結剣+1 (氷300)": "Ice Crystal +1 (Ice 300)",
    "氷結剣+2 (氷600)": "Ice Crystal +2 (Ice 600)",
    "氷結剣+3 (氷800)": "Ice Crystal +3 (Ice 800)",
    "龍王剣+1 (龍300)": "Dragon Crystal +1 (Dragon 300)",
    "龍王剣+2 (龍600)": "Dragon Crystal +2 (Dragon 600)",
    "龍王剣+3 (龍800)": "Dragon Crystal +3 (Dragon 800)",

    // Weapon Unique
    "練気ゲージ色": "Spirit Gauge Color",
    "鬼人状態": "Demon Mode",
    "真鬼人解放のスリップ運用補正を適用": "Apply True Demon Slip Modifier",
    "真鬼人スリップ運用補正": "True Demon Slip Modifier",
    "ヒートブレード（会心100%・斬れ味1段階上昇）": "Heat Blade (100% Crit & +1 Sharpness)",
    "ヒートブレード物理補正": "Heat Blade Raw Modifier",
    "砲撃タイプ": "Shelling Type",
    "砲撃Lv": "Shelling Lv",
    "砲撃威力調整倍率": "Shelling Power Modifier",
    "放射": "Long",
    "拡散": "Spread",
    "ビン種": "Phial Type",
    "ビン補正（調整値）": "Phial Modifier",
    "強撃ビン (1.50)": "Power Phial (1.50)",
    "強撃ビン (物理1.20倍)": "Power Phial (Raw 1.20x)",
    "強撃ビンG級 (1.60)": "Power Phial G-Rank (1.60)",
    "属性強化ビン (属性1.50)": "Elemental Phial (Elem 1.50x)",
    "強属性ビン (属性1.30倍)": "Elemental Phial (Elem 1.30x)",
    "滅龍ビン": "Dragon Phial",
    "滅龍ビン属性値（表示値）": "Dragon Phial Value (Display)",
    "毒ビン": "Poison Phial",
    "麻痺ビン": "Paralysis Phial",
    "爆破ビン": "Blast Phial",
    "装着ビン": "Loaded Coating",
    "状態異常ビン加算値": "Status Coating Bonus",
    "天ノ型・極ノ型補正": "Heaven / Extreme Style Bonus",
    "コンボゲージ段階": "Combo Gauge Stage",
    "突進フィニッシュ倍率": "Rush Finisher Multiplier",
    "磁界状態を適用": "Apply Magnetic Field",
    "磁界：ダメージ倍率": "Magnetic Field: Damage Mult",
    "磁界：肉質軟化量": "Magnetic Field: Hitzone Soften",
    "クリティカル距離": "Critical Distance",
    "適正 (1.50)": "Critical Dist (1.50)",
    "非適正 (1.00)": "Out of Dist (1.00)",
    "速射を適用（発射数を合算）": "Apply Rapid Fire (Sum Shots)",
    "速射：発射数": "Rapid Fire: Shot Count",
    "速射：単発威力補正": "Rapid Fire: Per-Shot Mult",
    "銃傑補正": "LBG Hiden Bonus",
    "排熱補正": "Heat Beam Modifier",
    "圧縮リロード補正": "Compressed Reload Bonus",
    "狙撃補正 (1.80)": "Snipe Bonus (1.80)",
    "溜め段階": "Charge Level",
    "溜め1 (0.40)": "Charge 1 (0.40)",
    "溜め2 (1.00)": "Charge 2 (1.00)",
    "溜め3 (1.50)": "Charge 3 (1.50)",
    "溜め4": "Charge 4",
    "溜め4物理倍率": "Charge 4 Raw Mult",
    "溜め属性補正（調整値）": "Charge Element Modifier",
    "数値の提示がない個別補正は1.00（または0）を初期値とする調整欄です。砲撃・特殊弾の固定威力は選択Lvに対応する値を入力してください。": "Modifiers without preset values default to 1.00 (or 0). For fixed shelling/special ammo, enter the value for your chosen Lv.",
    "数値未収録弾の固定威力": "Unlisted Fixed Ammo Power",
    "選択Lv・型の砲撃威力 / Hit": "Shelling Power / Hit for Selected Lv & Type",

    // Right Column: Monster & Quest Setup
    "対象モンスター": "Target Monster",
    "モンスター検索（部分一致）": "Search Monster (Partial)",
    "名前・状態を入力": "Enter name or state...",
    "モンスターを選択": "Select Monster",
    "モンスター": "Monster",
    "モンスターを検索して選択してください": "Search and select a monster",
    "別個体": "Variant",
    "初期状態": "Default State",
    "通常時": "Normal",
    "クエスト防御率": "Quest Defense Rate",
    "全体防御率": "Overall Defense Rate",
    "カスタム / モンスター初期値": "Custom / Monster Default",
    "なし (1.00)": "None (1.00)",
    "G級 ★1 (0.70)": "G-Rank ★1 (0.70)",
    "G級 ★7 (0.50)": "G-Rank ★7 (0.50)",
    "辿異種 ★1 / GR200 (0.55)": "Zenith ★1 / GR200 (0.55)",
    "辿異種 ★2 / GR400 (0.45)": "Zenith ★2 / GR400 (0.45)",
    "辿異種 ★3 / GR600 (0.35)": "Zenith ★3 / GR600 (0.35)",
    "辿異種 ★4 / GR800 (0.25)": "Zenith ★4 / GR800 (0.25)",
    "ULクエスト目安 (0.20)": "UL Quest Est. (0.20)",
    "UL古龍目安 (0.15)": "UL Elder Dragon Est. (0.15)",
    "至天征伐戦 / 無双・低難度 (0.15)": "Shiten / Musou Low (0.15)",
    "無双襲撃戦・高難度 (0.05)": "Musou High Difficulty (0.05)",
    "アンリミテッドモード（UL）目安": "Unlimited Mode (UL) Est.",
    "選択モンスターのクエスト": "Quests for Selected Monster",

    // Damage & Hitzone Table
    "部位": "Part",
    "肉質(斬/打/弾)": "Hitzone (Cut/Imp/Shot)",
    "斬肉質": "Cut Hitzone",
    "打肉質": "Impact Hitzone",
    "斬・打肉質判定": "Cut / Impact Hitzone Check",
    "肉質無視": "Ignores Hitzone",
    "会心切替": "Crit Mode",
    "平均（期待値）": "Average (Expected)",
    "通常（非会心）": "Normal (Non-Crit)",
    "会心": "Critical",
    "属性切替": "Display Mode",
    "合計（物理＋属性）": "Total (Raw + Elem)",
    "合計＋内訳（物理＋属性＋固定）": "Total + Breakdown (Raw + Elem + Fixed)",
    "物理のみ": "Raw Only",
    "属性のみ": "Element Only",
    "物理 + 属性": "Raw + Element",
    "物理 + 属性 + 固定ダメージ（砲撃・変撃など）": "Raw + Element + Fixed (Shelling/Dissolver)",
    "ダメ90%+（状態内最大比）": "90%+ Max Dmg (in State)",
    "ダメ75%〜（状態内最大比）": "75%+ Max Dmg (in State)",
    "中腹判定（物理1.05倍）": "Sweetspot Hit (Raw 1.05x)",
    "※MV＝モーション値": "*MV = Motion Value",
    "元資料に数値モーション値がなく、該当Hitは別計算です": "No numeric MV in source data; this hit is calculated separately.",
    "リーチの長短による肉質補正はありません。どちらも通常の打肉質を使用します。": "Reach length does not alter hitzones; standard Impact hitzone applies.",
    "打撃肉質を参照します。溜め段階ごとのモーション値は選択中のモーションデータを使用します。": "Uses Impact hitzone. Charge MVs follow the selected motion data.",
    "斬撃は1.25倍補正、盾攻撃は打肉質・白ゲ相当。モーション強化シジルは該当Hitに適用します。": "Sword hits get 1.25x; shield hits use Impact hitzone & White sharpness. MV Sigils apply to matching hits.",

    // Status / Stagger / Part Break Tab
    "効果": "Effect",
    "1〜4回目の必要エフェクト": "1st–4th Proc Thresholds",
    "自然減少": "Natural Decay",
    "怯み耐性": "Stagger Threshold",
    "破壊条件": "Break Condition",
    "目安回数": "Est. Procs",
    "1回": "1 proc",
    "3回": "3 procs",
    "5回": "5 procs",
    "無効": "Immune",
    "蓄積値不足": "Insufficient Build-up",
    "算出不可": "N/A",
    "氷界創生スリップダメージ目安:": "Frostbite Slip Damage Est.:",
    "状態異常値は部位×モーションの直接ダメージには加算されません。": "Status values are not added to direct Part × Motion damage.",
    "状態異常攻撃強化・劇物・獅子奮迅・シジル・剣晶補正後": "After Status Up, Obscurity, Vigorous, Sigils & Crystals",
    "選択中の武器に対象モンスターへ有効な状態異常属性がありません": "Selected weapon has no effective status ailment for this monster",

    // DPS Forecast & Custom Combo
    "選択武器種の代表コンボによる理論DPS・討伐時間予測": "Theoretical DPS & Kill Time Forecast using Signature Combos",
    "実戦稼働率:": "Uptime:",
    "1.0 (壁殴り・拘束100%)": "1.0 (Dummy / Locked 100%)",
    "0.8 (張り付き・高稼働80%)": "0.8 (Aggressive 80%)",
    "0.5 (攻め継続・50%)": "0.5 (Steady Offense 50%)",
    "0.35 (実戦標準・立ち回り35%)": "0.35 (Standard Hunt 35%)",
    "0.25 (高難度・ターン制25%)": "0.25 (High Difficulty 25%)",
    "カスタム": "Custom",
    "カスタム登録:": "Custom Combo:",
    "コンボ名(任意)": "Combo Name (Optional)",
    "モーション選択...": "Select Motion...",
    "+技追加": "+ Add Move",
    "技を追加してください": "Please add moves",
    "コンボ登録": "Save Combo",
    "クリア": "Clear",
    "📥 インポート": "📥 Import",
    "初期コンボ復元": "Restore Built-in",
    "共有コンボ": "Shared Combo",
    "共有コードをコピー": "Copy Share Code",
    "表示中のコンボプリセットなし": "No active combo presets",
    "非表示（初期コンボ復元で戻せます）": "Hidden (Click Restore Built-in to recover)",
    "※コンボプリセット・F数はテスト運用中（順次調整予定）": "*Combo presets & frame counts are under active tuning.",
    "会心ダメージ倍率": "Crit Damage Mult",

    // Consecutive Hunt Queue
    "連続狩猟:": "Consecutive Hunt:",
    "最大DPS部位(弱点狙い)": "Max DPS Part (Weakspot)",
    "最大DPS部位": "Max DPS Part",
    "全部位平均": "All Parts Avg",
    "全部位平均DPS": "All Parts Avg DPS",
    "最大DPSコンボ": "Max DPS Combo",
    "全コンボ平均": "All Combos Avg",
    "＋連戦リストに追加 (最大5頭)": "+ Add to Hunt Queue (Max 5)",
    "移動待機:": "Travel / Wait:",
    "秒/頭": "s / head",
    "制限時間:": "Time Limit:",
    "無制限": "Unlimited",
    "5分": "5 min",
    "10分 (至天・極み等)": "10 min (Shiten / Kiwami)",
    "15分": "15 min",
    "20分": "20 min",
    "30分": "30 min",
    "50分 (通常クエスト)": "50 min (Standard Quest)",
    "全クリア": "Clear All",
    "削除": "Delete",

    // Toast & Alert Messages
    "先に「+技追加」で技を追加してください": "Please add moves using '+ Add Move' first",
    "モーションを選択してください": "Please select a motion",
    "同じコンボが既に登録済みです": "This combo is already registered",
    "カスタムコンボを削除しました": "Custom combo deleted",
    "初期プリセットを非表示にしました": "Built-in preset hidden",
    "初期コンボを復元しました": "Built-in combos restored",
    "連戦リストは最大5頭までです": "Hunt queue is limited to 5 monsters",
    "連戦リストをすべてクリアしました": "Cleared all monsters from hunt queue",
    "連戦リストをクリアしました": "Cleared hunt queue",
    "連戦リストを全クリアしました": "Cleared all monsters from hunt queue",
    "装備・スキル・スタイルの変更に伴い連戦リストをリセットしました": "Hunt queue reset due to equipment/skill/style change",
    "先にモンスターと武器を選択してDPSを計算してください": "Please select a monster and weapon first",
    "先に対象モンスターを選択してDPSを計算してください": "Please select a target monster first",
    "先に対象モンスターを選択してください": "Please select a target monster first",
    "共有コード（MHF_DPS:...）または共有URLを貼り付けてください:": "Paste Share Code (MHF_DPS:...) or Share URL:",
    "有効な共有コードまたは共有URLではありません": "Invalid share code or URL",
    "以下の共有コードをコピーしてください (Ctrl+C):": "Copy the share code below (Ctrl+C):",

    // Weapon Mode / Gauge Labels
    "斧・剣モード": "Axe / Sword Mode",
    "斬・打モード": "Cut / Impact Mode",
    "盾と剣": "Sword & Shield",
    "弓モード": "Bow Mode",
    "リーチ：長": "Reach: Long",
  "種族・汎用特効倍率": "Species / General Multiplier",
  "状態・モード": "State / Mode",
  "高い方を採用": "Higher Value Applies",
  "強化 (1.70)": "Enhanced (1.70)",
  "強化+1": "Enhanced +1",
  "強化+2": "Enhanced +2",
  "斬": "Cut",
  "打": "Impact",
  "弾": "Shot",
  "・連続狩猟（最大5頭）＆制限時間クリア判定・JP/EN切替・フィードバックリンクを設置": "• Added Consecutive Hunt queue (up to 5 monsters), time-limit clear check, JP/EN toggle, and feedback link",
  "🔮 シジルビューア": "🔮 Sigil Viewer",
  "・ヘッダにMHFシジル解析・ボックスビューアへの導線リンクを追加": "• Added header link to MHF Sigil Analyzer & Box Viewer",
  "・状態異常・部位破壊タブの氷界創生スリップダメージ表示位置を調整": "• Adjusted Hyokai Sosei slip damage placement under the Status table",
  "リーチモード": "Reach Mode",
    "形態・物理倍率": "Form Raw Mult",
    "形態・属性倍率": "Form Elem Mult",
    "モーション指定": "Select Motion",
    "フィニッシュ": "Finisher"
  };

  const REACH_MAP = {
    "極短": "Extreme Short",
    "短": "Short",
    "中": "Medium",
    "長": "Long",
    "極長": "Extreme Long"
  };

  function formatDurationEn(str) {
    return str.replace(/(\d+)分(\d+)秒/g, '$1m $2s').replace(/(\d+)秒/g, '$1s');
  }

  function translateText(raw) {
    if (!raw || typeof raw !== 'string') return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;

    // 1. Exact match in dictionary
    if (Object.prototype.hasOwnProperty.call(DICT, trimmed)) {
      return raw.replace(trimmed, DICT[trimmed]);
    }

    let out = trimmed;

    // 2. Dynamic patterns
    // Matching / Filtered weapon count
    out = out.replace(/^該当武器:\s*(\d+)件$/, 'Matching Weapons: $1');
    out = out.replace(/^絞り込み中:\s*(\d+)件$/, 'Filtered: $1');

    // Selected weapon banner
    out = out.replace(/^選択中:\s*(.+)$/, 'Selected: $1');

    // Reach badge
    out = out.replace(/^リーチ[：:]\s*(.+)$/, (_, val) => {
      const v = val.trim();
      return 'Reach: ' + (REACH_MAP[v] || v);
    });

    // Weapon card sub-labels
    out = out.replace(/倍率:(\d+)\s*\/\s*会心:(-?\d+%)/g, 'Raw:$1 / Aff:$2');
    out = out.replace(/－武器倍率:(\d+)－/g, '- Raw:$1 -');
    out = out.replace(/－会心付倍率:(\d+)－/g, '- Eff.Raw:$1 -');
    out = out.replace(/－属性値:(\d+)－/g, '- Elem:$1 -');
    out = out.replace(/－状態異常値:(\d+)－/g, '- Status:$1 -');

    // Raw attack formula & cap warning
    out = out.replace(/^武器倍率（表示攻撃力 ÷ (.+)）$/, 'Raw Attack (Display Attack ÷ $1)');
    out = out.replace(/^表示攻撃力 ÷ 武器種係数\((.+)\)$/, 'Display Attack ÷ Weapon Multiplier ($1)');
    out = out.replace(/^⚠️上限到達 \(本来:\s*(.+)\)$/, '⚠️ Cap Reached (Uncapped: $1)');
    out = out.replace(/^期待値計算で使う会心率:\s*(.+)$/, 'Effective Affinity for Expected Dmg: $1');
    out = out.replace(/^代表モーションの期待値ダメージ:\s*(.+)$/, 'Signature Motion Expected Dmg: $1');

    // Restore built-in button with count
    out = out.replace(/^初期コンボ復元\((\d+)\)$/, 'Restore Built-in ($1)');
    out = out.replace(/^カスタム(\d+)$/, 'Custom $1');

    // DPS Forecast sub-labels & kill time
    out = out.replace(/^1ループ\s*([\d.]+)秒\s*\((\d+F)\)$/, '1 Loop: $1s ($2)');
    out = out.replace(/^\+(\d+)爆破$/, '+$1 Blast');
    out = out.replace(/^\+(\d+)氷界$/, '+$1 Frost');
    out = out.replace(/^\+(\d+)毒$/, '+$1 Poison');
    out = out.replace(/討伐\s*(\d+)分(\d+)秒/g, 'Kill: $1m $2s');
    out = out.replace(/討伐\s*(\d+)秒/g, 'Kill: $1s');
    out = out.replace(/基準体力:\s*([\d,]+)\s*｜/g, 'Base HP: $1 |');
    out = out.replace(/｜\s*スリップ反映:\s*/g, '| Slip Included: ');
    out = out.replace(/氷界創生\(\+([^/]+)\/s\)/g, 'Frostbite (+$1/s)');
    out = out.replace(/爆破\((\d+)dmg\)/g, 'Blast ($1 dmg)');

    // Est. Procs (~N hits)
    out = out.replace(/^約(\d+)発$/, '~$1 hits');

    // Status tab application & duration
    out = out.replace(/^(\d+)回目\s*(\d+)回$/, '#$1 ($2 procs)');
    out = out.replace(/^(\d+)秒$/, '$1s');
    out = out.replace(/^肉質\s*(\d+)\s*から\s*(\d+)\s*に補正$/, 'Hitzone adjusted: $1 → $2');

    // Quest info
    out = out.replace(/^クエスト\s*(.+)$/, 'Quest $1');
    out = out.replace(/体力:\s*([\d,]+)\s*\/\s*攻撃倍率:\s*(.+)$/, 'HP: $1 / Attack Mult: $2');

    // Consecutive Hunt Queue summary & chips
    if (out.includes('合計') && out.includes('制限')) {
      out = out
        .replace(/合計\s*([^()]+)\s*\(討伐([^+]+)\+\s*移動([^)]+)\)/, (_, tot, fight, trav) => {
          return `Total: ${formatDurationEn(tot.trim())} (Fight: ${formatDurationEn(fight.trim())} + Travel: ${formatDurationEn(trav.trim())})`;
        })
        .replace(/制限(\d+)分/, 'Limit: $1m')
        .replace(/制限無制限/, 'Limit: Unlimited')
        .replace(/クリア可能\s*\(残り\s*([^)]+)\)/, (_, rem) => `Clearable (Margin: ${formatDurationEn(rem.trim())})`)
        .replace(/時間切れ\s*\(超過\s*([^)]+)\)/, (_, over) => `Time Over (+${formatDurationEn(over.trim())})`);
    }
    if (out.includes('分') && out.includes('秒') && out.includes('/s)')) {
      out = formatDurationEn(out)
        .replace(/全部位平均/g, 'All Parts Avg')
        .replace(/最大DPS部位/g, 'Max DPS Part')
        .replace(/全コンボ平均/g, 'All Combos Avg')
        .replace(/最大DPSコンボ/g, 'Max DPS Combo');
    }

    // Toast messages with variables
    out = out.replace(/^「(.+)」を登録しました$/, 'Saved "$1"');
    out = out.replace(/^「(.+)」の共有コードをコピーしました$/, 'Copied share code for "$1"');
    out = out.replace(/^共有コンボ（(\d+)件）をインポートしました$/, 'Imported $1 shared combo(s)');

    if (out !== trimmed) {
      return raw.replace(trimmed, out);
    }
    return raw;
  }

  function applyLanguage(lang) {
  if (lang === "ja") { document.querySelectorAll("option").forEach(o => { const t = o.textContent.trim(); if (t === "All Combos Avg") o.textContent = "全コンボ平均"; if (t === "Max DPS Combo") o.textContent = "最大DPSコンボ"; }); }

    currentLang = lang === 'en' ? 'en' : 'ja';
    localStorage.setItem(STORAGE_KEY, currentLang);
    document.documentElement.lang = currentLang;

    if (_observerTimer) {
      clearTimeout(_observerTimer);
      _observerTimer = null;
    }

    _isApplying = true;
    try {
      // Update toggle button badge if present
      const btn = document.getElementById('i18n-lang-toggle');
      if (btn) {
        btn.textContent = currentLang === 'en' ? '🌐 EN / JP' : '🌐 JP / EN';
      }

      // 1. Placeholders
      const inputs = document.querySelectorAll('input[placeholder], textarea[placeholder]');
      for (let i = 0; i < inputs.length; i++) {
        const el = inputs[i];
        if (!el.dataset.origPlaceholder) {
          el.dataset.origPlaceholder = el.getAttribute('placeholder') || '';
        }
        if (currentLang === 'en') {
          el.setAttribute('placeholder', translateText(el.dataset.origPlaceholder));
        } else {
          el.setAttribute('placeholder', el.dataset.origPlaceholder);
        }
      }

      // 2. Select Options
      const options = document.querySelectorAll('option');
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        if (opt._origJa === undefined) {
          opt._origJa = opt.textContent;
        }
        if (currentLang === 'en') {
          const translated = translateText(opt._origJa);
          if (opt.textContent !== translated) opt.textContent = translated;
        } else {
          if (opt.textContent !== opt._origJa) opt.textContent = opt._origJa;
        }
      }

      // 3. Visible Text Nodes
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          if (!node.parentElement) return NodeFilter.FILTER_REJECT;
          const tag = node.parentElement.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'OPTION' || tag === 'TEXTAREA') {
            return NodeFilter.FILTER_REJECT;
          }
          if (!node.nodeValue || !node.nodeValue.trim()) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const nodes = [];
      let n;
      while ((n = walker.nextNode())) {
        nodes.push(n);
      }

      for (let i = 0; i < nodes.length; i++) {
        const textNode = nodes[i];
        const curVal = textNode.nodeValue;

        if (currentLang === 'en') {
          // Save original Japanese if not yet saved or if text was dynamically re-rendered in Japanese
          if (textNode._origJa === undefined || /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(curVal)) {
            const candidate = translateText(curVal);
            if (candidate !== curVal) {
              textNode._origJa = curVal;
              textNode.nodeValue = candidate;
            }
          } else if (textNode._origJa !== undefined) {
            const candidate = translateText(textNode._origJa);
            if (curVal !== candidate) {
              textNode.nodeValue = candidate;
            }
          }
        } else {
          if (textNode._origJa !== undefined && curVal !== textNode._origJa) {
            textNode.nodeValue = textNode._origJa;
          }
        }
      }
    } finally {
      _isApplying = false;
    }
  }

  function scheduleReapply() {
    if (_isApplying || currentLang !== 'en') return;
    if (_observerTimer) clearTimeout(_observerTimer);
    _observerTimer = setTimeout(function () {
      _observerTimer = null;
      if (!_isApplying && currentLang === 'en') {
        applyLanguage('en');
      }
    }, 30);
  }

  function init() {
    document.addEventListener('click', function (e) {
      const toggleBtn = e.target && e.target.closest('#i18n-lang-toggle');
      if (toggleBtn) {
        e.preventDefault();
        const nextLang = currentLang === 'en' ? 'ja' : 'en';
        applyLanguage(nextLang);
        try {
          window.dispatchEvent(new CustomEvent('mhf:langchange', { detail: { lang: nextLang } }));
        } catch (_) {}
      }
    });

    const observer = new MutationObserver(function () {
      if (!_isApplying && currentLang === 'en') {
        scheduleReapply();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    applyLanguage(currentLang);
  }

  window.MHF_I18N = {
    applyLanguage: applyLanguage,
    getLang: function () { return currentLang; },
    t: translateText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  const lang=localStorage.getItem("mhf_sim_lang_v1")||"ja"; document.querySelectorAll("option").forEach(o => { const t=o.textContent.trim(); if(lang==="ja"){ if(t==="All Combos Avg") o.textContent="全コンボ平均"; if(t==="Max DPS Combo") o.textContent="最大DPSコンボ"; } else { if(t==="全コンボ平均") o.textContent="All Combos Avg"; if(t==="最大DPSコンボ") o.textContent="Max DPS Combo"; } });
})();
