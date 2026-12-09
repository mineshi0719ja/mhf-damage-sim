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
  reach: "長",
  normal: { white: 10, purple: 65, cyan: 10 },
  plus1:  { white: 10, purple: 65, cyan: 25 }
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

function populateMonsterSelect() {
  const select = document.getElementById('monster-select');
  if (!select) return;

  const search = document.getElementById('monster-search')?.value.trim().toLocaleLowerCase() || '';
  const previous = select.value;
  const monsters = new Map();
  (Array.isArray(monstersData) ? monstersData : []).forEach(monster => {
    if (typeof monster?.name !== 'string' || !monster.name.trim()) return;
    const key = getMonsterKey(monster);
    const state = typeof monster.state === 'string' ? monster.state : '';
    const label = state ? `${monster.name}（${state}）` : monster.name;
    const entry = monsters.get(key) || {
      label,
      sourcePage: monster.sourcePage || `${monster.monsterId || ''}.htm`,
      conditions: new Set()
    };
    if (typeof monster.condition === 'string' && monster.condition) {
      entry.conditions.add(monster.condition);
    }
    entry.searchText = `${label} ${[...entry.conditions].join(' ')}`.toLocaleLowerCase();
    monsters.set(key, entry);
  });

  const labelCounts = new Map();
  monsters.forEach(entry => {
    labelCounts.set(entry.label, (labelCounts.get(entry.label) || 0) + 1);
  });
  const options = [...monsters.entries()]
    .filter(([, entry]) => entry.searchText.includes(search))
    .map(([key, entry]) => {
      const page = String(entry.sourcePage || '').replace(/\.htm$/i, '');
      const label = labelCounts.get(entry.label) > 1
        ? `${entry.label}（${page || '別個体'}）`
        : entry.label;
      return [key, label];
    })
    .sort((a, b) => a[1].localeCompare(b[1], 'ja'));
  select.replaceChildren(new Option('モンスターを選択', ''));
  options.forEach(([key, label]) => select.add(new Option(label, key)));
  if (options.some(([key]) => key === previous)) {
    select.value = previous;
  } else if (!previous && options.length) {
    select.value = options[0][0];
    setMonsterDefenseRate(select.value);
  } else {
    select.value = '';
  }
}

function getMonsterKey(monster) {
  return String(monster.monsterId || JSON.stringify([monster.name, monster.state || '']));
}

function setMonsterDefenseRate(monsterKey) {
  const defenseInput = document.getElementById('defense-rate');
  if (!defenseInput || !monsterKey) return;
  const monster = (Array.isArray(monstersData) ? monstersData : [])
    .find(row => getMonsterKey(row) === monsterKey);
  if (!monster) return;
  populateMonsterQuestOptions(monster);
  const defenseRate = Number(monster.def);
  defenseInput.value = Number.isFinite(defenseRate) ? defenseRate.toFixed(2) : '1.00';
  const quests = Array.isArray(monster.quests) ? monster.quests : [];
  selectedMonsterQuest = quests.find(quest =>
    Number.isFinite(Number(quest.def)) && Math.abs(Number(quest.def) - defenseRate) < 0.0001
  ) || null;
  const preset = document.getElementById('defense-rate-preset');
  if (preset) preset.value = 'custom';
}

