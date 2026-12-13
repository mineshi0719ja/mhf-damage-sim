function isEnLang() { return localStorage.getItem("mhf_sim_lang_v1") === "en"; }
function fmtSecEn(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
}

// js/main.js - データ読み込み・UI操作・マトリクス表描画（クリーン再構築版）

const SHARPNESS_OPTIONS = [
  { label: "空色 (1.80)", value: "1.80", key: "cyan" },
  { label: "紫 (1.60)", value: "1.60", key: "purple" },
  { label: "白 (1.50)", value: "1.50", key: "white" },
  { label: "青 (1.325)", value: "1.325", key: "blue" },
  { label: "緑 (1.125)", value: "1.125", key: "green" },
  { label: "黄 (1.00)", value: "1.00", key: "yellow" },
  { label: "橙 (0.75)", value: "0.75", key: "orange" },
  { label: "赤 (0.50)", value: "0.50", key: "red" }
];

const SHARPNESS_KEYS_LIST = ["red", "orange", "yellow", "green", "blue", "white", "purple", "cyan"];
const SHARPNESS_MULT_MAP = {
  red: "0.50", orange: "0.75", yellow: "1.00", green: "1.125",
  blue: "1.325", white: "1.50", purple: "1.60", cyan: "1.80"
};

const DEFAULT_GAUGE_DATA = {
  reach: "-",
  normal: {},
  plus1: {}
};

const PAGE_SIZE = 20;
let currentPage = 1;
let currentGauge = DEFAULT_GAUGE_DATA;
let selectedWeaponEntryId = null;
let selectedMonsterQuest = null;

let weaponsCache = {};
let monstersData = [];
let motionsData = {};

const STYLE_ALIASES = {
  earth: ['earth', '地', '地ノ型', '地の型'],
  heaven: ['heaven', '天', '天ノ型', '天の型'],
  storm: ['storm', '嵐', '嵐ノ型', '嵐の型'],
  extreme: ['extreme', '極', '極ノ型', '極の型']
};

const FALLBACK_SNS_MOTIONS = [
  { name: 'JP斬り', hits: [{ part: '1段目', mv: 13, attr: '打', sharpness: '白' }, { part: '2段目', mv: 21, attr: '斬' }] },
  { name: 'スライディング', hits: [{ part: '1段目', mv: 21, attr: '斬' }] },
  { name: '斬り上げ', hits: [{ part: '1段目', mv: 20, attr: '斬' }] },
  { name: '斬り下ろし', hits: [{ part: '1段目', mv: 20, attr: '斬' }] },
  { name: '横斬り', hits: [{ part: '1段目', mv: 26, attr: '斬' }] },
  { name: '盾と剣', hits: [{ part: '1段目(盾)', mv: 10, attr: '打', sharpness: '白' }, { part: '2段目(剣)', mv: 16, attr: '斬' }] },
  { name: '回転斬り', hits: [{ part: '1段目', mv: 31, attr: '斬' }] },
  { name: 'シールドアタック', hits: [{ part: '1段目', mv: 13, attr: '打', sharpness: '白' }], eleMod: 0 },
  { name: 'シールドバッシュ', hits: [{ part: '1段目', mv: 18, attr: '打', sharpness: '白' }], eleMod: 0 },
  { name: 'ガード斬り', hits: [{ part: '1段目', mv: 18, attr: '斬' }] },
  { name: '無限連斬', hits: [{ part: '1段目', mv: 25, attr: '斬' }, { part: '2段目', mv: 25, attr: '斬' }, { part: '3段目', mv: 25, attr: '斬' }] }
];

const WEAPON_GIMMICK_TYPES = new Set([
  'sns', 'ds', 'gs', 'ls', 'lance', 'gl', 'saf', 'tonfa', 'ms', 'lbg', 'hbg', 'bow'
]);

async function init() {
  populateSharpnessSelect();
  renderSharpnessGauges(DEFAULT_GAUGE_DATA);

  try {
    const [mRes, moRes] = await Promise.all([
      fetch('data/monsters.json'),
      fetch('data/motions.json')
    ]);
    monstersData = await mRes.json();
    motionsData = await moRes.json();
    populateMonsterSelect();

    await loadWeaponsForType('sns');
    populateWeaponList();
    updateWeaponTypeUI();
    attachEvents();
    calculate();
  } catch (e) {
    console.error("初期化エラー:", e);
  }
}

function populateSharpnessSelect() {
  const select = document.getElementById('weapon-sharpness');
  if (!select) return;
  select.innerHTML = "";
  SHARPNESS_OPTIONS.forEach(opt => {
    const el = document.createElement('option');
    el.value = opt.value;
    el.textContent = opt.label;
    select.appendChild(el);
  });
  select.value = "1.80";
}

// (populateMonsterSelect およびモンスター関連関数は ui-controls.js に集約済み)

async function loadWeaponsForType(type) {
  if (weaponsCache[type]) return weaponsCache[type];
  const countEl = document.getElementById('weapon-count-info');
  if (countEl) countEl.textContent = "武器データ読み込み中...";

  try {
    let res = await fetch(`data/weapons/${type}.json`);
    if (!res.ok) {
      res = await fetch('data/weapons.json');
    }
    const rawJson = await res.json();
    const list = Array.isArray(rawJson) ? rawJson : (rawJson.weapons || []);
    const filtered = list
      .filter(w => !w.type || w.type === type)
      .map((w, idx) => ({ ...w, _id: `${type}_${idx}` }));

    weaponsCache[type] = filtered;
    return filtered;
  } catch (e) {
    console.error("武器データ読込失敗:", e);
    weaponsCache[type] = [];
    return [];
  }
}

// 属性・状態異常のアイコンと色分けバッジHTMLを生成
function formatAttributeBadges(w) {
  const badges = [];

  const eleType = w.eleType || (w.elements && w.elements[0]?.type) || '';
  const eleVal = w.ele || (w.elements && w.elements[0]?.value) || 0;

  if (eleVal > 0 || eleType) {
    const label = eleType || '属性';
    let icon = '💠';
    let cls = 'attr-default';

    if (label === '火') { icon = '🔥'; cls = 'attr-fire'; }
    else if (label === '水') { icon = '💧'; cls = 'attr-water'; }
    else if (label === '雷') { icon = '⚡'; cls = 'attr-thunder'; }
    else if (label === '氷') { icon = '❄️'; cls = 'attr-ice'; }
    else if (label === '龍') { icon = '🐉'; cls = 'attr-dragon'; }
    else if (['炎', '雷極', '光', '天翔', '熾凍', '黒焔', '奏', '闇', '風', '響', '紅魔'].includes(label)) {
      icon = '✨';
      cls = 'attr-dual';
    }
    const eleEnMap = {
      '火': 'Fire', '水': 'Water', '雷': 'Thunder', '氷': 'Ice', '龍': 'Dragon',
      '炎': 'Blaze', '雷極': 'Lightning Rod', '光': 'Light', '天翔': 'Tenshou',
      '熾凍': 'Okult', '黒焔': 'Black Flame', '奏': 'Music', '闇': 'Dark',
      '風': 'Wind', '響': 'Sound', '紅魔': 'Crimson Demon', '灼零': 'Burning Zero',
      '皇鳴': "Emperor's Roar", '属性': 'Elem'
    };
    const dispEle = (window.isEntityEn && window.isEntityEn()) ? (eleEnMap[label] || label) : label;
    badges.push(`<span class="attr-badge ${cls}">${icon}${dispEle}:${eleVal}</span>`);
  }

  const stType = w.statusType || (w.statuses && w.statuses[0]?.type) || '';
  const stVal = w.status || (w.statuses && w.statuses[0]?.value) || 0;

  if (stVal > 0 || stType) {
    const sLabel = stType || '異常';
    let sIcon = '🧪';
    let sCls = 'attr-default';

    if (sLabel === '毒') { sIcon = '☠️'; sCls = 'attr-poison'; }
    else if (sLabel === '麻痺') { sIcon = '⚡'; sCls = 'attr-para'; }
    else if (sLabel === '睡眠') { sIcon = '💤'; sCls = 'attr-sleep'; }
    else if (sLabel === '爆破') { sIcon = '💥'; sCls = 'attr-blast'; }
    const stEnMap = {
      '毒': 'Poison', '麻痺': 'Paralysis', '睡眠': 'Sleep', '爆破': 'Blast', '異常': 'Status'
    };
    const dispSt = (window.isEntityEn && window.isEntityEn()) ? (stEnMap[sLabel] || sLabel) : sLabel;
    badges.push(`<span class="attr-badge ${sCls}">${sIcon}${dispSt}:${stVal}</span>`);
  }

  return badges.join('');
}

let currentSelectedWeapon = null;

// 武器名から末尾の「Lv100」「Lv.50」等を除いたベース名を取得してグルーピング用に使う
function getWeaponBaseName(name) {
  return (name || '').replace(/\s*Lv\.?\s*\d+$/i, '').trim();
}

function getWeaponLevel(weapon) {
  const rawLevel = weapon.level;
  const numericLevel = typeof rawLevel === 'number'
    ? rawLevel
    : Number(String(rawLevel ?? '').match(/\d+/)?.[0]);
  if (Number.isFinite(numericLevel) && numericLevel > 0) return numericLevel;
  return Number(weapon.name?.match(/\s*Lv\.?\s*(\d+)$/i)?.[1]) || 0;
}

function getWeaponElementType(weapon) {
  return weapon.eleType || weapon.elements?.[0]?.type || '';
}

function getWeaponStatusType(weapon) {
  return weapon.statusType || weapon.statuses?.[0]?.type || '';
}

function selectWeapon(w) {
  currentSelectedWeapon = w;
  selectedWeaponEntryId = w._id;

  const lvGroup = document.getElementById('weapon-level-group');
  const lvSelect = document.getElementById('weapon-level-select');
  const variants = w._levelVariants || [];

  if (lvGroup && lvSelect && variants.length > 0) {
    lvSelect.innerHTML = "";
    variants.forEach((v, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      const elementType = getWeaponElementType(v);
      opt.textContent = `Lv.${v._levelNumber} (倍率:${v.raw} / 会心:${v.affinity || 0}%` + (v.ele ? ` / ${elementType || '属'}:${v.ele}` : '') + `)`;
      lvSelect.appendChild(opt);
    });
    const maxIdx = variants.length - 1;
    lvSelect.value = String(maxIdx);
    lvGroup.style.display = "block";
    currentSelectedWeapon = {
      ...w,
      ...variants[maxIdx],
      _id: w._id,
      displayName: w.displayName,
      _levelVariants: variants
    };
    applyWeaponLevelData(currentSelectedWeapon);
  } else {
    if (lvGroup) lvGroup.style.display = "none";
    if (lvSelect) lvSelect.replaceChildren();
    applyWeaponLevelData(w);
  }

  document.querySelectorAll('.weapon-list-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.entryId === w._id);
  });
  calculate();
}

function updateWeaponTypeUI() {
  const type = document.getElementById('weapon-type')?.value || 'sns';
  const cfg = WEAPON_CONFIG[type] || WEAPON_CONFIG.sns;
  const rawLabel = document.getElementById('label-weapon-raw');
  if (rawLabel) {
    rawLabel.textContent = '武器倍率';
    rawLabel.title = `表示攻撃力 ÷ 武器種係数(${cfg.mult})`;
  }
  const hidenLabel = document.getElementById('label-hiden');
  if (hidenLabel) {
    hidenLabel.textContent = '秘伝スキル';
    hidenLabel.title = `${cfg.hidenName}（倍率${cfg.hidenMult}倍）`;
  }
  updateNoElementalSkillUI(type);
  updateWeaponGimmickUI(type);
  updateWeaponMotionOptions(type);
}

function updateNoElementalSkillUI(weaponType) {
  const control = document.getElementById('skill-non-elemental');
  if (!control) return;
  const supported = weaponType === 'sns' || weaponType === 'bow';
  if (!supported) control.checked = false;
  control.disabled = !supported;
}

function updateWeaponGimmickUI(weaponType) {
  document.querySelectorAll('[data-weapon-gimmick]').forEach(panel => {
    panel.classList.toggle('active', panel.dataset.weaponGimmick === weaponType);
  });
  const hasGimmick = WEAPON_GIMMICK_TYPES.has(weaponType);
  const gimmickTab = document.getElementById('tab-weapon-gimmick');
  document.querySelector('.skill-tabs')?.classList.toggle('has-weapon-gimmick', hasGimmick);
  if (gimmickTab) gimmickTab.hidden = !hasGimmick;
  if (!hasGimmick && gimmickTab?.classList.contains('active')) {
    activateSkillTab('panel-skills');
  }
}

function updateExclusiveSkillControls() {
  const futaiEnabled = Boolean(document.getElementById('skill-futai')?.checked);
  ['skill-weakpoint', 'skill-element-weakpoint'].forEach(id => {
    const control = document.getElementById(id);
    if (!control) return;
    if (futaiEnabled) control.checked = false;
    control.disabled = futaiEnabled;
  });
}

function activateSkillTab(panelId) {
  document.querySelectorAll('[data-skill-tab]').forEach(tab => {
    const selected = tab.dataset.skillTab === panelId;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
  });
  document.querySelectorAll('.skill-panel').forEach(panel => {
    panel.hidden = panel.id !== panelId;
  });
}

function updateWeaponMotionOptions(weaponType) {
  const weaponData = motionsData?.weapons?.[weaponType];
  const modeSelect = document.getElementById('weapon-motion-mode');
  const modeGroup = document.getElementById('weapon-motion-mode-group');
  const modes = Array.isArray(weaponData?.modes) ? weaponData.modes : [];
  const previousMode = modeSelect?.value;
  const modeLabels = {
    ds: '鬼人状態',
    saf: '斧・剣モード',
    tonfa: 'リーチモード',
    ms: '斬・打モード',
    bow: '弓モード'
  };
  const modeLabel = document.getElementById('label-weapon-motion-mode');
  if (modeLabel) modeLabel.textContent = modeLabels[weaponType] || '状態・モード';

  if (modeSelect) {
    modeSelect.replaceChildren();
    modes.forEach(mode => modeSelect.add(new Option(mode.label, mode.id)));
    if (modes.some(mode => mode.id === previousMode)) modeSelect.value = previousMode;
    else if (modes.length) modeSelect.value = modes[0].id;
  }
  if (modeGroup) modeGroup.style.display = modes.length > 1 ? '' : 'none';

  updateAvailableStyles(weaponData, getSelectedMotionMode(weaponData, modeSelect?.value));
}

function getSelectedMotionMode(weaponData, modeId) {
  if (!Array.isArray(weaponData?.modes)) return null;
  return weaponData.modes.find(mode => mode.id === modeId) || weaponData.modes[0] || null;
}

function updateAvailableStyles(weaponData, selectedMode) {
  const styleSelect = document.getElementById('weapon-style');
  if (!styleSelect) return;

  const options = [...styleSelect.options];
  const available = options.filter(option => {
    if (!selectedMode) return true;
    if (selectedMode.styles) return (selectedMode.styles[option.value] || []).length > 0;
    return selectedMode.motions?.some(motion => motion.styles?.includes(option.value)) || false;
  });
  options.forEach(option => {
    option.disabled = !available.includes(option);
  });

  if (available.length && !available.some(option => option.value === styleSelect.value)) {
    styleSelect.value = available[0].value;
  }
}

