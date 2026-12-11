(function () {
  'use strict';

  const STORAGE_KEY = 'mhf_sim_lang';
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'ja';

  const DICT = {
    '更新履歴 (Changelog)': 'Changelog',
    '更新履歴 Ver 1.0.1': 'Changelog Ver 1.0.1',
    'DPS予測テーブルのコンボ列の非表示・カスタム削除・初期コンボ復元・共有コピーボタンの動作を修正': 'Fixed hide, delete, restore, and share-copy actions for combo columns in the DPS table',
    '画面右下に更新履歴（Changelog）パネルを追加': 'Added the Changelog panel at the bottom-right corner',
    '一般公開リリース（3カラム構成・全武器種対応）': 'Public release (3-column layout, all weapon types supported)',
    '連続狩猟（最大5頭）＆制限時間クリア判定を追加': 'Added Consecutive Hunt queue (up to 5 monsters) & quest time-limit clear check',
    'UIの日英切り替え（JP / EN）対応（順次拡大中）': 'Added JP / EN UI language toggle (expanding incrementally)',
    'ヘッダにGitHub Issuesフィードバックリンクを設置': 'Added GitHub Issues feedback link in the header',
    '・DPS予測テーブルのコンボ列の非表示・カスタム削除・初期コンボ復元・共有コピーボタンの動作を修正': '・Fixed hide, delete, restore, and share-copy actions for combo columns in the DPS table',
    '・画面右下に更新履歴（Changelog）パネルを追加': '・Added the Changelog panel at the bottom-right corner',
    '・一般公開リリース（3カラム構成・全武器種対応）': '・Public release (3-column layout, all weapon types supported)',
    '・連続狩猟（最大5頭）＆制限時間クリア判定を追加': '・Added Consecutive Hunt queue (up to 5 monsters) & quest time-limit clear check',
    '・UIの日英切り替え（JP / EN）対応（順次拡大中）': '・Added JP / EN UI language toggle (expanding incrementally)',
    '・ヘッダにGitHub Issuesフィードバックリンクを設置': '・Added GitHub Issues feedback link in the header',
    'MHF-ZZ ダメージシミュレータ': 'MHF-ZZ Damage Simulator',
    '1. 武器設定': '1. Weapon Setup',
    '1. 武器選択': '1. Weapon Setup',
    '武器種': 'Weapon Type',
    '並び順': 'Sort By',
    '武器倍率（降順）': 'True Raw (Desc)',
    '武器倍率（昇順）': 'True Raw (Asc)',
    '会心率（降順）': 'Affinity (Desc)',
    '属性値（降順）': 'Element (Desc)',
    '武器名（昇順）': 'Name (Asc)',
    '武器名検索（部分一致）': 'Search Weapon Name',
    '▼ 3軸フィルタ（種類・リーチ・入手区分）': '▼ 3-Axis Filter (Type / Reach / Source)',
    '▲ 3軸フィルタ（種類・リーチ・入手区分）': '▲ 3-Axis Filter (Type / Reach / Source)',
    '種類': 'Weapon Category',
    'リーチ（複数選択可）': 'Reach (Multi-select)',
    '入手区分（複数選択可）': 'Source / Obtain Method (Multi-select)',
    '属性': 'Element',
    '状態異常': 'Status',
    'すべて': 'All',
    '前へ': 'Prev',
    '次へ': 'Next',
    '直接入力（カスタム）': 'Direct Input (Custom)',
    'リスト選択に戻す': 'Back to Weapon List',
    'カスタム入力中': 'Custom Input Active',

    '2. 武器性能・切れ味': '2. Weapon Stats & Sharpness',
    '2. 武器性能・斬れ味': '2. Weapon Stats & Sharpness',
    '切れ味 (上:通常 / 下:+1)': 'Sharpness (Top: Base / Bot: +1)',
    '斬れ味 (上:通常 / 下:+1)': 'Sharpness (Top: Base / Bot: +1)',
    '武器倍率': 'True Raw',
    '会心率(%)': 'Affinity (%)',
    '計算切れ味': 'Active Sharpness',
    '計算斬れ味': 'Active Sharpness',
    '属性値': 'Element Value',
    '属性種別': 'Element Type',
    '状態異常種別': 'Status Type',
    '状態異常値': 'Status Value',
    'なし': 'None',
    '火': 'Fire',
    '水': 'Water',
    '雷': 'Thunder',
    '氷': 'Ice',
    '龍': 'Dragon',
    '毒': 'Poison',
    '麻痺': 'Paralysis',
    '睡眠': 'Sleep',
    '爆破': 'Blast',
    '表示攻撃力': 'Display Attack',
    '有効武器倍率': 'Effective True Raw',
    '合計会心率': 'Total Affinity',
    '会心ダメージ倍率': 'Crit Multiplier',
    '属性・状態異常なし': 'No Element / Status',
    '強化レベル（進化 / G級）': 'Upgrade Level (Evo / G-Rank)',
    '空色 (1.60)': 'Sky Blue (1.60)',
    '紫 (1.50)': 'Purple (1.50)',
    '白 (1.40)': 'White (1.40)',
    '白 (1.50)': 'White (1.50)',
    '青 (1.25)': 'Blue (1.25)',
    '緑 (1.125)': 'Green (1.125)',
    '黄 (1.00)': 'Yellow (1.00)',
    '橙 (0.75)': 'Orange (0.75)',
    '赤 (0.50)': 'Red (0.50)',

    '3. スキル・火力補正': '3. Skills & Damage Modifiers',
    '※MV＝モーション値': '※MV = Motion Value',
    '基本スキル': 'Skills',
    'スキル': 'Skills',
    'アイテム・旋律': 'Items / Melodies',
    '秘伝書・覇種': 'Hiden / Conquest',
    'シジル・狩人珠': 'Sigils / Crystals',
    '武器固有': 'Weapon Unique',
    '剛撃': 'Strong Attack',
    '一閃': 'Issen',
    '見切り': 'Crit Eye',
    '火事場 / 血気活性': 'Adrenaline / Bloodlust',
    '適応撃': 'Adaptation',
    '餓狼': 'Starving Wolf',
    '閃転': 'Critical Conversion',
    '更新履歴': 'Changelog',
    '不退ノ構': 'Determination',
    '秘伝スキル': 'Hiden Skill',
    '闘覇': 'Combat Supremacy',
    '剣術+2': 'Swordsmanship +2',
    '痛撃': 'Weakness Exploit',
    '武器スタイル': 'Weapon Style',
    '地ノ型': 'Earth Style',
    '天ノ型': 'Heaven Style',
    '嵐ノ型': 'Storm Style',
    '極ノ型': 'Extreme Style',
    'モーション強化シジル': 'Motion Boost Sigil',
    '猛進': 'Rush',
    '雌伏': 'Fortification',
    '幕無': 'Ceaseless',
    '巧撃': 'Assault',
    '獅子奮迅': 'Furious',
    '吸血': 'Vampirism',
    '氷界創生': 'Frost Aura',
    '氷界創生強化': 'Frost Aura Up',
    '反射': 'Reflect',
    '刹那の守り【大】': 'Moment of Guard (L)',
    '纏雷': 'Thunder Clad',
    '消費特効': 'Consumption Slayer',
    '一点突破': 'Point Breakthrough',
    '変撃': 'Status Assault',
    '状態異常強化': 'Status Attack Up',
    '劇物取扱皆伝': 'Drug Knowledge',
    '支援': 'Assistance',
    '絆': 'Bond',
    '一匹狼': 'Lone Wolf',
    '属性攻撃強化': 'Elemental Attack Up',
    '火属性【大】': 'Fire Atk (L)',
    '水属性【大】': 'Water Atk (L)',
    '雷属性【大】': 'Thunder Atk (L)',
    '氷属性【大】': 'Ice Atk (L)',
    '龍属性【大】': 'Dragon Atk (L)',
    '属性特効': 'Elemental Exploit',
    'フィーチャー武器': 'Feature Weapon',
    '段階1': 'Stage 1',
    '段階2': 'Stage 2',
    '段階3': 'Stage 3',
    '3段階': 'Stage 3',
    '累積半分目安': 'Half Stack (Est.)',
    '反射+3＋強化': 'Reflect +3 + Up'
  };

  const REACH_MAP = {
    '極短': 'Extra Short',
    '短': 'Short',
    '中': 'Medium',
    '長': 'Long',
    '極長': 'Extra Long',
    '特': 'Special'
  };

  function translateText(str) {
    if (!str) return str;
    const trimmed = str.trim();
    if (!trimmed) return str;

    if (DICT[trimmed]) {
      return str.replace(trimmed, DICT[trimmed]);
    }

    const mCount = trimmed.match(/^該当武器:\s*(\d+)件$/);
    if (mCount) {
      return str.replace(trimmed, 'Matching Weapons: ' + mCount[1]);
    }

    const mReach = trimmed.match(/^リーチ[：:]\s*(.+)$/);
    if (mReach) {
      const rVal = mReach[1].trim();
      const enR = REACH_MAP[rVal] || rVal;
      return str.replace(trimmed, 'Reach: ' + enR);
    }

    const mLv = trimmed.match(/^(Lv\.\d+)\s*\(倍率:(\d+)\s*\/\s*会心:(-?\d+%)\)$/);
    if (mLv) {
      return str.replace(trimmed, mLv[1] + ' (Raw:' + mLv[2] + ' / Aff:' + mLv[3] + ')');
    }

    const mSub = trimmed.match(/^倍率:(\d+)\s*\/\s*会心:(-?\d+%)$/);
    if (mSub) {
      return str.replace(trimmed, 'Raw:' + mSub[1] + ' / Aff:' + mSub[2]);
    }

    return str;
  }

  function applyLanguage() {
    document.documentElement.lang = currentLang;

    const fb = document.getElementById('header-feedback-link');
    if (fb) {
      if (!fb.dataset.origJa) fb.dataset.origJa = fb.textContent;
      fb.textContent = currentLang === 'en' ? '💬 Feedback' : fb.dataset.origJa;
    }

    const toggleBtn = document.getElementById('i18n-lang-toggle');
    if (toggleBtn) {
      toggleBtn.textContent = currentLang === 'en' ? '🌐 EN / JP' : '🌐 JP / EN';
    }

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') continue;
      if (parent.closest('#header-feedback-link') || parent.closest('#i18n-lang-toggle')) continue;

      if (currentLang === 'en') {
        if (node._origJa === undefined) {
          node._origJa = node.nodeValue;
        }
        const nextVal = translateText(node._origJa);
        if (node.nodeValue !== nextVal) {
          node.nodeValue = nextVal;
        }
      } else {
        if (node._origJa !== undefined && node.nodeValue !== node._origJa) {
          node.nodeValue = node._origJa;
        }
      }
    }

    const searchInput = document.getElementById('weapon-search');
    if (searchInput) {
      if (!searchInput.dataset.origPlaceholder) {
        searchInput.dataset.origPlaceholder = searchInput.placeholder || '';
      }
      searchInput.placeholder = currentLang === 'en' ? 'e.g. Galatine' : searchInput.dataset.origPlaceholder;
    }
  }

  document.addEventListener('click', function (e) {
    if (!e.target) return;
    if (e.target.closest('#i18n-lang-toggle')) {
      e.preventDefault();
      e.stopPropagation();
      currentLang = currentLang === 'en' ? 'ja' : 'en';
      localStorage.setItem(STORAGE_KEY, currentLang);
      applyLanguage();
      return;
    }
    if (e.target.closest('#weapon-list') || e.target.closest('#weapon-filter-toggle') || e.target.closest('#weapon-custom-btn')) {
      if (currentLang === 'en') {
        setTimeout(applyLanguage, 30);
      }
    }
  });

  document.addEventListener('change', function () {
    if (currentLang === 'en') {
      setTimeout(applyLanguage, 30);
    }
  });

  window.addEventListener('DOMContentLoaded', function () {
    applyLanguage();
    setTimeout(applyLanguage, 150);
  });
})();
