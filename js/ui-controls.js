// js/ui-controls.js - タブ切り替え、排他制御、武器検索・フィルタリング、G級/進化Lv選択、モンスター連動UI等の制御関数群 (Part 1)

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

}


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

function applyWeaponLevelData(w) {
  document.getElementById('weapon-raw').value = w.raw ?? 500;
  document.getElementById('weapon-affinity').value = w.affinity ?? 0;
  document.getElementById('weapon-ele').value = w.ele ?? 0;

  const infoEl = document.getElementById('selected-weapon-info');
  if (infoEl) {
    const level = getWeaponLevel(w);
    const lvText = level > 0 ? ` (Lv.${level})` : '';
    infoEl.textContent = `選択中: ${getWeaponBaseName(w.name)}${lvText}`;
  }

  if (w.gauge) {
    renderSharpnessGauges({ reach: w.reach || "中", normal: w.gauge.normal, plus1: w.gauge.plus1 });
  } else {
    renderSharpnessGauges(DEFAULT_GAUGE_DATA);
  }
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

function selectCustomWeapon(shouldCalculate = true) {
  currentSelectedWeapon = null;
  selectedWeaponEntryId = null;
  const lvGroup = document.getElementById('weapon-level-group');
  if (lvGroup) lvGroup.style.display = "none";

  const infoEl = document.getElementById('selected-weapon-info');
  if (infoEl) infoEl.textContent = "カスタム入力中";
  renderSharpnessGauges(DEFAULT_GAUGE_DATA);
  document.querySelectorAll('.weapon-list-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.entryId === 'custom');
  });
  if (shouldCalculate) calculate();
}

function renderSharpnessGauges(gaugeData) {
  currentGauge = gaugeData;
  const reachEl = document.getElementById('weapon-reach');
  if (reachEl) reachEl.textContent = `リーチ：${gaugeData.reach || "中"}`;
  drawSingleBar('gauge-normal', gaugeData.normal);
  drawSingleBar('gauge-plus1', gaugeData.plus1);
  applyBestSharpnessFromGauge();
}

function drawSingleBar(elementId, segments) {
  const bar = document.getElementById(elementId);
  if (!bar) return;
  bar.innerHTML = "";
  if (!segments) return;
  SHARPNESS_KEYS_LIST.forEach(color => {
    const val = segments[color] || 0;
    if (val > 0) {
      const seg = document.createElement('div');
      seg.className = `gauge-seg seg-${color}`;
      seg.style.width = `${val}%`;
      bar.appendChild(seg);
    }
  });
}

function applyBestSharpnessFromGauge() {
  const sharpEl = document.getElementById('weapon-sharpness');
  if (!sharpEl || !currentGauge) return;

  const targetSegments = currentGauge.normal;
  if (!targetSegments) return;

  let bestColor = "white";
  SHARPNESS_KEYS_LIST.forEach(color => {
    if ((targetSegments[color] || 0) > 0) bestColor = color;
  });
  sharpEl.value = SHARPNESS_MULT_MAP[bestColor];
}

    container.appendChild(btn);
  });
}



function updateWeaponTypeUI() {
  const type = document.getElementById('weapon-type')?.value || 'sns';
  const cfg = WEAPON_CONFIG[type] || WEAPON_CONFIG.sns;
  const rawLabel = document.getElementById('label-weapon-raw');
  if (rawLabel) rawLabel.textContent = `武器倍率（表示攻撃力 ÷ ${cfg.mult}）`;
  const hidenLabel = document.getElementById('label-hiden');
  if (hidenLabel) hidenLabel.textContent = `${cfg.hidenName}（倍率${cfg.hidenMult}倍）`;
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