function attachEvents() {
  updateExclusiveSkillControls();
  document.getElementById('skill-futai')?.addEventListener('change', updateExclusiveSkillControls);
  document.getElementById('skill-origin-armor')?.addEventListener('change', () => {
    if (currentSelectedWeapon) {
      applyWeaponLevelData(currentSelectedWeapon);
    } else {
      renderSharpnessGauges(DEFAULT_GAUGE_DATA);
    }
    calculate();
  });

  document.querySelectorAll('[data-skill-tab]').forEach(button => {
    button.addEventListener('click', () => {
      activateSkillTab(button.dataset.skillTab);
    });
  });

  document.getElementById('weapon-type')?.addEventListener('change', async (e) => {
    currentPage = 1;
    selectCustomWeapon(false);
    updateWeaponTypeUI();
    await loadWeaponsForType(e.target.value);
    populateWeaponList();
    calculate();
  });

  // 3軸フィルタのイベント登録
  const filterToggle = document.getElementById('weapon-filter-toggle');
  const filterPanel = document.getElementById('weapon-filter-panel');
  if (filterToggle && filterPanel) {
    filterToggle.addEventListener('click', () => {
      const isHidden = filterPanel.style.display === 'none';
      filterPanel.style.display = isHidden ? 'flex' : 'none';
      filterToggle.setAttribute('aria-expanded', String(isHidden));
      updateWeaponFilterStateUI();
    });
  }

  document.getElementById('weapon-category-filter')?.addEventListener('change', () => {
    currentPage = 1;
    populateWeaponList();
    updateWeaponFilterStateUI();
  });

  document.querySelectorAll('.weapon-filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      currentPage = 1;
      populateWeaponList();
      updateWeaponFilterStateUI();
    });
  });

  ['weapon-sort', 'weapon-element-filter', 'weapon-status-filter', 'weapon-ele-type', 'weapon-status-type', 'weapon-ele', 'weapon-status'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => {
      currentPage = 1;
      populateWeaponList();
    });
  });

  document.getElementById('weapon-search')?.addEventListener('input', () => {
    currentPage = 1;
    populateWeaponList();
  });

  document.getElementById('monster-search')?.addEventListener('input', populateMonsterSelect);
  document.getElementById('monster-select')?.addEventListener('change', (event) => {
    setMonsterDefenseRate(event.target.value);
  });
  document.getElementById('defense-rate-preset')?.addEventListener('change', (event) => {
    const presetValue = event.target.value;
    if (presetValue === 'custom') {
      const monsterKey = document.getElementById('monster-select')?.value || '';
      setMonsterDefenseRate(monsterKey);
      return;
    }
    const selectedOption = event.target.selectedOptions?.[0];
    if (presetValue.startsWith('quest:')) {
      const questIndex = Number(presetValue.slice('quest:'.length));
      const selectedMonster = monstersData.find(row =>
        getMonsterKey(row) === (document.getElementById('monster-select')?.value || '')
      );
      selectedMonsterQuest = selectedMonster?.quests?.[questIndex] || null;
    } else {
      selectedMonsterQuest = null;
    }
    const defenseRate = Number(selectedOption?.dataset.rate ?? presetValue);
    const defenseInput = document.getElementById('defense-rate');
    if (defenseInput && Number.isFinite(defenseRate)) {
      defenseInput.value = defenseRate.toFixed(2);
    }
  });
  document.getElementById('defense-rate')?.addEventListener('input', () => {
    const preset = document.getElementById('defense-rate-preset');
    if (preset) preset.value = 'custom';
    selectedMonsterQuest = null;
  });

  document.querySelectorAll('[data-result-tab]').forEach(button => {
    button.addEventListener('click', () => {
      const panelId = button.dataset.resultTab;
      document.querySelectorAll('[data-result-tab]').forEach(tab => {
        const selected = tab === button;
        tab.classList.toggle('active', selected);
        tab.setAttribute('aria-selected', String(selected));
      });
      document.querySelectorAll('.result-panel').forEach(panel => {
        panel.hidden = panel.id !== panelId;
      });
    });
  });

  document.getElementById('weapon-page-prev')?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      populateWeaponList();
    }
  });

  document.getElementById('weapon-page-next')?.addEventListener('click', () => {
    currentPage++;
    populateWeaponList();
  });

  document.getElementById('weapon-custom-btn')?.addEventListener('click', () => selectCustomWeapon(true));

  document.getElementById('btn-kyokusei-max')?.addEventListener('click', () => {
    const el = document.getElementById('skill-kyokusei');
    if (el) { el.value = 65; calculate(); }
  });

  document.querySelectorAll('input, select').forEach(el => {
    el.addEventListener('input', calculate);
    el.addEventListener('change', () => {
      if (el.id === 'weapon-motion-mode') {
        const type = document.getElementById('weapon-type')?.value || 'sns';
        const weaponData = motionsData?.weapons?.[type];
        updateAvailableStyles(weaponData, getSelectedMotionMode(weaponData, el.value));
      }
      calculate();
    });
  });

  document.getElementById('weapon-level-select')?.addEventListener('change', (e) => {
    if (!currentSelectedWeapon || !Array.isArray(currentSelectedWeapon._levelVariants)) return;
    const variants = currentSelectedWeapon._levelVariants;
    const lvObj = variants[Number(e.target.value)];
    if (lvObj) {
      currentSelectedWeapon = {
        ...currentSelectedWeapon,
        ...lvObj,
        _levelVariants: variants
      };
      applyWeaponLevelData(currentSelectedWeapon);
      calculate();
    }
  });
}

function calculate() {
  if (typeof window.runDamageCalculation === 'function') {
    window.runDamageCalculation({
      weaponConfig: WEAPON_CONFIG,
      monstersData,
      motionsData
    });
    return;
  }

  const weaponState = getWeaponStateForCalculation();
  updateDamageStats(weaponState);
  renderMatrixTable(weaponState);
  }

function updateDamageStats(weaponState) {
  const isUnselected = !currentSelectedWeapon && (Number(document.getElementById('weapon-raw')?.value || 0) === 0);
  const values = {
    'stat-display-attack': isUnselected ? '-' : weaponState.displayAttack.toLocaleString('ja-JP'),
    'stat-effective-raw': isUnselected ? '-' : weaponState.totalRaw.toLocaleString('ja-JP'),
    'stat-total-affinity': isUnselected ? '-' : `${weaponState.rawTotalAff}%`,
    'stat-crit-multiplier': isUnselected ? '-' : `×${weaponState.critMult.toFixed(2)}`
  };
  Object.entries(values).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if (element) {
      element.textContent = value;
      if (id === 'stat-total-affinity') {
        element.title = `期待値計算で使う会心率: ${weaponState.effectiveAff}%`;
      }
    }
  });
  const rawCapWarning = document.getElementById('stat-raw-cap-warning');
  if (rawCapWarning) {
    const cappedRaw = weaponState.mmCapWarning;
    rawCapWarning.hidden = cappedRaw == null;
    rawCapWarning.textContent = cappedRaw == null
      ? ''
      : `⚠️上限到達 (本来: ${cappedRaw.toLocaleString('ja-JP')})`;
  }
  const hyokaiStage = Number(document.getElementById('skill-hyokaisosei')?.value || 0);
  const hyokaiEnhanced = Boolean(document.getElementById('skill-hyokai-enhanced')?.checked);
  const hyokaiPanel = document.getElementById('hyokai-slip-panel');
  const hyokaiText = document.getElementById('hyokai-slip-text');
  if (hyokaiPanel && hyokaiText) {
    if (hyokaiStage > 0) {
      const coefficients = { 1: 0.042, 2: 0.096, 3: 0.150 };
      const coeff = coefficients[hyokaiStage] || 0.042;
      const defRate = Number(document.getElementById('defense-rate')?.value || 1.0);
      const baseRaw = Number(document.getElementById('weapon-raw')?.value || 500);
      const slipDamage = Math.floor(baseRaw * coeff * (Number.isFinite(defRate) ? defRate : 1.0));
      const sec10 = slipDamage * 10;
      const sec30 = slipDamage * 30;
      const graceText = hyokaiEnhanced ? '（強化：猶予+4秒）' : '';
      hyokaiPanel.style.display = '';
      hyokaiText.textContent = `段階${hyokaiStage}：毎秒 約 ${slipDamage} ダメージ（10秒累計:約${sec10} / 30秒累計:約${sec30}）${graceText}`;
    } else {
      hyokaiPanel.style.display = 'none';
      hyokaiText.textContent = '-';
    }
  }

  const badgeContainer = document.getElementById('effective-element-badges');
  if (badgeContainer) {
    badgeContainer.innerHTML = '';
    const elements = weaponState.effectiveElements || {};
    const eleEntries = Object.entries(elements).filter(([, val]) => val > 0);
    
    const hasStatus = weaponState.statusType && weaponState.totalStatusDisplay > 0;
    const stType = weaponState.statusType;
    const stVal = weaponState.totalStatusDisplay;

    if (eleEntries.length === 0 && !hasStatus) {
      badgeContainer.innerHTML = '<span style="color: #888;">属性・状態異常なし</span>';
    } else {
      const icons = { '火': '🔥', '水': '💧', '雷': '⚡', '氷': '❄️', '龍': '🐉' };
      const classes = { '火': 'attr-fire', '水': 'attr-water', '雷': 'attr-thunder', '氷': 'attr-ice', '龍': 'attr-dragon' };
      
      eleEntries.forEach(([el, val]) => {
        const icon = icons[el] || '💠';
        const cls = classes[el] || 'attr-default';
        const span = document.createElement('span');
        span.className = `attr-badge ${cls}`;
        span.style.cssText = 'display: inline-flex; align-items: center; padding: 2px 6px; border-radius: 4px; font-size: 11px; background: #161b22; border: 1px solid #30363d; color: #e6edf3;';
        const _eleMap2 = {'火':'Fire','水':'Water','雷':'Thunder','氷':'Ice','龍':'Dragon','炎':'Blaze','雷極':'Lightning Rod','光':'Light','天翔':'Tenshou','熾凍':'Okult','黒焔':'Black Flame','奏':'Music','闇':'Dark','風':'Wind','響':'Sound','紅魔':'Crimson Demon','灼零':'Burning Zero','皇鳴':"Emperor's Roar"};
    const _dispEl2 = (window.isEntityEn && window.isEntityEn()) ? (_eleMap2[el] || el) : el;
    span.textContent = `${icon} ${_dispEl2}: ${val.toLocaleString('ja-JP')}`;
        badgeContainer.appendChild(span);
      });

      if (hasStatus && ['毒', '麻痺', '睡眠', '爆破'].includes(stType) && stVal > 0) {
        let sIcon = '🧪';
        let sCls = 'attr-default';
        if (stType === '毒') { sIcon = '☠️'; sCls = 'attr-poison'; }
        else if (stType === '麻痺') { sIcon = '⚡'; sCls = 'attr-para'; }
        else if (stType === '睡眠') { sIcon = '💤'; sCls = 'attr-sleep'; }
        else if (stType === '爆破') { sIcon = '💥'; sCls = 'attr-blast'; }

        const span = document.createElement('span');
        span.className = `attr-badge ${sCls}`;
        span.style.cssText = 'display: inline-flex; align-items: center; padding: 2px 6px; border-radius: 4px; font-size: 11px; background: #161b22; border: 1px solid #30363d; color: #e6edf3;';
        const _stMap2 = {'毒':'Poison','麻痺':'Paralysis','睡眠':'Sleep','爆破':'Blast'};
    const _dispSt2 = (window.isEntityEn && window.isEntityEn()) ? (_stMap2[stType] || stType) : stType;
    span.textContent = `${sIcon} ${_dispSt2}: ${stVal.toLocaleString('ja-JP')}`;
        badgeContainer.appendChild(span);
      }
    }
  }
}