function populateMonsterQuestOptions(monster) {
  const preset = document.getElementById('defense-rate-preset');
  if (!preset) return;
  preset.querySelector('optgroup[data-monster-quests]')?.remove();

  const quests = Array.isArray(monster.quests) ? monster.quests : [];
  if (!quests.length) return;

  const defaultRate = Number(monster.def);
  const choices = [];
  const seen = new Set();
  quests.forEach((quest, index) => {
    const rate = Number(quest.def);
    if (!Number.isFinite(rate)) return;
    const sourceLabel = String(quest.sourceLabel || '').trim();
    if (!sourceLabel && (Math.abs(rate - defaultRate) < 0.0001 || Math.abs(rate - 1) < 0.0001)) return;

    const label = String(quest.name || quest.rank || `クエスト ${quest.questId ?? index}`);
    const key = sourceLabel
      ? `${label}|${rate}|${quest.staggerMultiplier ?? ''}`
      : `rate|${rate}|${quest.staggerMultiplier ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    choices.push({ index, quest, label, rate });
  });
  if (!choices.length) return;

  const group = document.createElement('optgroup');
  group.label = '選択モンスターのクエスト';
  group.dataset.monsterQuests = 'true';
  choices.forEach(({ index, quest, label, rate }) => {
    const option = new Option(`${label} (${rate.toFixed(2)})`, `quest:${index}`);
    option.dataset.rate = String(rate);
    option.dataset.staggerMultiplier = String(quest.staggerMultiplier ?? '');
    option.title = `体力: ${quest.hp ?? '不明'} / 攻撃倍率: ${quest.attackMultiplier ?? '不明'}`;
    group.appendChild(option);
  });
  preset.appendChild(group);
}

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
    badges.push(`<span class="attr-badge ${cls}">${icon}${label}:${eleVal}</span>`);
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
    badges.push(`<span class="attr-badge ${sCls}">${sIcon}${sLabel}:${stVal}</span>`);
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

function populateWeaponList() {
  const type = document.getElementById('weapon-type')?.value || 'sns';
  const sortMode = document.getElementById('weapon-sort')?.value || 'raw-desc';
  const searchQuery = (document.getElementById('weapon-search')?.value || '').trim().toLowerCase();
  const eleFilter = document.getElementById('weapon-element-filter')?.value || '';
  const statusFilter = document.getElementById('weapon-status-filter')?.value || '';

  const rawList = [...(weaponsCache[type] || [])].map(weapon => ({
    ...weapon,
    _levelNumber: getWeaponLevel(weapon)
  }));

  // レベル違いを先にまとめ、フィルターで個々のレベルが欠けないようにする
  const groupedMap = new Map();
  rawList.forEach(w => {
    const hasLevel = w._levelNumber > 0;
    const baseName = getWeaponBaseName(w.name);
    const groupKey = hasLevel
      ? `${baseName}__${w.sourcePage || ''}`
      : w._id;

    if (!groupedMap.has(groupKey)) {
      groupedMap.set(groupKey, {
        ...w,
        displayName: hasLevel ? baseName : w.name,
        _levelVariants: hasLevel ? [w] : []
      });
    } else if (hasLevel) {
      const entry = groupedMap.get(groupKey);
      entry._levelVariants.push(w);
      if (w._levelNumber >= (entry._levelNumber || 0)) {
        const variants = entry._levelVariants;
        const groupId = entry._id;
        Object.assign(entry, w, {
          _id: groupId,
          displayName: baseName,
          _levelVariants: variants
        });
      }
    }
  });

  let list = Array.from(groupedMap.values());
  list.forEach(entry => {
    if (entry._levelVariants.length > 1) {
      entry._levelVariants.sort((a, b) => a._levelNumber - b._levelNumber);
    }
    entry._levelVariants = entry._levelVariants.filter(w => w._levelNumber > 0);
    if (entry._levelVariants.length) {
      const highestLevel = entry._levelVariants[entry._levelVariants.length - 1];
      const variants = entry._levelVariants;
      const groupId = entry._id;
      Object.assign(entry, highestLevel, {
        _id: groupId,
        displayName: getWeaponBaseName(highestLevel.name),
        _levelVariants: variants
      });
    }
    entry._effRaw = Math.round((entry.raw || 0) * (1 + 0.25 * ((entry.affinity || 0) / 100)));
    entry._trueEle = Math.floor((entry.ele || 0) / 10);
    entry._trueStatus = Math.floor((entry.status || 0) / 10);
  });

  list = list.filter(entry => {
    const variants = entry._levelVariants.length ? entry._levelVariants : [entry];
    if (searchQuery && !variants.some(w => (w.name || '').toLowerCase().includes(searchQuery))) return false;
    if (eleFilter && !variants.some(w => getWeaponElementType(w) === eleFilter)) return false;
    if (statusFilter && !variants.some(w => getWeaponStatusType(w) === statusFilter)) return false;
    return true;
  });

  // ソート
  let getGroupLabel = null;
  if (sortMode === 'raw-desc') {
    list.sort((a, b) => (b.raw || 0) - (a.raw || 0) || b._effRaw - a._effRaw);
    getGroupLabel = w => `－武器倍率:${w.raw || 0}－`;
  } else if (sortMode === 'eff-raw-desc') {
    list.sort((a, b) => b._effRaw - a._effRaw || (b.raw || 0) - (a.raw || 0));
    getGroupLabel = w => `－会心付倍率:${w._effRaw}－`;
  } else if (sortMode === 'ele-desc') {
    list = list.filter(w => w._trueEle > 0);
    list.sort((a, b) => b._trueEle - a._trueEle);
    getGroupLabel = w => `－属性値:${w._trueEle}－`;
  } else if (sortMode === 'status-desc') {
    list = list.filter(w => w._trueStatus > 0);
    list.sort((a, b) => b._trueStatus - a._trueStatus);
    getGroupLabel = w => `－状態異常値:${w._trueStatus}－`;
  } else if (sortMode === 'name-asc') {
    list.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'ja'));
  }

  // ページネーション更新
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const countEl = document.getElementById('weapon-count-info');
  if (countEl) countEl.textContent = `該当武器: ${totalItems}件`;

  const pageEl = document.getElementById('weapon-page-info');
  if (pageEl) pageEl.textContent = `${currentPage} / ${totalPages}`;

  const prevBtn = document.getElementById('weapon-page-prev');
  const nextBtn = document.getElementById('weapon-page-next');
  if (prevBtn) prevBtn.disabled = currentPage <= 1;
  if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

  // リスト描画
  const container = document.getElementById('weapon-list');
  if (!container) return;
  container.innerHTML = "";

  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageItems = list.slice(startIdx, startIdx + PAGE_SIZE);
  let lastLabel = null;

  pageItems.forEach(w => {
    if (getGroupLabel) {
      const label = getGroupLabel(w);
      if (label !== lastLabel) {
        const div = document.createElement('div');
        div.className = 'weapon-group-divider';
        div.textContent = label;
        container.appendChild(div);
        lastLabel = label;
      }
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'weapon-list-item';
    btn.dataset.entryId = w._id;
    if (selectedWeaponEntryId === w._id) btn.classList.add('active');

    const badgeHtml = formatAttributeBadges(w);
    const subText = `倍率:${w.raw} / 会心:${w.affinity || 0}%`;
    btn.innerHTML = `<span class="w-name">${escapeHtml(w.displayName || w.name)}</span><span class="w-meta"><span class="w-stats">${escapeHtml(subText)}</span>${badgeHtml}</span>`;
    btn.addEventListener('click', () => selectWeapon(w));
    container.appendChild(btn);
  });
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

  ['weapon-sort', 'weapon-element-filter', 'weapon-status-filter'].forEach(id => {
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
  const values = {
    'stat-display-attack': weaponState.displayAttack.toLocaleString('ja-JP'),
    'stat-effective-raw': weaponState.totalRaw.toLocaleString('ja-JP'),
    'stat-total-affinity': `${weaponState.rawTotalAff}%`,
    'stat-crit-multiplier': `×${weaponState.critMult.toFixed(2)}`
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
        span.textContent = `${icon} ${el}: ${val.toLocaleString('ja-JP')}`;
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
        span.textContent = `${sIcon} ${stType}: ${stVal.toLocaleString('ja-JP')}`;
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
    swordArtMultiplier, henkaDamage, elementWeakpointActive, hasFutai, sigilSpecialMultiplier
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
    const rapidSuffix = weaponType === 'lbg' && rapidFireActive
      && m.hits?.some(hit => normalizeAttackType(hit) === 'shot')
      ? `（速射${rapidShotCount}発）`
      : '';
    const chargeSuffix = weaponType === 'bow' && m.hits?.some(hit => normalizeAttackType(hit) === 'shot')
      ? `（溜め${document.getElementById('bow-charge-stage')?.value || 3}）`
      : '';
    headHtml += `<th>${escapeHtml(`${m.name}${rapidSuffix}${chargeSuffix}`)}</th>`;
  });
  headHtml += '</tr>';
  thead.innerHTML = headHtml;

  const selectedMonster = document.getElementById('monster-select')?.value || '';
  const targetList = (Array.isArray(monstersData) ? monstersData : [])
    .filter(row => selectedMonster && getMonsterKey(row) === selectedMonster);
  const staggerDamageByPart = {};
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
    bodyHtml += `<tr class="phase-group-row"><th class="phase-cell" colspan="${tableColumnCount}">▼ ${escapeHtml(group.phase)}</th></tr>`;

    // 事前計算：このフェーズ内の各モーション列ごとの最大ダメージ値（maxVal）を算出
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
              const fixed = fixedDamage * sigilSpecialMultiplier;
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

          const physicalNorm = physNWithPursuit * sigilSpecialMultiplier;
          const physicalCrit = physC * sigilSpecialMultiplier;
          sumNorm += physicalNorm;
          sumCrit += physicalCrit;
          sumEle += eleD * sigilSpecialMultiplier;
          supportedHitCount++;
        });

        if (henkaDamage > 0 && supportedHitCount > 0) {
          const statusDamage = henkaDamage * sigilSpecialMultiplier;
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

    bodyHtml += `<tr><td class="part-cell">${escapeHtml(row.part || '—')}</td>`;
    let representativeDamage = null;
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
            const fixed = fixedDamage * sigilSpecialMultiplier;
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

        const physicalNorm = physNWithPursuit * sigilSpecialMultiplier;
        const physicalCrit = physC * sigilSpecialMultiplier;
        sumNorm += physicalNorm;
        sumCrit += physicalCrit;
        sumPhysicalNorm += physicalNorm;
        sumPhysicalCrit += physicalCrit;
        sumEle += eleD * sigilSpecialMultiplier;
        supportedHitCount++;
      });

      if (henkaDamage > 0 && supportedHitCount > 0) {
        const statusDamage = henkaDamage * sigilSpecialMultiplier;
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
      const isMaxDamage = supportedHitCount > 0 && maxDamageByMotion[mIndex] > 0 && displayVal === maxDamageByMotion[mIndex];
      const damageHighlightStyle = isMaxDamage ? ' style="color: #ff5c5c; font-weight: 700;"' : '';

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
        const physicalPart = Math.max(0, displayVal - elementPart - fixedPart);
        const breakdown = [physicalPart, elementPart];
        if (sumFixed > 0) breakdown.push(fixedPart);
        const breakdownTitle = sumFixed > 0
          ? '物理 + 属性 + 固定ダメージ（砲撃・変撃など）'
          : '物理 + 属性';
        const breakdownStyle = isMaxDamage ? ' style="color: #ff5c5c; font-weight: 700;"' : '';
        cellValue = `<span${damageHighlightStyle}>${displayVal}${hasUnsupportedHit ? '†' : ''}</span> <span class="damage-breakdown"${breakdownStyle} title="${breakdownTitle}">(${breakdown.join('+')})</span>`;
      }
      const titleText = [
        m.note,
        hasUnsupportedHit ? '元資料に数値モーション値がなく、該当Hitは別計算です' : ''
      ].filter(Boolean).join(' / ');
      const title = titleText ? escapeHtml(titleText) : '';
      bodyHtml += `<td${title ? ` title="${title}"` : ''}>${cellValue}</td>`;
    });

    staggerDamageByPart[row.part || ''] = representativeDamage ?? 0;
    bodyHtml += '</tr>';
    });
  });

  tbody.innerHTML = bodyHtml;
  renderStatusAndStagger(targetList, staggerDamageByPart);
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

  const metadata = targetList.find(row =>
    Array.isArray(row.statusRes) || Array.isArray(row.stagger) || Array.isArray(row.quests)
  ) || targetList[0];
  const statusRows = Array.isArray(metadata?.statusRes) ? metadata.statusRes : [];
  const weapon = currentSelectedWeapon || {};
  const weaponStatuses = [
    ...(Array.isArray(weapon.statuses) ? weapon.statuses : []),
    ...(Array.isArray(weapon.additionalStatuses) ? weapon.additionalStatuses : [])
  ];
  if (!weaponStatuses.length && (weapon.statusType || weapon.status > 0)) {
    weaponStatuses.push({ type: weapon.statusType || '', value: weapon.status || 0 });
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
  const isTheatricalPoison = Boolean(document.getElementById('skill-theatrical-poison')?.checked);
  const statusAnalysis = statusRows
    .filter(status => statusValues.has(status.status) && statusValues.get(status.status) > 0)
    .map(status => {
      const displayedValue = statusValues.get(status.status);
      const effectiveValue = (((displayedValue + sigilStatus) * shishifunjinStatusMult) / 10) * statusMultiplier;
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
        <td title="状態異常攻撃強化・劇物・獅子奮迅・シジル・剣晶補正後">${Math.round(effectiveValue * 10) / 10}（1回 ${buildupPerEffect}）</td>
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
        ? `約${Math.ceil(effectiveTolerance / damage)}発`
        : '—';
      return `<tr>
        <td>${escapeHtml(row.part || '—')}</td>
        <td>${effectiveTolerance ?? '—'}</td>
        <td>${escapeHtml(row.condition || '—')}</td>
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