function renderMatrixTable(weaponState) {
  const thead = document.getElementById('damage-matrix-head');
  const tbody = document.getElementById('damage-matrix-body');
  if (!thead || !tbody) return;

  const {
    totalRaw, effectiveAff, critMult, sharpness, totalEleDisplay,
    elementType, type: weaponType, modeId, physicalMultiplier, weaponElementMultiplier,
    gunnerPhysicalMultiplier, bowPhysicalMultiplier, bowElementMultiplier,
    gsCenterMultiplier, lanceHitZoneMode, lanceFinisherMultiplier, lanceStyleMultiplier,
    magneticSoftening, magneticMultiplier, gunnerDistanceMultiplier, gunnerAmmoBoost,
    rapidShotMultiplier, rapidShotCount, rapidFireActive, fixedHitDamage,
    fixedHitMultiplier, weakpointBonus, weakpointSkillActive, adaptabilityActive,
    swordArtMultiplier, henkaDamage, elementWeakpointActive, hasFutai
  } = weaponState;
  const styleKey = document.getElementById('weapon-style')?.value || 'extreme';
  const useMotionSigil = Boolean(document.getElementById('skill-motion-sigil')?.checked);
  const critMode = document.getElementById('result-crit-mode')?.value || 'expected';
  const eleMode = document.getElementById('result-ele-mode')?.value || 'total';
  const hitzoneColumns = [
    { label: '斬', field: 'cut', kind: 'physical' },
    { label: '打', field: 'impact', kind: 'physical' },
    { label: '弾', field: 'shot', kind: 'physical' },
    { label: '火', field: 'fire', kind: 'element' },
    { label: '水', field: 'water', kind: 'element' },
    { label: '雷', field: 'thunder', kind: 'element' },
    { label: '龍', field: 'dragon', kind: 'element' },
    { label: '氷', field: 'ice', kind: 'element' }
  ];

  const typeMotions = motionsData?.weapons?.[weaponType] ?? motionsData?.[weaponType] ?? motionsData;
  const modeKey = document.getElementById('weapon-motion-mode')?.value;
  const activeMotions = getMotionsForStyle(typeMotions, styleKey, modeKey);
  if (activeMotions.length === 0 && weaponType === 'sns') {
    activeMotions.push(...FALLBACK_SNS_MOTIONS);
  }

  const guardWeapons = ['sns', 'gs', 'lance', 'gl', 'saf', 'ms', 'hbg'];
  const isGuardWeapon = guardWeapons.includes(weaponType);
  const setsunaChecked = Boolean(document.getElementById('skill-setsuna')?.checked);
  const sesshokuMv = Number(document.getElementById('skill-sesshoku')?.value || 0);

  const dynamicMotions = [...activeMotions];
  if (isGuardWeapon && sesshokuMv === 68 && setsunaChecked) {
    dynamicMotions.push({ name: '反射4＋刹那【大】 (MV92)', hits: [{ type: 'cut', mv: 92, eleMod: 0 }] });
  } else {
    if (isGuardWeapon && setsunaChecked) {
      dynamicMotions.push({ name: '刹那【大】 (MV72)', hits: [{ type: 'cut', mv: 72, eleMod: 0 }] });
    }
    if (isGuardWeapon && sesshokuMv > 0) {
      const sesshokuLabels = {
        24: '反射+1 (MV24)',
        36: '反射+2 (MV36)',
        48: '反射+3 (MV48)',
        68: '反射+3＋強化 (MV68)'
      };
      const label = sesshokuLabels[sesshokuMv] || `反射 (MV${sesshokuMv})`;
      dynamicMotions.push({ name: label, hits: [{ type: 'cut', mv: sesshokuMv, eleMod: 0 }] });
    }
  }

  let headHtml = '<tr><th>部位</th>';
  hitzoneColumns.forEach(column => {
    headHtml += `<th class="hitzone-heading">${column.label}</th>`;
  });
  dynamicMotions.forEach(m => {
    const isEnTh = window.isEntityEn && window.isEntityEn();
    const rapidSuffix = weaponType === 'lbg' && rapidFireActive
      && m.hits?.some(hit => normalizeAttackType(hit) === 'shot')
      ? (isEnTh ? ` (Rapid x${rapidShotCount})` : ` (速射${rapidShotCount}発)`)
      : '';
    const chargeVal = document.getElementById('bow-charge-stage')?.value || 3;
    const chargeSuffix = weaponType === 'bow' && m.hits?.some(hit => normalizeAttackType(hit) === 'shot')
      ? (isEnTh ? ` (Charge ${chargeVal})` : ` (溜め${chargeVal})`)
      : '';
    const dispMName = window.tMotion ? window.tMotion(m.name) : m.name;
    headHtml += `<th>${escapeHtml(`${dispMName}${rapidSuffix}${chargeSuffix}`)}</th>`;
  });
  headHtml += '</tr>';
  thead.innerHTML = headHtml;

  const selectedMonster = document.getElementById('monster-select')?.value || '';
  const targetList = selectedMonster
    ? (Array.isArray(monstersData) ? monstersData : []).filter(row => getMonsterKey(row) === selectedMonster)
    : [];
  const staggerDamageByPart = {};
  const dpsMatrixRows = [];
  const phaseGroups = [];
  targetList.forEach(row => {
    const phase = row.phase || row.condition || '通常時';
    const currentGroup = phaseGroups[phaseGroups.length - 1];
    if (currentGroup?.phase === phase) {
      currentGroup.rows.push(row);
    } else {
      phaseGroups.push({ phase, rows: [row] });
    }
  });
  const tableColumnCount = hitzoneColumns.length + dynamicMotions.length + 1;
  let bodyHtml = phaseGroups.length
    ? ''
    : '<tr><td class="part-cell" colspan="100">モンスターを検索して選択してください</td></tr>';

  phaseGroups.forEach(group => {
    bodyHtml += `<tr class="phase-group-row"><th class="phase-cell" colspan="${tableColumnCount}">▼ ${escapeHtml(window.tState ? window.tState(group.phase) : group.phase)}</th></tr>`;

    // 事前計算：このフェーズ内の各モーション列ごとの最大ダメージ値（maxVal）を算出
    // 事前計算：このフェーズ内（状態ブロック内）の全部位×全モーション中の最大ダメージ値（stateMaxDamage）を算出
    let stateMaxDamage = 0;
    const precalculatedRowDamages = [];

    group.rows.forEach(row => {
      const { hitEle, elementSkillMultiplier } = getEffectiveElementParams(
        row, elementType, hasFutai, elementWeakpointActive
      );
      const defenseInput = document.getElementById('defense-rate')?.value;
      const enteredDefense = defenseInput === undefined || defenseInput.trim() === ''
        ? Number(row.def)
        : Number(defenseInput);
      const defRate = Number.isFinite(enteredDefense) ? enteredDefense : 1.0;

      const rowDamages = [];
      dynamicMotions.forEach((m) => {
        const hits = m.hits || [{ type: m.type || 'cut', mv: m.mv || 15, sigilMv: m.sigilMv, eleMod: m.eleMod ?? 1.0 }];
        let sumNorm = 0;
        let sumCrit = 0;
        let sumEle = 0;
        let sumFixed = 0;
        let supportedHitCount = 0;

        hits.forEach(h => {
          if (h.mv === null || h.unsupported) {
            const fixedDamage = getFixedDamageForHit(
              weaponType, m, h, fixedHitDamage, fixedHitMultiplier,
              gunnerPhysicalMultiplier, rapidShotMultiplier
            );
            if (fixedDamage > 0) {
              const fixed = fixedDamage;
              sumNorm += fixed;
              sumCrit += fixed;
              sumFixed += fixed;
              supportedHitCount++;
            }
            return;
          }
          const sigilMv = h.sigilMv ?? h.sigilBonus;
          const mv = (useMotionSigil && sigilMv) ? sigilMv : h.mv;
          const attackType = getEffectiveAttackType(weaponType, modeId, h, lanceHitZoneMode);
          const physicalHitzoneType = attackType !== 'ignore' && adaptabilityActive
            ? 'best'
            : (weaponType === 'tonfa' && attackType !== 'ignore' ? 'impact' : attackType);
          let targetZone = physicalHitzoneType === 'best'
            ? Math.max(
              getAttackHitzone(row, 'cut'),
              getAttackHitzone(row, 'impact'),
              getAttackHitzone(row, 'shot')
            )
            : getAttackHitzone(row, physicalHitzoneType);
          const painBonus = weakpointSkillActive && targetZone >= 35 ? 5 : 0;
          const hitZone = Math.min(100, targetZone
            + (attackType === 'ignore' ? 0 : weakpointBonus + painBonus + magneticSoftening));
          const sharpMod = attackType === 'shot'
            ? 1
            : (['白', 'white'].includes(h.sharpness) ? 1.50 : sharpness);
          const wepMod = (attackType === 'cut' && weaponType === 'sns') ? 1.25 : 1.0;
          let motionPhysicalMultiplier = physicalMultiplier;
          let motionElementMultiplier = weaponElementMultiplier;

          if (weaponType === 'gs') motionPhysicalMultiplier *= gsCenterMultiplier;
          if (weaponType === 'ms') motionPhysicalMultiplier *= magneticMultiplier;
          if (weaponType === 'lance') {
            if (m.name.includes('フィニッシュ')) motionPhysicalMultiplier *= lanceFinisherMultiplier;
            if (['heaven', 'extreme'].includes(styleKey)) {
              motionPhysicalMultiplier *= lanceStyleMultiplier;
            }
          }
          if (attackType === 'shot') {
            const ammoCategory = getRangedAttackCategory(m.name);
            const ammoMultiplier = ammoCategory === gunnerAmmoBoost
              ? (GUNNER_AMMO_MULTIPLIERS[ammoCategory] || 1)
              : 1;
            motionPhysicalMultiplier *= gunnerDistanceMultiplier * ammoMultiplier;
            if (weaponType === 'lbg') motionPhysicalMultiplier *= rapidShotMultiplier * gunnerPhysicalMultiplier;
            if (weaponType === 'hbg') motionPhysicalMultiplier *= gunnerPhysicalMultiplier;
            if (weaponType === 'bow') {
              motionPhysicalMultiplier *= bowPhysicalMultiplier;
              motionElementMultiplier *= bowElementMultiplier;
            }
          }
          const physN = totalRaw * (mv / 100) * sharpMod * wepMod * (hitZone / 100)
            * motionPhysicalMultiplier;
          const physNWithPursuit = physN * (1 + swordArtMultiplier);
          const physC = physNWithPursuit * (m.critEligible === false || h.critEligible === false ? 1 : critMult);
          const eleD = (attackType === 'impact' || attackType === 'ignore')
            ? 0
            : (totalEleDisplay / 10) * (h.eleMod ?? m.eleMod ?? 1.0)
              * (hitEle / 100) * motionElementMultiplier * elementSkillMultiplier;

          const physicalNorm = physNWithPursuit;
          const physicalCrit = physC;
          sumNorm += physicalNorm;
          sumCrit += physicalCrit;
          sumEle += eleD;
          supportedHitCount++;
        });

        if (henkaDamage > 0 && supportedHitCount > 0) {
          const statusDamage = henkaDamage;
          sumNorm += statusDamage;
          sumCrit += statusDamage;
        }

        const calcFinal = (p, e) => {
          if (eleMode === 'phys') return Math.max(1, floorWithPrecision(p * defRate));
          if (eleMode === 'ele') return floorWithPrecision(e * defRate);
          return Math.max(1, floorWithPrecision((p + e) * defRate));
        };

        const valNorm = calcFinal(sumNorm, sumEle);
        const valCrit = calcFinal(sumCrit, sumEle);
        const valExp = Math.round((valNorm * (100 - effectiveAff) + valCrit * effectiveAff) / 100);
        const displayVal = critMode === 'normal' ? valNorm : (critMode === 'crit' ? valCrit : valExp);

        if (supportedHitCount > 0 && displayVal > stateMaxDamage) {
          stateMaxDamage = displayVal;
        }
        rowDamages.push({ displayVal, supportedHitCount });
      });
      precalculatedRowDamages.push({ row, rowDamages });
    });

    const maxDamageByMotion = {};
    dynamicMotions.forEach((m, mIndex) => {
      let maxD = 0;
      group.rows.forEach(row => {
        const { hitEle, elementSkillMultiplier } = getEffectiveElementParams(
          row, elementType, hasFutai, elementWeakpointActive
        );
        const defenseInput = document.getElementById('defense-rate')?.value;
        const enteredDefense = defenseInput === undefined || defenseInput.trim() === ''
          ? Number(row.def)
          : Number(defenseInput);
        const defRate = Number.isFinite(enteredDefense) ? enteredDefense : 1.0;

        const hits = m.hits || [{ type: m.type || 'cut', mv: m.mv || 15, sigilMv: m.sigilMv, eleMod: m.eleMod ?? 1.0 }];
        let sumNorm = 0;
        let sumCrit = 0;
        let sumEle = 0;
        let sumFixed = 0;
        let supportedHitCount = 0;

        hits.forEach(h => {
          if (h.mv === null || h.unsupported) {
            const fixedDamage = getFixedDamageForHit(
              weaponType, m, h, fixedHitDamage, fixedHitMultiplier,
              gunnerPhysicalMultiplier, rapidShotMultiplier
            );
            if (fixedDamage > 0) {
              const fixed = fixedDamage;
              sumNorm += fixed;
              sumCrit += fixed;
              sumFixed += fixed;
              supportedHitCount++;
            }
            return;
          }
          const sigilMv = h.sigilMv ?? h.sigilBonus;
          const mv = (useMotionSigil && sigilMv) ? sigilMv : h.mv;
          const attackType = getEffectiveAttackType(weaponType, modeId, h, lanceHitZoneMode);
          const physicalHitzoneType = attackType !== 'ignore' && adaptabilityActive
            ? 'best'
            : (weaponType === 'tonfa' && attackType !== 'ignore' ? 'impact' : attackType);
          let targetZone = physicalHitzoneType === 'best'
            ? Math.max(
              getAttackHitzone(row, 'cut'),
              getAttackHitzone(row, 'impact'),
              getAttackHitzone(row, 'shot')
            )
            : getAttackHitzone(row, physicalHitzoneType);
          const painBonus = weakpointSkillActive && targetZone >= 35 ? 5 : 0;
          const hitZone = Math.min(100, targetZone
            + (attackType === 'ignore' ? 0 : weakpointBonus + painBonus + magneticSoftening));
          const sharpMod = attackType === 'shot'
            ? 1
            : (['白', 'white'].includes(h.sharpness) ? 1.50 : sharpness);
          const wepMod = (attackType === 'cut' && weaponType === 'sns') ? 1.25 : 1.0;
          let motionPhysicalMultiplier = physicalMultiplier;
          let motionElementMultiplier = weaponElementMultiplier;

          if (weaponType === 'gs') motionPhysicalMultiplier *= gsCenterMultiplier;
          if (weaponType === 'ms') motionPhysicalMultiplier *= magneticMultiplier;
          if (weaponType === 'lance') {
            if (m.name.includes('フィニッシュ')) motionPhysicalMultiplier *= lanceFinisherMultiplier;
            if (['heaven', 'extreme'].includes(styleKey)) {
              motionPhysicalMultiplier *= lanceStyleMultiplier;
            }
          }
          if (attackType === 'shot') {
            const ammoCategory = getRangedAttackCategory(m.name);
            const ammoMultiplier = ammoCategory === gunnerAmmoBoost
              ? (GUNNER_AMMO_MULTIPLIERS[ammoCategory] || 1)
              : 1;
            motionPhysicalMultiplier *= gunnerDistanceMultiplier * ammoMultiplier;
            if (weaponType === 'lbg') motionPhysicalMultiplier *= rapidShotMultiplier * gunnerPhysicalMultiplier;
            if (weaponType === 'hbg') motionPhysicalMultiplier *= gunnerPhysicalMultiplier;
            if (weaponType === 'bow') {
              motionPhysicalMultiplier *= bowPhysicalMultiplier;
              motionElementMultiplier *= bowElementMultiplier;
            }
          }
          const physN = totalRaw * (mv / 100) * sharpMod * wepMod * (hitZone / 100)
            * motionPhysicalMultiplier;
          const physNWithPursuit = physN * (1 + swordArtMultiplier);
          const physC = physNWithPursuit * (m.critEligible === false || h.critEligible === false ? 1 : critMult);
          const eleD = (attackType === 'impact' || attackType === 'ignore')
            ? 0
            : (totalEleDisplay / 10) * (h.eleMod ?? m.eleMod ?? 1.0)
              * (hitEle / 100) * motionElementMultiplier * elementSkillMultiplier;

          const physicalNorm = physNWithPursuit;
          const physicalCrit = physC;
          sumNorm += physicalNorm;
          sumCrit += physicalCrit;
          sumEle += eleD;
          supportedHitCount++;
        });

        if (henkaDamage > 0 && supportedHitCount > 0) {
          const statusDamage = henkaDamage;
          sumNorm += statusDamage;
          sumCrit += statusDamage;
        }

        const calcFinal = (p, e) => {
          if (eleMode === 'phys') return Math.max(1, floorWithPrecision(p * defRate));
          if (eleMode === 'ele') return floorWithPrecision(e * defRate);
          return Math.max(1, floorWithPrecision((p + e) * defRate));
        };

        const valNorm = calcFinal(sumNorm, sumEle);
        const valCrit = calcFinal(sumCrit, sumEle);
        const valExp = Math.round((valNorm * (100 - effectiveAff) + valCrit * effectiveAff) / 100);
        const displayVal = critMode === 'normal' ? valNorm : (critMode === 'crit' ? valCrit : valExp);
        if (supportedHitCount > 0 && displayVal > maxD) {
          maxD = displayVal;
        }
      });
      maxDamageByMotion[mIndex] = maxD;
    });

    group.rows.forEach(row => {
    const { hitEle, elementSkillMultiplier } = getEffectiveElementParams(
      row, elementType, hasFutai, elementWeakpointActive
    );
    const defenseInput = document.getElementById('defense-rate')?.value;
    const enteredDefense = defenseInput === undefined || defenseInput.trim() === ''
      ? Number(row.def)
      : Number(defenseInput);
    const defRate = Number.isFinite(enteredDefense) ? enteredDefense : 1.0;

    bodyHtml += `<tr><td class="part-cell">${escapeHtml(window.tPart ? window.tPart(row.part || '-') : (row.part || '-'))}</td>`;
    let representativeDamage = null;
    const currentRowMotionDamages = {};
    hitzoneColumns.forEach(column => {
      const rawValue = Number(row[column.field]);
      if (!Number.isFinite(rawValue)) {
        bodyHtml += '<td class="hitzone-cell">—</td>';
        return;
      }
      const { effectiveValue, adjustment } = getDisplayedHitzoneValue(rawValue, column, {
        type: weaponType,
        hasFutai,
        weakpointBonus,
        weakpointSkillActive,
        elementWeakpointActive,
        magneticSoftening
      });
      const isWeakpoint = column.kind === 'physical'
        ? effectiveValue >= 35
        : effectiveValue >= 20;
      const highlightStyle = isWeakpoint ? ' style="color: #ff5c5c; font-weight: 700;"' : '';
      const title = adjustment > 0
        ? ` title="元肉質: ${rawValue} / 補正後: ${effectiveValue} (+${adjustment})"`
        : '';
      const adjustmentAttributes = adjustment > 0
        ? ` data-base-hitzone="${rawValue}" aria-label="肉質 ${rawValue} から ${effectiveValue} に補正"`
        : '';
      bodyHtml += `<td class="hitzone-cell${adjustment > 0 ? ' is-adjusted' : ''}"${highlightStyle}${title}${adjustmentAttributes}>${effectiveValue}</td>`;
    });

    dynamicMotions.forEach((m, mIndex) => {
      const hits = m.hits || [{ type: m.type || 'cut', mv: m.mv || 15, sigilMv: m.sigilMv, eleMod: m.eleMod ?? 1.0 }];
      let sumNorm = 0;
      let sumCrit = 0;
      let sumPhysicalNorm = 0;
      let sumPhysicalCrit = 0;
      let sumEle = 0;
      let sumFixed = 0;
      let supportedHitCount = 0;
      let hasUnsupportedHit = false;

      hits.forEach(h => {
        if (h.mv === null || h.unsupported) {
          const fixedDamage = getFixedDamageForHit(
            weaponType, m, h, fixedHitDamage, fixedHitMultiplier,
            gunnerPhysicalMultiplier, rapidShotMultiplier
          );
          if (fixedDamage > 0) {
            const fixed = fixedDamage;
            sumNorm += fixed;
            sumCrit += fixed;
            sumFixed += fixed;
            supportedHitCount++;
            return;
          }
          hasUnsupportedHit = true;
          return;
        }
        const sigilMv = h.sigilMv ?? h.sigilBonus;
        const mv = (useMotionSigil && sigilMv) ? sigilMv : h.mv;
        const attackType = getEffectiveAttackType(weaponType, modeId, h, lanceHitZoneMode);
        const physicalHitzoneType = attackType !== 'ignore' && adaptabilityActive
          ? 'best'
          : (weaponType === 'tonfa' && attackType !== 'ignore' ? 'impact' : attackType);
        let targetZone = physicalHitzoneType === 'best'
          ? Math.max(
            getAttackHitzone(row, 'cut'),
            getAttackHitzone(row, 'impact'),
            getAttackHitzone(row, 'shot')
          )
          : getAttackHitzone(row, physicalHitzoneType);
        const painBonus = weakpointSkillActive && targetZone >= 35 ? 5 : 0;
        const hitZone = Math.min(100, targetZone
          + (attackType === 'ignore' ? 0 : weakpointBonus + painBonus + magneticSoftening));
        const sharpMod = attackType === 'shot'
          ? 1
          : (['白', 'white'].includes(h.sharpness) ? 1.50 : sharpness);
        const wepMod = (attackType === 'cut' && weaponType === 'sns') ? 1.25 : 1.0;
        let motionPhysicalMultiplier = physicalMultiplier;
        let motionElementMultiplier = weaponElementMultiplier;

        if (weaponType === 'gs') motionPhysicalMultiplier *= gsCenterMultiplier;
        if (weaponType === 'ms') motionPhysicalMultiplier *= magneticMultiplier;
        if (weaponType === 'lance') {
          if (m.name.includes('フィニッシュ')) motionPhysicalMultiplier *= lanceFinisherMultiplier;
          if (['heaven', 'extreme'].includes(styleKey)) {
            motionPhysicalMultiplier *= lanceStyleMultiplier;
          }
        }
        if (attackType === 'shot') {
          const ammoCategory = getRangedAttackCategory(m.name);
          const ammoMultiplier = ammoCategory === gunnerAmmoBoost
            ? (GUNNER_AMMO_MULTIPLIERS[ammoCategory] || 1)
            : 1;
          motionPhysicalMultiplier *= gunnerDistanceMultiplier * ammoMultiplier;
          if (weaponType === 'lbg') motionPhysicalMultiplier *= rapidShotMultiplier * gunnerPhysicalMultiplier;
          if (weaponType === 'hbg') motionPhysicalMultiplier *= gunnerPhysicalMultiplier;
          if (weaponType === 'bow') {
            motionPhysicalMultiplier *= bowPhysicalMultiplier;
            motionElementMultiplier *= bowElementMultiplier;
          }
        }
        const physN = totalRaw * (mv / 100) * sharpMod * wepMod * (hitZone / 100)
          * motionPhysicalMultiplier;
        const physNWithPursuit = physN * (1 + swordArtMultiplier);
        const physC = physNWithPursuit * (m.critEligible === false || h.critEligible === false ? 1 : critMult);
        const eleD = (attackType === 'impact' || attackType === 'ignore')
          ? 0
          : (totalEleDisplay / 10) * (h.eleMod ?? m.eleMod ?? 1.0)
            * (hitEle / 100) * motionElementMultiplier * elementSkillMultiplier;

        const physicalNorm = physNWithPursuit;
        const physicalCrit = physC;
        sumNorm += physicalNorm;
        sumCrit += physicalCrit;
        sumPhysicalNorm += physicalNorm;
        sumPhysicalCrit += physicalCrit;
        sumEle += eleD;
        supportedHitCount++;
      });

      if (henkaDamage > 0 && supportedHitCount > 0) {
        const statusDamage = henkaDamage;
        sumNorm += statusDamage;
        sumCrit += statusDamage;
        sumFixed += statusDamage;
      }

      const calcFinal = (p, e) => {
        if (eleMode === 'phys') return Math.max(1, floorWithPrecision(p * defRate));
        if (eleMode === 'ele') return floorWithPrecision(e * defRate);
        return Math.max(1, floorWithPrecision((p + e) * defRate));
      };

      const valNorm = calcFinal(sumNorm, sumEle);
      const valCrit = calcFinal(sumCrit, sumEle);
      const valExp = Math.round((valNorm * (100 - effectiveAff) + valCrit * effectiveAff) / 100);
      if (representativeDamage === null && supportedHitCount > 0) {
        representativeDamage = valExp;
      }

      const displayVal = critMode === 'normal' ? valNorm : (critMode === 'crit' ? valCrit : valExp);
      if (supportedHitCount > 0) currentRowMotionDamages[m.name] = displayVal;
      const dmgRatio = (supportedHitCount > 0 && stateMaxDamage > 0) ? (displayVal / stateMaxDamage) : 0;
      const isTopTier = dmgRatio >= 0.90;
      const isSubTier = !isTopTier && dmgRatio >= 0.75;
      const damageHighlightStyle = isTopTier ? ' style="color: #ff5c5c; font-weight: 700;"' : (isSubTier ? ' style="color: #fbbf24; font-weight: 700;"' : '');
      const tdBgStyle = isTopTier ? ' style="background: rgba(239, 68, 68, 0.14);"' : (isSubTier ? ' style="background: rgba(245, 158, 11, 0.12);"' : '');

      let cellValue = supportedHitCount === 0 && hasUnsupportedHit
        ? '—'
        : `<span${damageHighlightStyle}>${displayVal}${hasUnsupportedHit ? '†' : ''}</span>`;
      if (eleMode === 'total-detail' && supportedHitCount > 0) {
        const physicalForDisplay = critMode === 'normal'
          ? sumPhysicalNorm
          : (critMode === 'crit'
            ? sumPhysicalCrit
            : (sumPhysicalNorm * (100 - effectiveAff) + sumPhysicalCrit * effectiveAff) / 100);
        const elementPart = floorWithPrecision(sumEle * defRate);
        const fixedPart = sumFixed > 0 ? floorWithPrecision(sumFixed * defRate) : 0;
        const physicalPart = (sumPhysicalNorm > 0 || sumPhysicalCrit > 0) ? Math.max(1, floorWithPrecision(physicalForDisplay * defRate)) : 0;
        const breakdown = [physicalPart, elementPart];
        if (sumFixed > 0) breakdown.push(fixedPart);
        const breakdownTitle = sumFixed > 0
          ? '物理 + 属性 + 固定ダメージ（砲撃・変撃など）'
          : '物理 + 属性';
        cellValue = `<span${damageHighlightStyle}>${displayVal}${hasUnsupportedHit ? '†' : ''}</span> <span class="damage-breakdown"${damageHighlightStyle} title="${breakdownTitle}">(${breakdown.join('+')})</span>`;
      }
      const titleText = [
        m.note,
        hasUnsupportedHit ? '元資料に数値モーション値がなく、該当Hitは別計算です' : ''
      ].filter(Boolean).join(' / ');
      const title = titleText ? escapeHtml(titleText) : '';
      bodyHtml += `<td${tdBgStyle}${title ? ` title="${title}"` : ''}>${cellValue}</td>`;
    });

    staggerDamageByPart[row.part || ''] = representativeDamage ?? 0;
    const currentRowMotionHits = {};
    dynamicMotions.forEach((m) => {
      const hList = Array.isArray(m.hits) ? m.hits : [{ mv: m.mv || 15 }];
      currentRowMotionHits[m.name] = Math.max(1, hList.length);
    });
    dpsMatrixRows.push({ phase: group.phase, row, motionDamages: currentRowMotionDamages, motionHits: currentRowMotionHits });
    bodyHtml += '</tr>';
    });
  });

  tbody.innerHTML = bodyHtml;
  if (typeof updateDpsRestoreButton === 'function') updateDpsRestoreButton();
  renderStatusAndStagger(targetList, staggerDamageByPart);
  renderDpsTable(weaponState, targetList, dpsMatrixRows);
}

function getDisplayedHitzoneValue(rawValue, column, weaponState) {
  let bonus = 0;
  if (column.kind === 'physical') {
    bonus += weaponState.weakpointBonus;
    if (weaponState.weakpointSkillActive && rawValue >= 35) bonus += 5;
    if (weaponState.type === 'ms') bonus += weaponState.magneticSoftening;
  } else if (weaponState.hasFutai || (weaponState.elementWeakpointActive && rawValue >= 20)) {
    bonus += 5;
  }
  const effectiveValue = Math.min(100, rawValue + bonus);
  return { effectiveValue, adjustment: effectiveValue - rawValue };
}

function renderStatusAndStagger(targetList, staggerDamageByPart) {
  const statusBody = document.getElementById('status-res-body');
  const staggerBody = document.getElementById('stagger-body');
  if (!statusBody || !staggerBody) return;

  const weaponType = document.getElementById('weapon-type')?.value || 'sns';
  const metadata = targetList.find(row =>
    Array.isArray(row.statusRes) || Array.isArray(row.stagger) || Array.isArray(row.quests)
  ) || targetList[0];
  const statusRows = Array.isArray(metadata?.statusRes) ? metadata.statusRes : [];
  const customStatusType = document.getElementById('weapon-status-type')?.value;
  const customStatusVal = Number(document.getElementById('weapon-status')?.value) || 0;
  const weapon = currentSelectedWeapon || {};
  const weaponStatuses = [];
  if (customStatusType && customStatusVal > 0) {
    weaponStatuses.push({ type: customStatusType, value: customStatusVal });
  } else {
    weaponStatuses.push(...(Array.isArray(weapon.statuses) ? weapon.statuses : []));
    weaponStatuses.push(...(Array.isArray(weapon.additionalStatuses) ? weapon.additionalStatuses : []));
    if (!weaponStatuses.length && (weapon.statusType || weapon.status > 0)) {
      weaponStatuses.push({ type: weapon.statusType || '', value: weapon.status || 0 });
    }
  }
  const canonicalStatus = value => {
    const key = String(value || '').trim().toLocaleLowerCase();
    return ({
      '毒': '毒', poison: '毒',
      '麻痺': '麻痺', paralysis: '麻痺',
      '睡眠': '睡眠', sleep: '睡眠',
      '気絶': '気絶', stun: '気絶',
      '爆破': '爆破', blast: '爆破'
    })[key] || String(value || '').trim();
  };
  const statusValues = new Map();
  weaponStatuses.forEach(status => {
    const type = canonicalStatus(status.type || status.statusType || status.status);
    if (!type) return;
    statusValues.set(type, (statusValues.get(type) || 0) + Math.max(0, Number(status.value) || 0));
  });
  const selectedCrystal = SWORD_CRYSTAL_CONFIG[
    document.getElementById('skill-sword-crystal')?.value || 'none'
  ];
  if (selectedCrystal?.statusType && Number(selectedCrystal.statusValue) > 0) {
    const type = canonicalStatus(selectedCrystal.statusType);
    statusValues.set(type, (statusValues.get(type) || 0) + Number(selectedCrystal.statusValue));
  }
  const sigilStatus = Math.max(0, Number(document.getElementById('sigil-status')?.value) || 0);
  const shishifunjinLv = Number(document.getElementById('skill-shishifunjin')?.value || 0);
  const shishifunjinEleMap = { 0: 1.0, 1: 1.05, 2: 1.10, 3: 1.20 };
  const shishifunjinStatusMult = shishifunjinEleMap[shishifunjinLv] || 1.0;
  const statusMultiplier = document.getElementById('skill-status-up')?.checked ? 1.125 : 1;
  const isFeatureWeaponActive = Boolean(document.getElementById('skill-feature-weapon')?.checked);
  const selectedCrystalKey = document.getElementById('skill-sword-crystal')?.value || 'none';
  const hasCrystal = selectedCrystalKey !== 'none';
  const featureStatusMultiplier = (isFeatureWeaponActive && weaponType === 'sns' && !hasCrystal) ? 1.2 : 1;
  const isTheatricalPoison = Boolean(document.getElementById('skill-theatrical-poison')?.checked);
  const statusAnalysis = statusRows
    .filter(status => statusValues.has(status.status) && statusValues.get(status.status) > 0)
    .map(status => {
      const displayedValue = statusValues.get(status.status);
      const totalDisplay = Math.round(displayedValue * featureStatusMultiplier);
      const effectiveValue = Math.floor(totalDisplay / 10);
      const buildupPerEffect = isTheatricalPoison
        ? Math.max(1, Math.floor(effectiveValue * 0.375))
        : Math.floor(effectiveValue * 0.3);
      const progression = isTheatricalPoison
        ? calculateStatusEffectHits(status, buildupPerEffect, 4, true)
        : calculateStatusEffectHits(status, buildupPerEffect, 4, false);
      const hitText = isTheatricalPoison
        ? (progression.length ? progression.map(item => `${item.application}回目 ${item.effects}回`).join(' / ') : '—')
        : (progression.length ? progression.map(item => `${item.application}回目 ${item.effects}回 (攻撃目安${item.effects * 3}発)`).join(' / ') : (status.immune ? '無効' : '蓄積値不足'));
      const effectText = [
        status.durationSeconds ? `${status.durationSeconds}秒` : '',
        status.effect || ''
      ].filter(Boolean).join(' / ') || '—';
      return `<tr>
        <td>${escapeHtml(status.status)}</td>
        <td title="状態異常攻撃強化・劇物・獅子奮迅・シジル・剣晶補正後">${effectiveValue}（1回 ${buildupPerEffect}）</td>
        <td>${hitText}</td>
        <td>${escapeHtml(status.naturalDecrease || '—')}</td>
        <td>${escapeHtml(effectText)}</td>
      </tr>`;
    });
  statusBody.innerHTML = statusAnalysis.length
    ? statusAnalysis.join('')
    : '<tr><td colspan="5">選択中の武器に対象モンスターへ有効な状態異常属性がありません</td></tr>';

  const staggerRows = Array.isArray(metadata?.stagger) ? metadata.stagger : [];
  const staggerMultiplier = Number(selectedMonsterQuest?.staggerMultiplier);
  const effectiveStaggerMultiplier = Number.isFinite(staggerMultiplier) && staggerMultiplier > 0
    ? staggerMultiplier
    : 1;
  const damageForPart = part => {
    const exact = staggerDamageByPart[part];
    if (Number.isFinite(exact) && exact > 0) return exact;
    const matchingPart = Object.keys(staggerDamageByPart).find(candidate =>
      candidate && (candidate.includes(part) || part.includes(candidate))
    );
    if (matchingPart && staggerDamageByPart[matchingPart] > 0) {
      return staggerDamageByPart[matchingPart];
    }
    return Math.max(0, ...Object.values(staggerDamageByPart));
  };
  staggerBody.innerHTML = staggerRows.length
    ? staggerRows.map(row => {
      const tolerance = Number(row.tolerance);
      const effectiveTolerance = Number.isFinite(tolerance)
        ? Math.ceil(tolerance * effectiveStaggerMultiplier)
        : null;
      const damage = damageForPart(String(row.part || ''));
      const hitCount = effectiveTolerance && damage > 0
        ? (isEnLang() ? `~${Math.ceil(effectiveTolerance / damage)} hits` : `約${Math.ceil(effectiveTolerance / damage)}発`)
        : '—';
      return `<tr>
      <td>${escapeHtml(window.tPart ? window.tPart(row.part || '-') : (row.part || '-'))}</td>
        <td>${effectiveTolerance ?? '—'}</td>
      <td>${escapeHtml(window.tBreakCond ? window.tBreakCond(row.condition || '-') : (row.condition || '-'))}</td>
        <td title="代表モーションの期待値ダメージ: ${Math.round(damage)}">${hitCount}</td>
      </tr>`;
    }).join('')
    : '<tr><td colspan="4">部位怯みデータがありません</td></tr>';
}

function getEffectiveAttackType(weaponType, modeId, hit, lanceHitZoneMode) {
  const attackType = normalizeAttackType(hit);
  if (attackType === 'ignore') return attackType;
  if (weaponType === 'ms') return modeId === 'blow' ? 'impact' : 'cut';
  if (weaponType === 'lance' && lanceHitZoneMode === 'cut') return 'cut';
  if (weaponType === 'lance' && lanceHitZoneMode === 'impact') return 'impact';
  if (weaponType === 'lance' && lanceHitZoneMode === 'best') return 'best';
  return attackType;
}

function getRangedAttackCategory(motionName) {
  if (/通常弾|連射矢|連射/.test(motionName)) return 'normal';
  if (/貫通弾|貫通矢|貫通/.test(motionName)) return 'pierce';
  if (/散弾|拡散矢|拡散/.test(motionName)) return 'spread';
  return null;
}

function getFixedDamageForHit(
  weaponType, motion, hit, fixedHitDamage, fixedHitMultiplier,
  gunnerPhysicalMultiplier, rapidShotMultiplier
) {
  if (normalizeAttackType(hit) !== 'ignore' || fixedHitDamage <= 0) return 0;
  if (weaponType === 'gl') return fixedHitDamage;
  if (weaponType === 'lbg') return fixedHitDamage * gunnerPhysicalMultiplier * rapidShotMultiplier;
  if (weaponType === 'hbg') {
    const heatMultiplier = /排熱/.test(motion.name) ? fixedHitMultiplier : 1;
    return fixedHitDamage * heatMultiplier * gunnerPhysicalMultiplier;
  }
  return 0;
}

function getElementHitzone(row, elementType) {
  const elementMap = {
    '火': 'fire',
    '水': 'water',
    '雷': 'thunder',
    '龍': 'dragon',
    '氷': 'ice'
  };
  const compoundElements = COMPOUND_ELEMENT_MAP[elementType];
  if (compoundElements) {
    return Object.entries(compoundElements).reduce((total, [element, ratio]) => {
      return total + (Number(row[elementMap[element]]) || 0) * ratio;
    }, 0);
  }
  const field = elementMap[elementType];
  if (!field) return Number(row.fire ?? row.ele ?? 0) || 0;
  const value = Number(row[field]);
  return Number.isFinite(value) ? value : 0;
}

function getEffectiveElementParams(row, elementType, hasFutai, elementWeakpointActive) {
  const hasElementUp = Boolean(document.getElementById('skill-element-up')?.checked);
  const largeSkillControls = {
    '火': 'skill-element-fire-large',
    '水': 'skill-element-water-large',
    '雷': 'skill-element-thunder-large',
    '氷': 'skill-element-ice-large',
    '龍': 'skill-element-dragon-large'
  };
  const multiplierFor = element => {
    const hasLargeSkill = Boolean(document.getElementById(largeSkillControls[element])?.checked);
    return hasElementUp && hasLargeSkill ? 1.3 : (hasElementUp ? 1.1 : (hasLargeSkill ? 1.2 : 1));
  };
  const elementFields = { '火': 'fire', '水': 'water', '雷': 'thunder', '氷': 'ice', '龍': 'dragon' };
  const compoundElements = COMPOUND_ELEMENT_MAP[elementType];
  if (!compoundElements) {
    const rawZone = Number(row[elementFields[elementType]]) || 0;
    const hitEle = Math.min(100, rawZone + (hasFutai || (elementWeakpointActive && rawZone >= 20) ? 5 : 0));
    return { hitEle, elementSkillMultiplier: multiplierFor(elementType) };
  }
  let effectiveSum = 0;
  Object.entries(compoundElements).forEach(([element, ratio]) => {
    const rawZone = Number(row[elementFields[element]]) || 0;
    const adjZone = Math.min(100, rawZone + (hasFutai || (elementWeakpointActive && rawZone >= 20) ? 5 : 0));
    effectiveSum += ratio * adjZone * multiplierFor(element);
  });
  return { hitEle: effectiveSum, elementSkillMultiplier: 1 };
}

function getMotionsForStyle(source, styleKey, modeId) {
  if (Array.isArray(source?.modes)) {
    const mode = source.modes.find(item => item.id === modeId) || source.modes[0];
    if (Array.isArray(mode?.styles?.[styleKey])) return mode.styles[styleKey];
    if (Array.isArray(mode?.motions)) {
      return mode.motions.filter(motion => motion.styles?.includes(styleKey));
    }
    return [];
  }

  const styleAliases = STYLE_ALIASES[styleKey] || STYLE_ALIASES.extreme;
  const matchesStyle = style => {
    if (!style || style === 'common' || style === '共通') return true;
    const styles = Array.isArray(style) ? style : [style];
    return styles.some(value => {
      const normalized = String(value).toLowerCase();
      if (normalized === 'common' || normalized === '共通') return true;
      return styleAliases.some(alias => normalized.includes(alias.toLowerCase()));
    });
  };
  const asMotionArray = value => {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray(value.motions)) return value.motions;
    return [];
  };

  let candidates = [];
  if (Array.isArray(source)) {
    candidates = source;
  } else if (source && typeof source === 'object') {
    if (Array.isArray(source.motions)) {
      candidates = source.motions;
    } else {
      Object.entries(source).forEach(([key, value]) => {
        const keyLower = key.toLowerCase();
        const isCommon = keyLower === 'common' || key === '共通';
        const isSelectedStyle = styleAliases.some(alias => keyLower.includes(alias.toLowerCase()));
        if (isCommon || isSelectedStyle) candidates.push(...asMotionArray(value));
      });
    }
  }

  const uniqueMotions = new Map();
  candidates
    .filter(motion => motion && typeof motion === 'object' && typeof motion.name === 'string' && matchesStyle(motion.style))
    .forEach(motion => uniqueMotions.set(motion.name, motion));
  return [...uniqueMotions.values()];
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

init();

const DPS_CUSTOM_STORAGE_KEY = 'mhf_dps_custom_presets_v1';
const DPS_HIDDEN_BUILTIN_KEY = 'mhf_dps_hidden_builtins_v1';
let dpsDraftSteps = [];

function getDpsScopeKey() {
  const wType = document.getElementById('weapon-type')?.value || 'sns';
  const style = document.getElementById('weapon-style')?.value || 'extreme';
  const mode = document.getElementById('weapon-motion-mode')?.value || 'default';
  return `${wType}::${style}::${mode}`;
}

function loadAllCustomDpsPresets() {
  try {
    const raw = localStorage.getItem(DPS_CUSTOM_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveAllCustomDpsPresets(mapObj) {
  try {
    localStorage.setItem(DPS_CUSTOM_STORAGE_KEY, JSON.stringify(mapObj));
  } catch (e) {}
}

function getCustomPresetsForCurrentScope() {
  const all = loadAllCustomDpsPresets();
  const list = all[getDpsScopeKey()];
  return Array.isArray(list) ? list : [];
}

function loadAllHiddenBuiltins() {
  try {
    const raw = localStorage.getItem(DPS_HIDDEN_BUILTIN_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveAllHiddenBuiltins(mapObj) {
  try {
    localStorage.setItem(DPS_HIDDEN_BUILTIN_KEY, JSON.stringify(mapObj));
  } catch (e) {}
}

function getHiddenBuiltinsForCurrentScope() {
  const all = loadAllHiddenBuiltins();
  const list = all[getDpsScopeKey()];
  return Array.isArray(list) ? list : [];
}

function showDpsCustomFeedback(msg, isErr = false) {
  const el = document.getElementById('dps-custom-feedback');
  if (!el) return;
  el.textContent = msg;
  el.style.color = isErr ? '#f87171' : '#38bdf8';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.textContent = ''; }, 3500);
}

function updateDpsRestoreButton(explicitCount) {
  let hiddenCount = typeof explicitCount === 'number' ? explicitCount : -1;
  if (hiddenCount < 0) {
    const wType = document.getElementById('weapon-type')?.value || 'sns';
    const currentMode = document.getElementById('weapon-motion-mode')?.value || 'default';
    const builtinPresets = (typeof DPS_COMBO_PRESETS !== 'undefined' && Array.isArray(DPS_COMBO_PRESETS[wType]))
      ? DPS_COMBO_PRESETS[wType]
      : [];
    const scopeBuiltins = builtinPresets.filter((p) => {
      if (Array.isArray(p.modes) && p.modes.length > 0 && !p.modes.includes(currentMode)) return false;
      return true;
    });
    const hiddenIds = getHiddenBuiltinsForCurrentScope();
    hiddenCount = scopeBuiltins.filter((p) => hiddenIds.includes(p.id || p.name)).length;
  }

  let btn = document.getElementById('dps-restore-builtins-btn');
  const anchorBtn = document.getElementById('dps-custom-import-btn') || document.getElementById('dps-custom-add-btn');
  if (!btn && anchorBtn && anchorBtn.parentElement) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'dps-restore-builtins-btn';
    btn.style.cssText = 'padding: 3px 8px; font-size: 11px; background: rgba(245, 158, 11, 0.16); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 4px; cursor: pointer; margin-left: 4px;';
    anchorBtn.insertAdjacentElement('afterend', btn);
  }
  if (!btn) return;
  if (hiddenCount > 0) {
    btn.textContent = `初期コンボ復元(${hiddenCount})`;
    btn.style.display = 'inline-block';
  } else {
    btn.style.display = 'none';
  }
}

function copyTextToClipboardSafe(text, successMsg) {
  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        if (successMsg) showDpsCustomFeedback(successMsg);
        return;
      }
    } catch (err) {}
    window.prompt('以下の共有コードをコピーしてください (Ctrl+C):', text);
  };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      if (successMsg) showDpsCustomFeedback(successMsg);
    }).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

function renderDpsDraftSteps() {
  const box = document.getElementById('dps-draft-steps');
  if (!box) return;
  if (!dpsDraftSteps.length) {
    box.innerHTML = '<span style="color:#94a3b8;">技を追加してください</span>';
    return;
  }
  box.innerHTML = dpsDraftSteps.map((st, idx) =>
    `<span style="display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:4px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#e0f2fe;font-size:11px;">` +
    `${idx + 1}. ${escapeHtml(st.motion)}(${st.frames}F)` +
    `<button type="button" data-draft-del="${idx}" style="background:none;border:none;color:#f87171;cursor:pointer;font-weight:700;padding:0 2px;">×</button>` +
    `</span>`
  ).join('<span style="color:#64748b;font-size:10px;">→</span>');
}

function syncDpsMotionPicker(availableKeys) {
  const picker = document.getElementById('dps-motion-picker');
  if (!picker) return;
  const prev = picker.value;
  let html = '<option value="">モーション選択...</option>';
  (availableKeys || []).forEach((k) => {
    const dispK = window.tMotion ? window.tMotion(k) : k;
    html += `<option value="${escapeHtml(k)}">${escapeHtml(dispK)}</option>`;
  });
  picker.innerHTML = html;
  if (prev && (availableKeys || []).includes(prev)) picker.value = prev;
}

function encodeDpsSharePayload(payload) {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeDpsSharePayload(str) {
  try {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    return null;
  }
}

function importDpsComboFromInput(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return false;
  let token = trimmed;
  if (token.startsWith('MHF_DPS:')) {
    token = token.slice('MHF_DPS:'.length).trim();
  } else if (token.includes('dps=')) {
    try {
      const u = new URL(token);
      token = u.searchParams.get('dps') || token;
    } catch (e) {
      const m = token.match(/[?&]dps=([^&]+)/);
      if (m) token = decodeURIComponent(m[1]);
    }
  }
  const data = decodeDpsSharePayload(token);
  if (!data || !Array.isArray(data.presets) || !data.presets.length) {
    showDpsCustomFeedback('有効な共有コードまたは共有URLではありません', true);
    return false;
  }
  const targetW = data.w || document.getElementById('weapon-type')?.value || 'sns';
  const targetS = data.s || document.getElementById('weapon-style')?.value || 'extreme';
  const targetM = data.m || document.getElementById('weapon-motion-mode')?.value || 'default';
  const scope = `${targetW}::${targetS}::${targetM}`;

  const all = loadAllCustomDpsPresets();
  const cur = Array.isArray(all[scope]) ? all[scope] : [];
  let addedCount = 0;
  data.presets.forEach((p) => {
    if (!Array.isArray(p.steps) || !p.steps.length) return;
    if (!cur.some((x) => x.name === p.name && JSON.stringify(x.steps) === JSON.stringify(p.steps))) {
      cur.push({
        id: 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: String(p.name || '共有コンボ'),
        isCustom: true,
        steps: p.steps.map((st) => ({
          motion: String(st.motion || ''),
          frames: Math.max(1, Number(st.frames) || 30),
          count: Math.max(1, Number(st.count) || 1)
        }))
      });
      addedCount++;
    }
  });
  all[scope] = cur;
  saveAllCustomDpsPresets(all);

  const wEl = document.getElementById('weapon-type');
  if (wEl && wEl.value !== targetW) {
    wEl.value = targetW;
    wEl.dispatchEvent(new Event('change'));
  }
  setTimeout(() => {
    const sEl = document.getElementById('weapon-style');
    if (sEl && sEl.value !== targetS) {
      sEl.value = targetS;
      sEl.dispatchEvent(new Event('change'));
    }
    const mEl = document.getElementById('weapon-motion-mode');
    if (mEl && mEl.value !== targetM) {
      mEl.value = targetM;
      mEl.dispatchEvent(new Event('change'));
    }
    showDpsCustomFeedback(addedCount > 0 ? `共有コンボ（${addedCount}件）をインポートしました` : '同じコンボが既に登録済みです');
    if (typeof calculate === 'function') calculate();
  }, 100);
  return true;
}

function applyDpsSharedUrlIfPresent() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('dps');
    if (!raw) return;
    importDpsComboFromInput(raw);
  } catch (e) {}
}

function findMotionValueByName(mapObj, targetName, fallback = 0) {
  if (!mapObj || !targetName) return fallback;
  if (Object.prototype.hasOwnProperty.call(mapObj, targetName)) {
    return mapObj[targetName];
  }
  const keys = Object.keys(mapObj);
  const partial = keys.find((k) => k.startsWith(targetName));
  return partial ? mapObj[partial] : fallback;
}

function formatClearSeconds(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.ceil(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

function getSlipDpsContext(targetList, uptimeRate) {
  const weaponType = document.getElementById('weapon-type')?.value || 'sns';
  const defRateInput = parseFloat(document.getElementById('defense-rate')?.value || '');
  const metaRow = (Array.isArray(targetList) ? targetList.find(r => Array.isArray(r.statusRes) || Number(r.def) > 0) : null) || targetList?.[0] || {};
  const defRate = Number.isFinite(defRateInput) ? defRateInput : (Number(metaRow.def) || 1.0);

  let hyokaiDps = 0;
  const hyokaiStage = Number(document.getElementById('skill-hyokaisosei')?.value || 0);
  if (hyokaiStage > 0) {
    const coefficients = { 1: 0.042, 2: 0.096, 3: 0.150 };
    const coeff = coefficients[hyokaiStage] || 0.042;
    const baseRaw = Number(document.getElementById('weapon-raw')?.value || 500);
    const perSec = Math.floor(baseRaw * coeff * defRate);
    hyokaiDps = Math.round(perSec * uptimeRate * 10) / 10;
  }

  const statusRows = Array.isArray(metaRow?.statusRes) ? metaRow.statusRes : [];
  const customStatusType = document.getElementById('weapon-status-type')?.value;
  const customStatusVal = Number(document.getElementById('weapon-status')?.value) || 0;
  const weapon = currentSelectedWeapon || {};
  const weaponStatuses = [];
  if (customStatusType && customStatusVal > 0) {
    weaponStatuses.push({ type: customStatusType, value: customStatusVal });
  } else {
    weaponStatuses.push(...(Array.isArray(weapon.statuses) ? weapon.statuses : []));
    weaponStatuses.push(...(Array.isArray(weapon.additionalStatuses) ? weapon.additionalStatuses : []));
    if (!weaponStatuses.length && (weapon.statusType || weapon.status > 0)) {
      weaponStatuses.push({ type: weapon.statusType || '', value: weapon.status || 0 });
    }
  }
  const canonicalStatus = v => ({ '毒': '毒', poison: '毒', '爆破': '爆破', blast: '爆破' }[String(v || '').trim().toLowerCase()] || '');
  const statusMap = new Map();
  weaponStatuses.forEach(st => {
    const t = canonicalStatus(st.type || st.statusType || st.status);
    if (t) statusMap.set(t, (statusMap.get(t) || 0) + Math.max(0, Number(st.value) || 0));
  });
  const selectedCrystal = (typeof SWORD_CRYSTAL_CONFIG !== 'undefined')
    ? SWORD_CRYSTAL_CONFIG[document.getElementById('skill-sword-crystal')?.value || 'none']
    : null;
  if (selectedCrystal?.statusType && Number(selectedCrystal.statusValue) > 0) {
    const t = canonicalStatus(selectedCrystal.statusType);
    if (t) statusMap.set(t, (statusMap.get(t) || 0) + Number(selectedCrystal.statusValue));
  }

  const sigilStatus = Math.max(0, Number(document.getElementById('sigil-status')?.value) || 0);
  if (sigilStatus > 0) {
    statusMap.forEach((val, key) => {
      if (val > 0) statusMap.set(key, val + sigilStatus);
    });
  }

  const isFeatureActive = Boolean(document.getElementById('skill-feature-weapon')?.checked);
  const hasCrystal = (document.getElementById('skill-sword-crystal')?.value || 'none') !== 'none';
  const featureMult = (isFeatureActive && weaponType === 'sns' && !hasCrystal) ? 1.2 : 1.0;
  const statusUpMult = Boolean(document.getElementById('skill-status-up')?.checked) ? 1.125 : 1.0;
  const shishiStage = Number(document.getElementById('skill-shishifunjin')?.value || 0);
  const shishiMult = shishiStage === 3 ? 1.20 : (shishiStage === 2 ? 1.10 : (shishiStage === 1 ? 1.05 : 1.0));
  const isTheatrical = Boolean(document.getElementById('skill-theatrical-poison')?.checked);

  let poisonSpec = null;
  let blastSpec = null;

  statusRows.forEach(st => {
    if (st.immune) return;
    const sName = canonicalStatus(st.status);
    const rawVal = statusMap.get(sName) || 0;
    if (rawVal <= 0) return;

    const boosted = Math.round(rawVal * featureMult * statusUpMult * shishiMult);
    const effVal = Math.floor(boosted / 10);
    const avgBuildupPerHit = isTheatrical
      ? Math.max(1, Math.floor(effVal * 0.375))
      : (Math.floor(effVal * 0.3) / 3);
    if (avgBuildupPerHit <= 0) return;

    const initTol = Number(st.initial ?? st.tolerance ?? 150) || 150;
    const incTol = Number(st.increase ?? 50) || 50;
    const maxTol = Number(st.max ?? (initTol + incTol * 4)) || (initTol + incTol * 4);
    const avgTol = (initTol + Math.min(maxTol, initTol + incTol) + Math.min(maxTol, initTol + incTol * 2)) / 3;

    const parsedDmgMatch = String(st.damage ?? st.effect ?? '').match(/(\d+)\s*(?:ダメージ|dmg|ダメ)?/i);
    const totalDmg = Number(st.damage) || (parsedDmgMatch ? Number(parsedDmgMatch[1]) : 0);

    if (sName === '毒' && totalDmg > 0) {
      const dur = Number(st.durationSeconds) || 30;
      poisonSpec = { avgBuildupPerHit, avgTol, totalDmg, dur };
    } else if (sName === '爆破' && totalDmg > 0) {
      blastSpec = { avgBuildupPerHit, avgTol, totalDmg };
    }
  });

  return { hyokaiDps, poisonSpec, blastSpec };
}

function renderDpsTable(weaponState, targetList, dpsMatrixRows) {
  const thead = document.getElementById('dps-matrix-head');
  const tbody = document.getElementById('dps-matrix-body');
  const summaryEl = document.getElementById('dps-presets-summary');
  if (!thead || !tbody) return;

  const sampleDamages = (Array.isArray(dpsMatrixRows) && dpsMatrixRows[0]?.motionDamages) || {};
  const availableKeys = Object.keys(sampleDamages);
  syncDpsMotionPicker(availableKeys);

  if (!Array.isArray(dpsMatrixRows) || dpsMatrixRows.length === 0) {
    thead.innerHTML = '';
    tbody.innerHTML = '<tr><td colspan="100" style="text-align: center; padding: 20px; color: #8b949e;">モンスターを検索して選択してください</td></tr>';
    if (summaryEl) summaryEl.textContent = '選択武器種の代表コンボによる理論DPS・討伐時間予測';
    updateDpsRestoreButton();
    return;
  }

  const wType = (weaponState && weaponState.type) || (document.getElementById('weapon-type')?.value || 'sns');
  const builtinPresets = (typeof DPS_COMBO_PRESETS !== 'undefined' && Array.isArray(DPS_COMBO_PRESETS[wType]))
    ? DPS_COMBO_PRESETS[wType]
    : [];
  const currentMode = document.getElementById('weapon-motion-mode')?.value || 'default';

  const validBuiltins = builtinPresets.filter((p) => {
    if (Array.isArray(p.modes) && p.modes.length > 0 && !p.modes.includes(currentMode)) return false;
    if (availableKeys.length > 0 && Array.isArray(p.steps)) {
      return p.steps.every((st) =>
        Object.prototype.hasOwnProperty.call(sampleDamages, st.motion) ||
        availableKeys.some((k) => k.startsWith(st.motion))
      );
    }
    return true;
  });

  const hiddenIds = getHiddenBuiltinsForCurrentScope();
  const visibleBuiltins = validBuiltins.filter((p) => !hiddenIds.includes(p.id || p.name));
  const hiddenCount = validBuiltins.length - visibleBuiltins.length;
  updateDpsRestoreButton(hiddenCount);

  const customPresets = getCustomPresetsForCurrentScope().filter((p) => {
    if (availableKeys.length > 0 && Array.isArray(p.steps)) {
      return p.steps.every((st) =>
        Object.prototype.hasOwnProperty.call(sampleDamages, st.motion) ||
        availableKeys.some((k) => k.startsWith(st.motion))
      );
    }
    return true;
  });

  const presets = [...visibleBuiltins, ...customPresets];

  if (!presets.length) {
    thead.innerHTML = '';
    tbody.innerHTML = '<tr><td colspan="100" style="text-align: center; padding: 20px; color: #8b949e;">表示中のコンボがありません（「初期コンボ復元」または上のカスタム登録から追加できます）</td></tr>';
    if (summaryEl) summaryEl.textContent = '表示中のコンボプリセットなし';
    return;
  }

  const uptimeRate = parseFloat(document.getElementById('dps-uptime-rate')?.value || '0.35') || 0.35;
  const slipCtx = getSlipDpsContext(targetList, uptimeRate);

  const metaRow = (Array.isArray(targetList) ? targetList.find((r) => Number(r.hp) > 0) : null) || {};
  const monsterSelectVal = document.getElementById('monster-select')?.value || '';
  const matchedRows = (typeof monstersData !== 'undefined' && Array.isArray(monstersData) && monsterSelectVal)
    ? monstersData.filter((r) => getMonsterKey(r) === monsterSelectVal)
    : [];
  const baseRowHp = Number((matchedRows.find((r) => Number(r.hp) > 0) || {}).hp || 0);
  const allQuests = matchedRows.flatMap((r) => Array.isArray(r.quests) ? r.quests : []);
  const defRateNow = parseFloat(document.getElementById('defense-rate')?.value || '');
  const rateMatchedQuest = Number.isFinite(defRateNow)
    ? allQuests.find((q) => Number.isFinite(Number(q.def)) && Math.abs(Number(q.def) - defRateNow) < 0.0001 && Number(q.hp) > 0)
    : null;
  const maxQuestHp = allQuests.reduce((mx, q) => Math.max(mx, Number(q.hp) || 0), 0);
  const rawMonsterHp = Number(selectedMonsterQuest?.hp || rateMatchedQuest?.hp || baseRowHp || metaRow.hp || maxQuestHp || 0);
  const monsterHp = rawMonsterHp > 30000 ? 30000 : rawMonsterHp;

  if (summaryEl) {
    const descList = presets.map((p) => {
      const totalF = (p.steps || []).reduce((acc, st) => acc + (Number(st.frames) || 0) * (Number(st.count) || 1), 0);
      return `${p.name}(${(totalF / 30).toFixed(2)}s)`;
    }).join(' / ');
    const slipNotes = [];
    if (slipCtx.poisonSpec) slipNotes.push(`毒(${slipCtx.poisonSpec.totalDmg}dmg/${slipCtx.poisonSpec.dur}s)`);
    if (slipCtx.blastSpec) slipNotes.push(`爆破(${slipCtx.blastSpec.totalDmg}dmg)`);
    if (slipCtx.hyokaiDps > 0) slipNotes.push(`氷界創生(+${slipCtx.hyokaiDps}/s)`);
    const slipHeader = slipNotes.length ? ` ｜ スリップ反映: ${slipNotes.join('・')}` : '';
    summaryEl.textContent = (monsterHp > 0 ? `基準体力: ${monsterHp.toLocaleString()} ｜ ` : '') + descList + slipHeader;
  }

  let headHtml = '<tr><th>部位</th><th>肉質(斬/打/弾)</th>';
  presets.forEach((p) => {
    const totalF = (p.steps || []).reduce((acc, st) => acc + (Number(st.frames) || 0) * (Number(st.count) || 1), 0);
    const secStr = (totalF / 30).toFixed(2);
    const stepText = (p.steps || []).map((st) => `${st.motion}${(st.count || 1) > 1 ? '×' + st.count : ''}`).join(' → ');
    const builtinKey = p.id || p.name;
    const customBadge = p.isCustom
      ? ` <span style="font-size:10px;padding:0 4px;border-radius:3px;background:rgba(56,189,248,0.2);color:#38bdf8;border:1px solid rgba(56,189,248,0.4);">カスタム</span> <button type="button" data-custom-copy-id="${escapeHtml(p.id)}" title="共有コードをコピー" style="background:none;border:none;color:#38bdf8;cursor:pointer;font-size:12px;padding:0 2px;">🔗</button><button type="button" data-custom-del-id="${escapeHtml(p.id)}" title="削除" style="background:none;border:none;color:#f87171;cursor:pointer;font-weight:700;padding:0 2px;">×</button>`
      : ` <button type="button" data-builtin-hide-id="${escapeHtml(builtinKey)}" title="非表示（初期コンボ復元で戻せます）" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-weight:700;padding:0 2px;">×</button>`;
    headHtml += `<th title="${escapeHtml(stepText)} (${totalF}F)">${escapeHtml(p.name)}${customBadge}<br><span style="font-size:10px;color:#94a3b8;font-weight:400;">1ループ ${secStr}秒 (${totalF}F)</span></th>`;
  });
  headHtml += '</tr>';
  thead.innerHTML = headHtml;
  if (typeof syncHuntComboSelectorOptions === 'function') syncHuntComboSelectorOptions(presets);

  const phaseGroups = [];
  dpsMatrixRows.forEach((item) => {
    const cur = phaseGroups[phaseGroups.length - 1];
    if (cur?.phase === item.phase) cur.items.push(item);
    else phaseGroups.push({ phase: item.phase, items: [item] });
  });

  const colCount = presets.length + 2;
  let bodyHtml = '';

  phaseGroups.forEach((group) => {
    bodyHtml += `<tr class="phase-group-row"><th class="phase-cell" colspan="${colCount}">▼ ${escapeHtml(window.tState ? window.tState(group.phase) : group.phase)}</th></tr>`;

    let stateMaxDps = 0;
    const computedRows = group.items.map(({ row, motionDamages, motionHits }) => {
      const comboVals = presets.map((p) => {
        const steps = p.steps || [];
        const totalF = steps.reduce((acc, st) => acc + (Number(st.frames) || 0) * (Number(st.count) || 1), 0);
        const loopSec = totalF > 0 ? totalF / 30 : 1;
        const loopDmg = steps.reduce((acc, st) => {
          const dmg = findMotionValueByName(motionDamages, st.motion, 0);
          return acc + dmg * (Number(st.count) || 1);
        }, 0);
        const loopHits = steps.reduce((acc, st) => {
          const hits = findMotionValueByName(motionHits, st.motion, 1);
          return acc + hits * (Number(st.count) || 1);
        }, 0);

        const hitDps = Math.round((loopDmg / loopSec) * uptimeRate);
        const hitsPerSec = (loopHits / loopSec) * uptimeRate;

        let poisonDps = 0;
        if (slipCtx.poisonSpec && hitsPerSec > 0) {
          const buildupPerSec = hitsPerSec * slipCtx.poisonSpec.avgBuildupPerHit;
          const procSec = slipCtx.poisonSpec.avgTol / buildupPerSec;
          const cycleSec = Math.max(slipCtx.poisonSpec.dur, procSec);
          poisonDps = Math.round((slipCtx.poisonSpec.totalDmg / cycleSec) * 10) / 10;
        }

        let blastDps = 0;
        if (slipCtx.blastSpec && hitsPerSec > 0) {
          const buildupPerSec = hitsPerSec * slipCtx.blastSpec.avgBuildupPerHit;
          const procSec = slipCtx.blastSpec.avgTol / buildupPerSec;
          if (procSec > 0) blastDps = Math.round((slipCtx.blastSpec.totalDmg / procSec) * 10) / 10;
        }

        const hyokaiDps = slipCtx.hyokaiDps;
        const totalSlipDps = Math.round((poisonDps + blastDps + hyokaiDps) * 10) / 10;
        const totalDps = Math.round((hitDps + totalSlipDps) * 10) / 10;
        const estSec = (monsterHp > 0 && totalDps > 0) ? (monsterHp / totalDps) : 0;
        if (totalDps > stateMaxDps) stateMaxDps = totalDps;
        return { totalDps, hitDps, poisonDps, blastDps, hyokaiDps, totalSlipDps, loopDmg: Math.round(loopDmg), estSec };
      });
      return { row, comboVals };
    });

    computedRows.forEach(({ row, comboVals }) => {
      const cut = row.cut ?? '-';
      const impact = row.impact ?? '-';
      const shot = row.shot ?? '-';
    bodyHtml += `<tr><td class="part-cell">${escapeHtml(window.tPart ? window.tPart(row.part || '-') : (row.part || '-'))}</td>`;
      bodyHtml += `<td class="hitzone-cell" style="font-size:11px;">${cut} / ${impact} / ${shot}</td>`;
      comboVals.forEach((c) => {
        const ratio = stateMaxDps > 0 ? c.totalDps / stateMaxDps : 0;
        const isTop = ratio >= 0.90;
        const isSub = !isTop && ratio >= 0.75;
        const txtStyle = isTop
          ? 'color:#ff5c5c;font-weight:700;'
          : (isSub ? 'color:#fbbf24;font-weight:700;' : 'color:#e2e8f0;');
        const tdStyle = isTop
          ? ' style="background:rgba(239,68,68,0.14);"'
          : (isSub ? ' style="background:rgba(245,158,11,0.12);"' : '');

        const slipBadges = [];
        if (c.poisonDps > 0) slipBadges.push(`<span style="display:inline-block;font-size:10px;padding:0 4px;border-radius:3px;background:rgba(168,85,247,0.22);color:#d8b4fe;border:1px solid rgba(168,85,247,0.45);margin-left:4px;">+${c.poisonDps}毒</span>`);
        if (c.blastDps > 0) slipBadges.push(`<span style="display:inline-block;font-size:10px;padding:0 4px;border-radius:3px;background:rgba(249,115,22,0.22);color:#fdba74;border:1px solid rgba(249,115,22,0.45);margin-left:4px;">+${c.blastDps}爆破</span>`);
        if (c.hyokaiDps > 0) slipBadges.push(`<span style="display:inline-block;font-size:10px;padding:0 4px;border-radius:3px;background:rgba(56,189,248,0.22);color:#7dd3fc;border:1px solid rgba(56,189,248,0.45);margin-left:4px;">+${c.hyokaiDps}氷界</span>`);

        const timeText = c.estSec > 0 ? ` ｜ 討伐 ${formatClearSeconds(c.estSec)}` : '';
        const subText = c.totalSlipDps > 0
          ? `(殴り ${c.hitDps.toLocaleString()} + スリップ ${c.totalSlipDps}${timeText})`
          : `(${c.loopDmg.toLocaleString()}dmg${timeText})`;

        bodyHtml += `<td${tdStyle}><span style="${txtStyle}">${c.totalDps.toLocaleString()} /s</span>${slipBadges.join('')}<br><span style="font-size:10px;color:#94a3b8;">${subText}</span></td>`;
      });
      bodyHtml += '</tr>';
    });
  });

  tbody.innerHTML = bodyHtml;
  lastDpsSnapshot = weaponState;
  if (typeof renderDpsHuntQueue === 'function') renderDpsHuntQueue(weaponState);
}

// [CONSECUTIVE_HUNT_START]

// 連続狩猟（連戦）＆制限時間クリア判定
// [CONSECUTIVE_HUNT_START]
const CONSECUTIVE_HUNT_KEY = 'mhf_dps_hunt_queue_v3';

function loadHuntQueue() {
  try {
    const raw = localStorage.getItem(CONSECUTIVE_HUNT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(item => {
      if (!item || typeof (item.mLabel || item.monsterName || 'モンスター') !== 'string') return false;
      const s = (item.mLabel || item.monsterName || 'モンスター').trim();
      if (!s) return false;
      if (s.includes('�') || /^[\s■-◿�?]+$/.test(s)) return false;
      return true;
    }).slice(0, 5);
    if (cleaned.length !== parsed.length) {
      saveHuntQueue(cleaned);
    }
    return cleaned;
  } catch (e) {
    return [];
  }
}

function saveHuntQueue(list) {
  try {
    localStorage.setItem(CONSECUTIVE_HUNT_KEY, JSON.stringify(list.slice(0, 5)));
  } catch (e) {}
}

function syncHuntComboSelectorOptions(combos) {
  const sel = document.getElementById('dps-hunt-combo-mode');
  if (!sel) return;
  const prev = sel.value || 'avg';
  const baseOpts = [
    { value: 'avg', label: isEnLang() ? 'All Combos Avg' : '全コンボ平均' },
    { value: 'max', label: isEnLang() ? 'Max DPS Combo' : '最大DPSコンボ' }
  ];
  const seen = new Set(['avg', 'max']);
  (combos || []).forEach(c => {
    const name = String(c.name || '').trim();
    if (name && !seen.has('combo:' + name)) {
      seen.add('combo:' + name);
      baseOpts.push({ value: 'combo:' + name, label: name });
    }
  });
  sel.innerHTML = baseOpts.map(o => `<option value="${o.value.replace(/"/g, '&quot;')}">${o.label.replace(/</g, '&lt;')}</option>`).join('');
  if (seen.has(prev)) {
    sel.value = prev;
  } else {
    sel.value = 'avg';
  }
}

function getCleanDpsHeaderName(th) {
  if (!th) return "";
  const clone = th.cloneNode(true);
  clone.querySelectorAll('button, .dps-custom-badge, span[style*="border-radius"], small, div').forEach(el => el.remove());
  let name = (clone.textContent || "").split("\n")[0].trim();
  name = name.replace(/カスタム\s*$/, "").replace(/[🔗×]+/g, "").trim();
  return name;
}

function getCurrentMonsterSnapInfo() {
  const monSel = document.getElementById('monster-select');
  let mKey = '';
  let mName = '';
  if (monSel && monSel.selectedIndex >= 0) {
    const opt = monSel.options[monSel.selectedIndex];
    mKey = (monSel.value || (opt ? opt.value : '') || '').trim();
    const optTxt = opt ? opt.textContent.trim() : '';
    if (optTxt && optTxt !== 'モンスターを選択') {
      mName = optTxt;
    }
  }
  if (!mName && mKey) mName = mKey;
  if (!mKey && !mName) return null;
  if (!mKey) mKey = mName;

  const defPreset = document.getElementById('defense-rate-preset');
  let qName = '通常';
  if (defPreset && defPreset.selectedIndex >= 0) {
    const qOpt = defPreset.options[defPreset.selectedIndex];
    const qTxt = qOpt ? qOpt.textContent.trim() : '';
    if (qTxt) {
      if (qTxt.includes('カスタム')) {
        qName = 'カスタム';
      } else {
        qName = qTxt.replace(/\s*\([0-9.]+\)\s*$/, '').trim() || qTxt;
      }
    }
  }

  let hp = 0;
  const hpInput = document.getElementById('monster-hp-display') || document.getElementById('dps-monster-hp');
  if (hpInput) {
    const num = parseInt(String(hpInput.value || hpInput.textContent || '').replace(/[^0-9]/g, ''), 10);
    if (num > 0) hp = num;
  }
  if (!hp && typeof monstersData !== 'undefined' && Array.isArray(monstersData)) {
    const found = monstersData.find(r => (typeof getMonsterKey === 'function' ? getMonsterKey(r) : r.name) === mKey || r.name === mName);
    if (found && Number(found.hp) > 0) {
      hp = Number(found.hp);
    }
  }
  if (hp > 30000) hp = 30000;
  if (!hp) hp = 30000;

  const targetModeSel = document.getElementById('dps-hunt-target-mode');
  const targetMode = targetModeSel ? targetModeSel.value : 'avg';
  const partName = (targetMode === 'best' || targetMode === 'max') ? '最大DPS部位' : '全部位平均';

  const comboSel = document.getElementById('dps-hunt-combo-mode');
  const comboVal = comboSel ? String(comboSel.value || 'avg') : 'avg';
  const comboOptText = (comboSel && comboSel.selectedIndex >= 0)
    ? comboSel.options[comboSel.selectedIndex].textContent.trim()
    : '';

  const ths = Array.from(document.querySelectorAll('#dps-matrix-head th'));
  const comboCols = [];
  ths.forEach((th, idx) => {
    if (idx < 2) return;
    const clone = th.cloneNode(true);
    clone.querySelectorAll('button, .dps-custom-badge, span[style*="border-radius"], small, div').forEach(el => el.remove());
    let name = clone.textContent.replace(/\s+/g, ' ').trim();
    name = name.replace(/カスタム\s*$/, '').replace(/[🔗×]+/g, '').trim();
    if (name) {
      comboCols.push({ colIdx: idx, name: name });
    }
  });

  const rows = Array.from(document.querySelectorAll('#dps-matrix-body tr'));
  const colStats = comboCols.map(c => ({ colIdx: c.colIdx, name: c.name, vals: [] }));

  rows.forEach(tr => {
    const tds = Array.from(tr.querySelectorAll('td'));
    if (tds.length <= 2) return;
    colStats.forEach(cs => {
      const td = tds[cs.colIdx];
      if (!td) return;
      const txt = td.textContent || '';
      const m = txt.match(/([0-9]+(?:\.[0-9]+)?)\s*\/s/);
      if (m) {
        const v = parseFloat(m[1]);
        if (v > 0) cs.vals.push(v);
      }
    });
  });

  const validCols = colStats.filter(cs => cs.vals.length > 0).map(cs => {
    const avg = cs.vals.reduce((a, b) => a + b, 0) / cs.vals.length;
    const max = Math.max(...cs.vals);
    return {
      name: cs.name,
      dps: (targetMode === 'best' || targetMode === 'max') ? max : avg
    };
  });

  let selectedDps = 0;
  let comboLabel = isEnLang() ? 'All Combos Avg' : '全コンボ平均';

  if (validCols.length > 0) {
    if (comboVal === 'avg') {
      selectedDps = validCols.reduce((a, b) => a + b.dps, 0) / validCols.length;
      comboLabel = isEnLang() ? 'All Combos Avg' : '全コンボ平均';
    } else if (comboVal === 'max') {
      const best = validCols.reduce((a, b) => (b.dps > a.dps ? b : a), validCols[0]);
      selectedDps = best.dps;
      comboLabel = best.name;
    } else {
      const cleanVal = comboVal.replace(/^preset:/, '').trim();
      const matched = validCols.find(c =>
        c.name === comboVal ||
        c.name === cleanVal ||
        (comboOptText && c.name === comboOptText) ||
        (comboOptText && c.name.includes(comboOptText)) ||
        (comboOptText && comboOptText.includes(c.name))
      );
      if (matched) {
        selectedDps = matched.dps;
        comboLabel = matched.name;
      } else {
        selectedDps = validCols.reduce((a, b) => a + b.dps, 0) / validCols.length;
        comboLabel = comboOptText || (isEnLang() ? 'All Combos Avg' : '全コンボ平均');
      }
    }
  }

  selectedDps = Math.round(selectedDps * 10) / 10;
  const estSec = selectedDps > 0 ? Math.round(hp / selectedDps) : 0;

  return {
    mKey: mKey,
    mName: mName,
    mLabel: mName,
    monsterName: mName,
    qName: qName,
    qLabel: qName,
    questName: qName,
    hp: hp,
    dps: selectedDps,
    estSec: estSec,
    comboName: comboLabel,
    partName: partName,
    defRate: document.getElementById('defense-rate')?.value || '',
    defPreset: document.getElementById('defense-rate-preset')?.value || 'custom',
    weaponName: (() => {
      if (document.getElementById('weapon-custom-btn')?.classList.contains('active')) {
        return isEnLang() ? 'Custom Weapon' : 'カスタム武器';
      }
      if (typeof currentSelectedWeapon !== 'undefined' && currentSelectedWeapon) {
        return (currentSelectedWeapon.name || currentSelectedWeapon.displayName || '').trim();
      }
      const nameEl = document.querySelector('#weapon-list .weapon-list-item.active .w-name');
      return nameEl ? nameEl.textContent.trim() : '';
    })()
  };
}

function renderHuntQueueBar() {
  const isEn = (localStorage.getItem("mhf_sim_lang_v1") === "en" || localStorage.getItem('mhf_sim_lang') === 'en');
  const bar = document.getElementById("dps-hunt-queue-bar");
  if (!bar) return;

  const queue = loadHuntQueue();
  if (!queue.length) {
    bar.style.display = "none";
    bar.innerHTML = "";
    return;
  }

  bar.style.display = "flex";
  bar.style.flexWrap = "wrap";
  bar.style.alignItems = "center";
  bar.style.gap = "6px";

  const intervalSec = Math.max(0, parseInt(document.getElementById("dps-hunt-interval")?.value || "25", 10) || 0);
  const limitSec = Math.max(60, parseInt(document.getElementById("dps-hunt-time-limit")?.value || "3000", 10) || 3000);

  let totalHuntSec = 0;
  let validCount = 0;

  const badgesHtml = queue.map((item, idx) => {
    const useHp = Number(item.hp) || 0;
    const useDps = Number(item.dps) || 0;
    const useSec = Number(item.estSec) || (useHp > 0 && useDps > 0 ? Math.round(useHp / useDps) : 0);
    const rawCombo = item.comboName || "全コンボ平均"; const useCombo = isEnLang() ? (rawCombo === "全コンボ平均" ? "All Combos Avg" : (rawCombo === "最大DPSコンボ" ? "Max DPS Combo" : (window.tMotion ? window.tMotion(rawCombo) : rawCombo))) : (rawCombo === "All Combos Avg" ? "全コンボ平均" : (rawCombo === "Max DPS Combo" ? "最大DPSコンボ" : (window.tMotion ? window.tMotion(rawCombo) : rawCombo)));
    const rawPart = item.partName || "";
    const usePart = rawPart ? (window.tPart ? window.tPart(rawPart) : rawPart) : (isEnLang() ? "All Parts Avg" : "全部位平均");
    const rawM = item.monsterName || item.mLabel || "モンスター";
    const mTitle = window.tMonster ? window.tMonster(rawM) : rawM;
    const rawQ = item.qLabel || item.questName || "通常";
    const qTitle = window.tState ? window.tState(rawQ) : rawQ;
    const rawW = item.weaponName || "";
    const wTitle = rawW ? (isEnLang() && window.tWeapon ? (window.tWeapon({ name: rawW }) || rawW) : rawW) : "";
    const wBadgeHtml = wTitle ? `<span style="color:#93c5fd;background:rgba(30,58,138,0.45);border:1px solid rgba(96,165,250,0.35);border-radius:3px;padding:0 4px;font-size:10.5px;">${escapeHtml(wTitle)}</span>` : "";

    if (useSec > 0) {
      totalHuntSec += useSec;
      validCount += 1;
    }

    const timeLabel = useSec > 0
      ? `${formatClearSeconds(useSec)} (${escapeHtml(useCombo)}/${escapeHtml(usePart)} ${useDps.toFixed(1)}/s)`
      : "算出不可";

    const curMKey = document.getElementById("monster-select")?.value || "";
    const isActiveM = Boolean(item.mKey && curMKey === item.mKey);
    const borderCol = isActiveM ? "#38bdf8" : "#475569";
    const bgCol = isActiveM ? "rgba(14,116,144,0.35)" : "rgba(30,41,59,0.95)";
    const tipText = isEnLang()
      ? (isActiveM ? "Currently active monster" : "Click to switch to this monster")
      : (isActiveM ? "現在表示中のモンスター" : "クリックでこのモンスターに切り替え");
    return `<span data-hunt-mkey="${escapeHtml(item.mKey || "")}" data-hunt-qname="${escapeHtml(item.qName || "")}" data-hunt-defrate="${escapeHtml(item.defRate || "")}" data-hunt-defpreset="${escapeHtml(item.defPreset || "")}" title="${tipText}" style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:4px;background:${bgCol};border:1px solid ${borderCol};color:#e2e8f0;font-size:11px;cursor:pointer;transition:border-color 0.15s;">` +
      `<strong style="color:#38bdf8;">#${idx + 1}</strong>` +
      `<span>${escapeHtml(mTitle)}</span>` +
      `<span style="color:#94a3b8;">[${escapeHtml(qTitle)}]</span> ${wBadgeHtml}` +
      `<span style="color:#fbbf24;font-weight:600;">${timeLabel}</span>` +
      `<button type="button" data-hunt-del-id="${escapeHtml(item.id)}" title="削除" style="background:none;border:none;color:#f87171;cursor:pointer;font-weight:700;padding:0 2px;font-size:13px;">×</button>` +
      `</span>`;
  }).join("");

  const totalWaitSec = Math.max(0, queue.length - 1) * intervalSec;
  const grandTotalSec = totalHuntSec + totalWaitSec;
  const limitMin = Math.floor(limitSec / 60);

  let statusHtml = "";
  if (validCount > 0) {
    const diffSec = limitSec - grandTotalSec;
    if (diffSec >= 0) {
      statusHtml = `<span style="margin-left:auto;padding:3px 10px;border-radius:4px;background:rgba(6,78,59,0.9);border:1px solid #10b981;color:#6ee7b7;font-size:11px;font-weight:700;white-space:nowrap;">` +
        `合計 ${formatClearSeconds(grandTotalSec)} (討伐${formatClearSeconds(totalHuntSec)} + 移動${formatClearSeconds(totalWaitSec)}) / 制限${limitMin}分 → ✅ クリア可能 (残り ${formatClearSeconds(diffSec)})` +
        `</span>`;
    } else {
      statusHtml = `<span style="margin-left:auto;padding:3px 10px;border-radius:4px;background:rgba(127,29,29,0.9);border:1px solid #ef4444;color:#fca5a5;font-size:11px;font-weight:700;white-space:nowrap;">` +
        `${isEnLang() ? `Total: ${fmtSecEn(grandTotalSec)} (Fight: ${fmtSecEn(totalHuntSec)} + Travel: ${fmtSecEn(totalWaitSec)}) / Limit: ${limitMin}m → ❌ Time Over (+${fmtSecEn(Math.abs(diffSec))})` : `合計 ${formatClearSeconds(grandTotalSec)} (討伐${formatClearSeconds(totalHuntSec)} + 移動${formatClearSeconds(totalWaitSec)}) / 制限${limitMin}分 → ❌ 時間切れ (${formatClearSeconds(Math.abs(diffSec))} 超過)`}` +
        `</span>`;
    }
  }

  bar.innerHTML = badgesHtml + statusHtml;
}

document.addEventListener('click', (e) => {
  const el = e.target instanceof Element ? e.target : e.target?.parentElement;
  if (!el) return;

  const huntBadge = el.closest('[data-hunt-mkey]');
  if (huntBadge && !el.closest('[data-hunt-del-id]')) {
    const targetMKey = huntBadge.getAttribute('data-hunt-mkey') || '';
    const targetQName = huntBadge.getAttribute('data-hunt-qname') || '';
    const monSel = document.getElementById('monster-select');
    if (monSel && targetMKey) {
      if (monSel.value !== targetMKey) {
        const searchEl = document.getElementById('monster-search');
        if (searchEl && searchEl.value) {
          searchEl.value = '';
          searchEl.dispatchEvent(new Event('input'));
        }
        if (Array.from(monSel.options).some(o => o.value === targetMKey)) {
          monSel.value = targetMKey;
          monSel.dispatchEvent(new Event('change'));
        }
      }
      const targetDefPreset = huntBadge.getAttribute('data-hunt-defpreset') || '';
      const targetDefRate = huntBadge.getAttribute('data-hunt-defrate') || '';
      const qSel = document.getElementById('defense-rate-preset');
      if (qSel && targetDefPreset && Array.from(qSel.options).some(o => o.value === targetDefPreset)) {
        if (qSel.value !== targetDefPreset) {
          qSel.value = targetDefPreset;
          qSel.dispatchEvent(new Event('change'));
        }
      } else if (qSel && targetQName) {
        const matchedOpt = Array.from(qSel.options).find(o => o.textContent.includes(targetQName) || o.value === targetQName);
        if (matchedOpt && qSel.value !== matchedOpt.value) {
          qSel.value = matchedOpt.value;
          qSel.dispatchEvent(new Event('change'));
        }
      }
      const rateEl = document.getElementById('defense-rate');
      if (rateEl && targetDefRate && rateEl.value !== targetDefRate) {
        rateEl.value = targetDefRate;
        rateEl.dispatchEvent(new Event('input'));
        rateEl.dispatchEvent(new Event('change'));
      }
      if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
    }
    return;
  }

  if (el.closest('#dps-hunt-add-btn')) {
    const queue = loadHuntQueue();
    if (queue.length >= 5) {
      if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('連戦リストは最大5頭までです', true);
      return;
    }
    const snap = getCurrentMonsterSnapInfo();
    if (!snap.mKey || snap.dps <= 0 || snap.hp <= 0) {
      if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('先に対象モンスターを選択してDPSを計算してください', true);
      return;
    }
    queue.push(snap);
    saveHuntQueue(queue);
    renderHuntQueueBar();
    if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback(`「${snap.mLabel}」を連戦リストに追加しました (${queue.length}/5頭)`);
    return;
  }

  const delBtn = el.closest('[data-hunt-del-id]');
  if (delBtn) {
    const delId = delBtn.getAttribute('data-hunt-del-id');
    const queue = loadHuntQueue().filter((x) => String(x.id) !== String(delId));
    saveHuntQueue(queue);
    renderHuntQueueBar();
    return;
  }

  if (el.closest('#dps-hunt-clear-btn')) {
    saveHuntQueue([]);
    renderHuntQueueBar();
    if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('連戦リストをクリアしました');
  }
});

['dps-hunt-target-mode', 'dps-hunt-interval', 'dps-hunt-time-limit'].forEach((id) => {
  document.getElementById(id)?.addEventListener('change', renderHuntQueueBar);
  document.getElementById(id)?.addEventListener('input', renderHuntQueueBar);
});

const origRenderDpsTable = renderDpsTable;
renderDpsTable = function(...args) {
  origRenderDpsTable.apply(this, args);
  renderHuntQueueBar();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(renderHuntQueueBar, 200));
} else {
  setTimeout(renderHuntQueueBar, 200);
}
// [CONSECUTIVE_HUNT_END]

// [COMBO_BUILDER_RESTORED_EVENTS]
(function restoreComboBuilderEvents() {
  if (window.__comboBuilderRestored) return;
  window.__comboBuilderRestored = true;

  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : e.target?.parentElement;
    if (!el) return;

    if (el.closest('#dps-step-add-btn')) {
      const motion = document.getElementById('dps-motion-picker')?.value || '';
      const frames = Math.max(1, parseInt(document.getElementById('dps-step-frames')?.value || '30', 10) || 30);
      if (!motion) {
        if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('モーションを選択してください', true);
        return;
      }
      if (!Array.isArray(window.dpsDraftSteps)) {
        window.dpsDraftSteps = (typeof dpsDraftSteps !== 'undefined' && Array.isArray(dpsDraftSteps)) ? dpsDraftSteps : [];
      }
      window.dpsDraftSteps.push({ motion, frames, count: 1 });
      if (typeof dpsDraftSteps !== 'undefined' && dpsDraftSteps !== window.dpsDraftSteps) {
        dpsDraftSteps.length = 0;
        dpsDraftSteps.push(...window.dpsDraftSteps);
      }
      if (typeof renderDpsDraftSteps === 'function') renderDpsDraftSteps();
      return;
    }

    const delDraftBtn = el.closest('[data-draft-del]');
    if (delDraftBtn) {
      const idx = parseInt(delDraftBtn.getAttribute('data-draft-del'), 10);
      if (!Number.isNaN(idx) && typeof dpsDraftSteps !== 'undefined' && Array.isArray(dpsDraftSteps)) {
        dpsDraftSteps.splice(idx, 1);
        if (typeof renderDpsDraftSteps === 'function') renderDpsDraftSteps();
      }
      return;
    }

    if (el.closest('#dps-step-clear-btn')) {
      if (typeof dpsDraftSteps !== 'undefined' && Array.isArray(dpsDraftSteps)) {
        dpsDraftSteps.length = 0;
      }
      if (typeof renderDpsDraftSteps === 'function') renderDpsDraftSteps();
      return;
    }

    if (el.closest('#dps-custom-add-btn')) {
      const steps = (typeof dpsDraftSteps !== 'undefined' && Array.isArray(dpsDraftSteps)) ? dpsDraftSteps : [];
      if (!steps.length) {
        if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('先に「+技追加」で技を追加してください', true);
        return;
      }
      if (typeof loadAllCustomDpsPresets === 'function' && typeof getDpsScopeKey === 'function' && typeof saveAllCustomDpsPresets === 'function') {
        const all = loadAllCustomDpsPresets();
        const scope = getDpsScopeKey();
        const cur = Array.isArray(all[scope]) ? all[scope] : [];
        const nameInput = document.getElementById('dps-custom-name');
        const name = (nameInput?.value || '').trim() || `カスタム${cur.length + 1}`;
        cur.push({
          id: 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          name,
          isCustom: true,
          steps: steps.map((s) => ({ ...s }))
        });
        all[scope] = cur;
        saveAllCustomDpsPresets(all);
        steps.length = 0;
        if (nameInput) nameInput.value = '';
        if (typeof renderDpsDraftSteps === 'function') renderDpsDraftSteps();
        if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback(`「${name}」を登録しました`);
        if (typeof calculate === 'function') calculate();
      }
      return;
    }

    if (el.closest('#dps-custom-import-btn')) {
      const input = window.prompt('共有コード（MHF_DPS:...）または共有URLを貼り付けてください:');
      if (input !== null && typeof importDpsComboFromInput === 'function') {
        importDpsComboFromInput(input);
      }
      return;
    }

    const customDelBtn = el.closest('[data-custom-del-id]');
    if (customDelBtn) {
      const customDelId = customDelBtn.getAttribute('data-custom-del-id');
      if (typeof loadAllCustomDpsPresets === 'function' && typeof getDpsScopeKey === 'function' && typeof saveAllCustomDpsPresets === 'function') {
        const all = loadAllCustomDpsPresets();
        const scope = getDpsScopeKey();
        const cur = Array.isArray(all[scope]) ? all[scope] : [];
        all[scope] = cur.filter((p) => String(p.id) !== String(customDelId));
        saveAllCustomDpsPresets(all);
        if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('カスタムコンボを削除しました');
        if (typeof calculate === 'function') calculate();
      }
      return;
    }

    const builtinHideBtn = el.closest('[data-builtin-hide-id]');
    if (builtinHideBtn) {
      const hideId = builtinHideBtn.getAttribute('data-builtin-hide-id');
      if (typeof loadAllHiddenBuiltins === 'function' && typeof getDpsScopeKey === 'function' && typeof saveAllHiddenBuiltins === 'function') {
        const all = loadAllHiddenBuiltins();
        const scope = getDpsScopeKey();
        const cur = Array.isArray(all[scope]) ? all[scope] : [];
        if (!cur.includes(hideId)) cur.push(hideId);
        all[scope] = cur;
        saveAllHiddenBuiltins(all);
        if (typeof showDpsCustomFeedback === 'function') showDpsCustomFeedback('初期プリセットを非表示にしました');
        if (typeof calculate === 'function') calculate();
      }
      return;
    }
  });
})();

// [MOTION_PICKER_AUTO_FRAMES_START]
(function bindAutoMotionFrames() {
  if (window.__autoMotionFramesBound) return;
  window.__autoMotionFramesBound = true;

  function estimateFrames(motionName, totalMv, hitCount) {
    const name = String(motionName || '');
    const mv = Number(totalMv) || 0;
    const hits = Number(hitCount) || 1;

    if (/真空|極|溜め|フィニッシュ|竜撃|昇龍|穿極|解放|天翔/.test(name) || mv >= 75 || hits >= 4) {
      return 48;
    }
    if (/突き|斬り上げ|横斬り|回避|ステップ|ジャブ|切り上げ/.test(name) || (mv > 0 && mv <= 28 && hits === 1)) {
      return 20;
    }
    return 30;
  }

  document.addEventListener('change', (e) => {
    const picker = e.target && e.target.closest ? e.target.closest('#dps-motion-picker') : null;
    if (!picker) return;
    const mName = picker.value;
    const framesInput = document.getElementById('dps-step-frames');
    if (!mName || !framesInput) return;

    let mv = 0;
    let hits = 1;
    const wType = document.getElementById('weapon-type')?.value || 'sns';
    const wData = (typeof motionsData !== 'undefined' && motionsData?.weapons)
      ? (motionsData.weapons[wType] || motionsData[wType])
      : null;

    if (wData) {
      const candidates = [];
      if (Array.isArray(wData.modes)) {
        wData.modes.forEach((md) => {
          if (Array.isArray(md.motions)) candidates.push(...md.motions);
          if (md.styles && typeof md.styles === 'object') {
            Object.values(md.styles).forEach((arr) => {
              if (Array.isArray(arr)) candidates.push(...arr);
            });
          }
        });
      } else if (Array.isArray(wData.motions)) {
        candidates.push(...wData.motions);
      } else if (Array.isArray(wData)) {
        candidates.push(...wData);
      } else if (typeof wData === 'object') {
        Object.values(wData).forEach((arr) => {
          if (Array.isArray(arr)) candidates.push(...arr);
        });
      }

      const found = candidates.find((m) => m && m.name === mName)
        || candidates.find((m) => m && typeof m.name === 'string' && mName.startsWith(m.name));
      if (found) {
        const hList = Array.isArray(found.hits) ? found.hits : [{ mv: found.mv || 15 }];
        mv = hList.reduce((acc, h) => acc + (Number(h.mv) || 0), 0);
        hits = hList.length;
      }
    }

    framesInput.value = String(estimateFrames(mName, mv, hits));
  });
})();
// [MOTION_PICKER_AUTO_FRAMES_END]



// --- 連戦バッジ個別削除 & 全クリア 確実ハンドラ ---
if (!window.__huntDeleteWired) {
  window.__huntDeleteWired = true;
  document.addEventListener('click', (e) => {
    const delBtn = e.target && e.target.closest ? e.target.closest('[data-hunt-del-id]') : null;
    if (delBtn) {
      e.preventDefault();
      e.stopPropagation();
      const delId = delBtn.getAttribute('data-hunt-del-id');
      const curList = typeof loadHuntQueue === 'function' ? loadHuntQueue() : [];
      const nextList = curList.filter(item => String(item.id) !== String(delId));
      if (typeof saveHuntQueue === 'function') saveHuntQueue(nextList);
      if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      return;
    }
    const clearBtn = e.target && e.target.closest ? e.target.closest('#dps-hunt-clear-btn') : null;
    if (clearBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof saveHuntQueue === 'function') saveHuntQueue([]);
      if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      return;
    }
  }, true);
}


if (!window.__mhfHuntDeleteBound) {
  window.__mhfHuntDeleteBound = true;
  document.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-hunt-del-id]');
    if (delBtn) {
      e.preventDefault();
      e.stopPropagation();
      const delId = delBtn.getAttribute('data-hunt-del-id');
      if (typeof loadHuntQueue === 'function' && typeof saveHuntQueue === 'function') {
        const nextQ = loadHuntQueue().filter((it) => String(it.id) !== String(delId));
        saveHuntQueue(nextQ);
        if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      }
      return;
    }
    const clearBtn = e.target.closest('#dps-hunt-clear-btn');
    if (clearBtn) {
      e.preventDefault();
      if (typeof saveHuntQueue === 'function') {
        saveHuntQueue([]);
        if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      }
    }
  });
}

/* === CONSECUTIVE HUNT CLICK LISTENER START === */
(function initConsecutiveHuntDelegation() {
  if (window.__mhfHuntDelegationBound) return;
  window.__mhfHuntDelegationBound = true;

  document.addEventListener('click', (e) => {
    const addBtn = e.false && target.closest('#dps-hunt-add-btn');
    if (addBtn) {
      e.preventDefault();
      const monSel = document.getElementById('monster-select');
      const mKey = monSel ? monSel.value : '';
      if (!mKey) {
        if (typeof showDpsToast === 'function') showDpsToast('先に対象モンスターを選択してください', true);
        return;
      }
      const queue = typeof loadHuntQueue === 'function' ? loadHuntQueue() : [];
      if (queue.length >= 5) {
        if (typeof showDpsToast === 'function') showDpsToast('連戦リストは最大5頭までです', true);
        return;
      }
      const snap = getCurrentMonsterSnapInfo();
      const item = {
        id: 'hunt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        mKey: snap.mKey,
        mLabel: snap.mLabel,
        monsterName: snap.monsterName,
      weaponName: snap.weaponName || '',
      defRate: snap.defRate || '',
      defPreset: snap.defPreset || 'custom',
        qLabel: snap.qLabel,
        questName: snap.questName,
        hp: snap.hp,
        dps: snap.dps,
        estSec: snap.estSec,
        comboName: snap.comboName,
        partName: snap.partName
      };
      queue.push(item);
      if (typeof saveHuntQueue === 'function') saveHuntQueue(queue);
      if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      if (typeof showDpsToast === 'function') {
        showDpsToast(`${item.mLabel} [${item.qLabel}] を連戦リストに追加しました`);
      }
      return;
    }

    const delBtn = e.target.closest('[data-hunt-del-id]');
    if (delBtn) {
      e.preventDefault();
      const delId = delBtn.getAttribute('data-hunt-del-id');
      const queue = (typeof loadHuntQueue === 'function' ? loadHuntQueue() : []).filter(x => x.id !== delId);
      if (typeof saveHuntQueue === 'function') saveHuntQueue(queue);
      if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      return;
    }

    const clearBtn = e.target.closest('#dps-hunt-clear-btn');
    if (clearBtn) {
      e.preventDefault();
      if (typeof saveHuntQueue === 'function') saveHuntQueue([]);
      if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      if (typeof showDpsToast === 'function') showDpsToast('連戦リストを全クリアしました');
      return;
    }
  });

  ['dps-hunt-interval', 'dps-hunt-time-limit', 'dps-hunt-target-mode', 'dps-hunt-combo-mode'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
      });
      if (el.tagName === 'INPUT') {
        el.addEventListener('input', () => {
          if (typeof renderHuntQueueBar === 'function') renderHuntQueueBar();
        });
      }
    }
  });

  if (typeof renderHuntQueueBar === 'function') {
    setTimeout(renderHuntQueueBar, 50);
  }
})();
/* === CONSECUTIVE HUNT CLICK LISTENER END === */

(function installSingleHuntHandler() {
  if (window.__mhfSingleHuntHandlerInstalled) return;
  window.__mhfSingleHuntHandlerInstalled = true;
  let lastAddAt = 0;

  document.addEventListener("click", (e) => {
    const addBtn = e.target && e.target.closest ? e.target.closest("#dps-hunt-add-btn") : null;
    if (addBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const now = Date.now();
      if (now - lastAddAt < 350) return;
      lastAddAt = now;

      const queue = loadHuntQueue();
      if (queue.length >= 5) {
        if (typeof showDpsCustomStatus === "function") {
          showDpsCustomStatus("連戦リストは最大5頭までです", true);
        }
        return;
      }

      const snap = getCurrentMonsterSnapInfo();
      if (!snap || !snap.dps || snap.dps <= 0) {
        if (typeof showDpsCustomStatus === "function") {
          showDpsCustomStatus("先にモンスターと武器を選択してDPSを計算してください", true);
        }
        return;
      }

      queue.push({
        id: "hunt_" + now + "_" + Math.random().toString(36).slice(2, 6),
        ...snap
      });
      saveHuntQueue(queue);
      renderHuntQueueBar();
      if (typeof showDpsCustomStatus === "function") {
        showDpsCustomStatus(`「${snap.mLabel}」を連戦リストに追加しました (${queue.length}/5頭)`, false);
      }
      return;
    }

    const delBtn = e.target && e.target.closest ? e.target.closest("[data-hunt-del-id]") : null;
    if (delBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const delId = delBtn.getAttribute("data-hunt-del-id");
      const next = loadHuntQueue().filter(item => item.id !== delId);
      saveHuntQueue(next);
      renderHuntQueueBar();
      return;
    }

    const clearBtn = e.target && e.target.closest ? e.target.closest("#dps-hunt-clear-btn") : null;
    if (clearBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      saveHuntQueue([]);
      renderHuntQueueBar();
      if (typeof showDpsCustomStatus === "function") {
        showDpsCustomStatus("連戦リストをすべてクリアしました", false);
      }
      return;
    }
  }, true);
})();

/* === AUTO_RESET_HUNT_ON_BUILD_CHANGE === */
(function initAutoResetHuntOnBuildChange() {
  if (window.__mhfHuntAutoResetInitialized) return;
  window.__mhfHuntAutoResetInitialized = true;

  const PRESERVE_IDS = new Set([
    'monster-select',
    'monster-search',
    'monster-filter',
    'defense-rate-preset',
    'defense-rate',
    'custom-defense-rate',
    'dps-uptime',
    'dps-hunt-target-mode',
    'dps-hunt-combo-mode',
    'dps-hunt-interval',
    'dps-hunt-time-limit',
    'dps-custom-name',
    'dps-step-motion',
    'dps-step-frames',
    'dps-step-count'
  ]);

  function clearHuntQueueAutomatically() {
    if (typeof loadHuntQueue !== 'function' || typeof saveHuntQueue !== 'function') return;
    const current = loadHuntQueue();
    if (!Array.isArray(current) || current.length === 0) return;
    saveHuntQueue([]);
    if (typeof renderHuntQueueBar === 'function') {
      renderHuntQueueBar();
    }
    if (typeof showDpsCustomStatus === 'function') {
      showDpsCustomStatus('装備・スキル・スタイルの変更に伴い連戦リストをリセットしました', false);
    }
  }

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (!target || !target.id) return;
    if (PRESERVE_IDS.has(target.id)) return;
    clearHuntQueueAutomatically();
  });
})();
// --- DPSテーブル列のコンボ復元・共有コピー確実ハンドラ ---
(function bindComboRestoreAndCopyExact() {
  if (window.__mhfComboRestoreCopyBound) return;
  window.__mhfComboRestoreCopyBound = true;

  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : e.target?.parentElement;
    if (!el) return;

    const restoreBtn = el.closest('#dps-restore-builtins-btn');
    if (restoreBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof loadAllHiddenBuiltins === 'function' && typeof getDpsScopeKey === 'function' && typeof saveAllHiddenBuiltins === 'function') {
        const all = loadAllHiddenBuiltins();
        const scope = getDpsScopeKey();
        delete all[scope];
        saveAllHiddenBuiltins(all);
        if (typeof showDpsCustomFeedback === 'function') {
          showDpsCustomFeedback('初期コンボを復元しました');
        }
        if (typeof calculate === 'function') calculate();
      }
      return;
    }

    const copyBtn = el.closest('[data-custom-copy-id]');
    if (copyBtn) {
      e.preventDefault();
      e.stopPropagation();
      const copyId = copyBtn.getAttribute('data-custom-copy-id');
      if (typeof getCustomPresetsForCurrentScope === 'function' && typeof encodeDpsSharePayload === 'function' && typeof copyTextToClipboardSafe === 'function') {
        const list = getCustomPresetsForCurrentScope();
        const targetPreset = list.find((p) => String(p.id) === String(copyId));
        if (targetPreset) {
          const w = document.getElementById('weapon-type')?.value || 'sns';
          const s = document.getElementById('weapon-style')?.value || 'extreme';
          const m = document.getElementById('weapon-motion-mode')?.value || 'default';
          const code = 'MHF_DPS:' + encodeDpsSharePayload({
            w, s, m,
            presets: [{ name: targetPreset.name, steps: targetPreset.steps }]
          });
          copyTextToClipboardSafe(code, `「${targetPreset.name}」の共有コードをコピーしました`);
        }
      }
      return;
    }
  });
})();
