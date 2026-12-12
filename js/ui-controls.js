// js/ui-controls.js - タブ切り替え、排他制御、武器検索・フィルタリング、G級/進化Lv選択、モンスター連動UI等の制御関数群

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
    const enLabel = window.tMonster ? window.tMonster(label) : label;
    entry.searchText = `${label} ${enLabel} ${[...entry.conditions].join(' ')}`.toLocaleLowerCase();
    monsters.set(key, entry);
  });

  const isEnMon = window.isEntityEn && window.isEntityEn();
  const labelCounts = new Map();
  monsters.forEach(entry => {
    labelCounts.set(entry.label, (labelCounts.get(entry.label) || 0) + 1);
  });
  const options = [...monsters.entries()]
    .filter(([, entry]) => entry.searchText.includes(search))
    .map(([key, entry]) => {
      const page = String(entry.sourcePage || '').replace(/\.htm$/i, '');
      const dispBase = window.tMonster ? window.tMonster(entry.label) : entry.label;
      const altTag = isEnMon ? 'Variant' : '別個体';
      const label = labelCounts.get(entry.label) > 1
        ? `${dispBase} (${page || altTag})`
        : dispBase;
      return [key, label];
    })
    .sort((a, b) => a[1].localeCompare(b[1], isEnMon ? 'en' : 'ja'));
  select.replaceChildren(new Option(isEnMon ? 'Select Monster' : 'モンスターを選択', ''));
  options.forEach(([key, label]) => select.add(new Option(label, key)));
  if (options.some(([key]) => key === previous)) {
    select.value = previous;
  } else {
    select.value = '';
    setMonsterDefenseRate('');
  }
}

function getMonsterKey(monster) {
  return String(monster.monsterId || JSON.stringify([monster.name, monster.state || '']));
}

function setMonsterDefenseRate(monsterKey) {
  const defenseInput = document.getElementById('defense-rate');
  const preset = document.getElementById('defense-rate-preset');
  if (!defenseInput) return;
  if (!monsterKey) {
    defenseInput.value = '1.00';
    if (preset) {
      preset.querySelector('optgroup[data-monster-quests]')?.remove();
      preset.value = '1.00';
    }
    selectedMonsterQuest = null;
    return;
  }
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
  const ulGroup = document.createElement('optgroup');
  ulGroup.label = 'アンリミテッドモード（UL）目安';
  const optUl20 = new Option('ULクエスト目安 (0.20)', '0.20');
  optUl20.dataset.rate = '0.20';
  const optUl15 = new Option('UL古龍目安 (0.15)', '0.15');
  optUl15.dataset.rate = '0.15';
  ulGroup.appendChild(optUl20);
  ulGroup.appendChild(optUl15);
  preset.appendChild(ulGroup);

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
    else if (['炎', '雷極', '光', '天翔', '熾凍', '黒焔', '奏', '闇', '風', '響', '紅魔', '灼零', '皇鳴'].includes(label)) {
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
    const isEnNow = (document.documentElement.lang === 'en') || (window.isEntityEn && window.isEntityEn());
    const dispEleLabel = isEnNow ? (eleEnMap[label] || label) : label;
    badges.push(`<span class="attr-badge ${cls}">${icon}${dispEleLabel}:${eleVal}</span>`);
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
    const isEnStNow = (document.documentElement.lang === 'en') || (window.isEntityEn && window.isEntityEn());
    const dispStLabel = isEnStNow ? (stEnMap[sLabel] || sLabel) : sLabel;
    badges.push(`<span class="attr-badge ${sCls}">${sIcon}${dispStLabel}:${stVal}</span>`);
  }

  return badges.join('');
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

// 武器の入手区分判定ヘルパー
function matchWeaponOrigin(w, selectedOrigins) {
  if (!selectedOrigins || selectedOrigins.length === 0) return true;
  const originField = String(w.origin || '').trim();
  const descField = `${w.desc || ''} ${w.description || ''} ${w.flavor || ''} ${w.sourceLabel || ''}`;
  const textToSearch = `${originField} ${descField}`;

  const originMapping = {
    '猟団': ['猟団'],
    '祭': ['祭', '狩人祭'],
    '狩衛戦': ['狩衛戦', '迎撃'],
    'パローネ': ['パローネ', '大航祭'],
    '韋駄天': ['韋駄天'],
    'イベント': ['イベント'],
    'カフェ': ['カフェ', 'ネカフェ'],
    'ガチャ': ['ガチャ', 'くじ'],
    'キット': ['キット'],
    'パッケ': ['パッケ'],
    '特典': ['特典', 'シリアル']
  };

  const allSpecialKeywords = Object.values(originMapping).flat();

  return selectedOrigins.some(orig => {
    if (orig === '通常') {
      return !allSpecialKeywords.some(kw => textToSearch.includes(kw));
    }
    const keywords = originMapping[orig] || [orig];
    return keywords.some(kw => textToSearch.includes(kw));
  });
}

// 武器のリーチ判定ヘルパー
function matchWeaponReach(w, selectedReaches) {
  if (!selectedReaches || selectedReaches.length === 0) return true;
  const rawDesc = `${w.desc || ''} ${w.description || ''} ${w.flavor || ''}`;
  const descMatch = rawDesc.match(/リーチ[：:]\s*(特殊|極短|極長|特|短|中|長)/);
  let reach = (w.reach || (descMatch ? descMatch[1] : '') || '中').trim();
  if (reach === '特殊') reach = '特';
  return selectedReaches.includes(reach);
}

// 武器の種類（カテゴリ）判定ヘルパー
function matchWeaponCategoryFilter(w, categoryFilter) {
  if (!categoryFilter) return true;
  const cat = detectWeaponCategory(w);
  return cat === categoryFilter;
}

// フィルタ状態の更新とUIバッジ・解除ボタン表示の制御
function updateWeaponFilterStateUI() {
  const categoryFilter = document.getElementById('weapon-category-filter')?.value || '';
  const selectedReaches = Array.from(document.querySelectorAll('[data-filter-reach].active')).map(btn => btn.dataset.filterReach);
  const selectedOrigins = Array.from(document.querySelectorAll('[data-filter-origin].active')).map(btn => btn.dataset.filterOrigin);

  let activeCount = 0;
  if (categoryFilter) activeCount++;
  activeCount += selectedReaches.length;
  activeCount += selectedOrigins.length;

  const badgeArea = document.getElementById('weapon-filter-badge-area');
  const toggleLabel = document.getElementById('weapon-filter-toggle-label');

  if (badgeArea) {
    badgeArea.innerHTML = '';
    if (activeCount > 0) {
      const countBadge = document.createElement('span');
      countBadge.className = 'weapon-filter-badge';
      countBadge.textContent = `絞り込み中: ${activeCount}件`;
      badgeArea.appendChild(countBadge);

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'weapon-filter-reset-btn';
      resetBtn.textContent = '解除';
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        resetWeaponFilters();
      });
      badgeArea.appendChild(resetBtn);
    }
  }

  if (toggleLabel) {
    const isExpanded = document.getElementById('weapon-filter-panel')?.style.display !== 'none';
    const arrow = isExpanded ? '▲' : '▼';
    toggleLabel.textContent = activeCount > 0
      ? `${arrow} 3軸フィルタ（種類・リーチ・入手区分） [有効: ${activeCount}]`
      : `${arrow} 3軸フィルタ（種類・リーチ・入手区分）`;
  }
}

function resetWeaponFilters() {
  const catSelect = document.getElementById('weapon-category-filter');
  if (catSelect) catSelect.value = '';
  document.querySelectorAll('.weapon-filter-chip.active').forEach(btn => btn.classList.remove('active'));
  currentPage = 1;
  populateWeaponList();
  updateWeaponFilterStateUI();
}


function populateWeaponList() {
  const type = document.getElementById('weapon-type')?.value || 'sns';
  const sortMode = document.getElementById('weapon-sort')?.value || 'raw-desc';
  const searchQuery = (document.getElementById('weapon-search')?.value || '').trim().toLowerCase();
  const eleFilter = document.getElementById('weapon-element-filter')?.value || '';
  const statusFilter = document.getElementById('weapon-status-filter')?.value || '';

  const categoryFilter = document.getElementById('weapon-category-filter')?.value || '';
  const selectedReaches = Array.from(document.querySelectorAll('[data-filter-reach].active')).map(btn => btn.dataset.filterReach);
  const selectedOrigins = Array.from(document.querySelectorAll('[data-filter-origin].active')).map(btn => btn.dataset.filterOrigin);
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
    if (searchQuery && !variants.some(w => ((w.name || '') + ' ' + (window.tWeapon ? window.tWeapon(w) : '')).toLowerCase().includes(searchQuery))) return false;
    if (eleFilter && !variants.some(w => getWeaponElementType(w) === eleFilter)) return false;
    if (statusFilter && !variants.some(w => getWeaponStatusType(w) === statusFilter)) return false;
    if (categoryFilter && !matchWeaponCategoryFilter(entry, categoryFilter)) return false;
    if (selectedReaches.length > 0 && !variants.some(w => matchWeaponReach(w, selectedReaches))) return false;
    if (selectedOrigins.length > 0 && !variants.some(w => matchWeaponOrigin(w, selectedOrigins))) return false;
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
    btn.innerHTML = `<span class="w-name">${escapeHtml(window.tWeapon ? window.tWeapon(w, true) : (w.displayName || w.name))}</span><span class="w-meta"><span class="w-stats">${escapeHtml(subText)}</span>${badgeHtml}</span>`;
    btn.addEventListener('click', () => selectWeapon(w));
    container.appendChild(btn);
  });

  requestAnimationFrame(() => {
    container.scrollTop = 0;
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

function selectCustomWeapon(shouldCalculate = true) {
  currentSelectedWeapon = null;
  selectedWeaponEntryId = null;
  const lvGroup = document.getElementById('weapon-level-group');
  if (lvGroup) lvGroup.style.display = "none";

  const rawInput = document.getElementById('weapon-raw');
  const affInput = document.getElementById('weapon-affinity');
  const eleInput = document.getElementById('weapon-ele');
  const eleTypeSelect = document.getElementById('weapon-ele-type');
  const statusTypeSelect = document.getElementById('weapon-status-type');
  const statusInput = document.getElementById('weapon-status');

  if (rawInput) rawInput.value = 0;
  if (affInput) affInput.value = 0;
  if (eleInput) eleInput.value = 0;
  if (eleTypeSelect) eleTypeSelect.value = '';
  if (statusTypeSelect) statusTypeSelect.value = '';
  if (statusInput) statusInput.value = 0;

  const infoEl = document.getElementById('selected-weapon-info');
  if (infoEl) infoEl.textContent = "カスタム入力中";
  const detailCard = document.getElementById('weapon-detail-card');
  if (detailCard) {
    detailCard.innerHTML = '';
    detailCard.style.display = 'none';
  }
  renderSharpnessGauges(DEFAULT_GAUGE_DATA);
  document.querySelectorAll('.weapon-list-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.entryId === 'custom');
  });
  if (shouldCalculate) calculate();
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
    modes.forEach(mode => modeSelect.add(new Option(window.tMode ? window.tMode(mode.label) : mode.label, mode.id)));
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

function detectWeaponCategory(w) {
  if (!w) return '';
  if (isInoriWeaponData(w)) return '祈歌武器';
  const name = w.name || '';
  const desc = `${w.desc || ''} ${w.description || ''} ${w.flavor || ''}`;
  const variantsStr = JSON.stringify(w._levelVariants || w.levels || '');
  const level = getWeaponLevel(w);
  const rawCat = (w.category || '').trim();

  if (rawCat === '辿異進化') return '辿異進化武器';
  if (rawCat === 'G級進化') return 'G級進化武器';
  if (rawCat === '進化') return '進化武器';
  if (/【(玲瓏|燦然|絢爛|煌然)】/.test(name) || level === 100 || /Lv\.?\s*100/i.test(variantsStr)) {
    if (/^極/.test(name) || /辿異/.test(name) || rawCat === '辿異') {
      return '辿異進化武器';
    }
    return 'G級進化武器';
  }
  if (/[GＧ]級技巧|[GＧ]技/.test(desc) || /^[GＧ]技/.test(rawCat) || /[GＧ]級技巧/.test(rawCat)) {
    return 'G級技巧武器';
  }
  if (rawCat) {
    if (rawCat === '天廊' && (level === 50 || /Lv\.?\s*50/i.test(variantsStr) || (w._levelVariants && w._levelVariants.length > 0))) {
      return 'G級武器';
    }
    const normalizedRawCat = rawCat.includes('武器') ? rawCat : `${rawCat}武器`;
    if (['剛種武器', '天嵐武器', '烈種武器', '覇種武器', '始種武器', '辿異武器', '遷悠武器', 'G級武器', 'G級技巧武器', '辿異進化武器', 'G級進化武器', '進化武器', '通常武器'].includes(normalizedRawCat)) {
      return normalizedRawCat;
    }
  }

  if (/烈種/.test(name) || /烈種/.test(desc) || /烈種/.test(rawCat)) return '烈種武器';
  if (/覇種/.test(name) || /覇種/.test(desc) || /覇種/.test(rawCat)) return '覇種武器';
  if (/天嵐/.test(name) || /天嵐/.test(desc) || /天嵐/.test(rawCat)) return '天嵐武器';
  if (/剛種/.test(name) || /剛種/.test(desc) || /剛種/.test(rawCat)) return '剛種武器';
  if (/始種/.test(name) || /始種/.test(desc) || /始種/.test(rawCat)) return '始種武器';
  if (/遷悠/.test(name) || /遷悠/.test(desc) || /遷悠/.test(rawCat)) return '遷悠武器';

  if (/GR(200|400|600|800)/i.test(variantsStr) || /辿異/.test(name)) {
    return '辿異武器';
  }
  if (level === 50 || /Lv\.?\s*50/i.test(variantsStr) || (w._levelVariants && w._levelVariants.length > 0)) {
    return 'G級武器';
  }
  return '通常武器';
}

function isInoriWeaponData(w) {
  if (!w) return false;
  const blob = [
    w.name, w.desc, w.description, w.flavor,
    ...(Array.isArray(w._levelVariants) ? w._levelVariants.map(v => `${v.name || ''} ${v.desc || ''}`) : [])
  ].join(' ');
  return /祈歌武器/.test(blob);
}

function isOriginOrSimilarWeapon(w) {
  if (document.getElementById('skill-inori-weapon')?.checked) return true;
  const cat = detectWeaponCategory(w);
  return /(?:始種|烈種|覇種|天嵐)/.test(cat);
}

function getCategoryBadgeStyle(category) {
  if (category === '祈歌武器') {
    return 'background: rgba(245, 158, 11, 0.22); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.55); font-weight: 700;';
  }
  if (category.includes('辿異')) {
    return 'background: rgba(14, 165, 233, 0.22); color: #38bdf8; border: 1px solid rgba(14, 165, 233, 0.5); font-weight: 700;';
  }
  if (category.includes('進化')) {
    return 'background: rgba(245, 158, 11, 0.22); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.5); font-weight: 700;';
  }
  if (category === '烈種武器') {
    return 'background: rgba(239, 68, 68, 0.25); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.6); font-weight: 700;';
  }
  if (category === '覇種武器') {
    return 'background: rgba(185, 28, 28, 0.25); color: #fca5a5; border: 1px solid rgba(185, 28, 28, 0.6); font-weight: 700;';
  }
  if (category === '天嵐武器') {
    return 'background: rgba(99, 102, 241, 0.25); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.6); font-weight: 700;';
  }
  if (category === '剛種武器') {
    return 'background: rgba(217, 119, 6, 0.25); color: #fbbf24; border: 1px solid rgba(217, 119, 6, 0.6); font-weight: 700;';
  }
  if (category.includes('始種')) {
    return 'background: rgba(225, 29, 72, 0.22); color: #fda4af; border: 1px solid rgba(225, 29, 72, 0.5); font-weight: 700;';
  }
  if (category.includes('遷悠')) {
    return 'background: rgba(16, 185, 129, 0.22); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.5); font-weight: 700;';
  }
  if (category.includes('G級')) {
    return 'background: rgba(168, 85, 247, 0.22); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.5); font-weight: 700;';
  }
  return 'background: rgba(148, 163, 184, 0.2); color: #e2e8f0; border: 1px solid rgba(148, 163, 184, 0.4); font-weight: 600;';
}

function syncInoriWeaponCheckboxState(w) {
  const inoriCb = document.getElementById('skill-inori-weapon');
  if (!inoriCb) return;
  const allowed = isInoriWeaponData(w);
  if (!allowed) {
    if (inoriCb.checked) {
      inoriCb.checked = false;
      inoriCb.dispatchEvent(new Event('change'));
    }
    inoriCb.disabled = true;
  } else {
    inoriCb.disabled = false;
  }
}

function applyWeaponLevelData(w) {
  syncInoriWeaponCheckboxState(w);
  document.getElementById('weapon-raw').value = w.raw ?? 500;
  document.getElementById('weapon-affinity').value = w.affinity ?? 0;
  document.getElementById('weapon-ele').value = w.ele ?? (w.elements?.[0]?.value || 0);

  const eleTypeSelect = document.getElementById('weapon-ele-type');
  if (eleTypeSelect) {
    const eleType = w.eleType || w.elements?.[0]?.type || '';
    eleTypeSelect.value = eleType;
  }

  const statusTypeSelect = document.getElementById('weapon-status-type');
  const statusInput = document.getElementById('weapon-status');
  if (statusTypeSelect && statusInput) {
    const stType = w.statusType || w.statuses?.[0]?.type || '';
    const stVal = w.status || w.statuses?.[0]?.value || 0;
    statusTypeSelect.value = stType;
    statusInput.value = stVal;
  }

  const infoEl = document.getElementById('selected-weapon-info');
  if (infoEl) {
    const level = getWeaponLevel(w);
    const lvText = level > 0 ? ` (Lv.${level})` : '';
    const baseDisp = window.tWeapon ? window.tWeapon(w, true) : getWeaponBaseName(w.name);
    infoEl.textContent = (window.isEntityEn && window.isEntityEn()) ? `Selected: ${baseDisp}${lvText}` : `選択中: ${baseDisp}${lvText}`;
  }

  const detailCard = document.getElementById('weapon-detail-card');
  if (detailCard) {
    const pillStyle = 'background: rgba(255, 255, 255, 0.08); color: #e2e8f0; border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 4px; padding: 1px 6px; font-size: 11px; line-height: 1.4; white-space: nowrap;';
    const badges = [];
    const category = detectWeaponCategory(w);
    if (category) {
      badges.push(`<span style="${getCategoryBadgeStyle(category)} border-radius: 4px; padding: 1px 7px; font-size: 11px; line-height: 1.4; white-space: nowrap;">${escapeHtml(category)}</span>`);
    }
    const rareVal = w.rare || w.rarity;
    if (rareVal) {
      badges.push(`<span style="${pillStyle}">${(window.isEntityEn && window.isEntityEn()) ? "Rare" : "レア"}:${escapeHtml(String(rareVal))}</span>`);
    }
    if (w.gsr || w.gr) {
      badges.push(`<span style="${pillStyle}">GSR:${escapeHtml(String(w.gsr || w.gr))}</span>`);
    }
    if (w.slots !== undefined || w.slot !== undefined) {
      const slotNum = Number(w.slots ?? w.slot);
      const safeCount = isInoriWeaponData(w) ? 3 : (Number.isFinite(slotNum) ? Math.max(0, Math.min(3, slotNum)) : 3);

      if (category.includes('辿異') || category.includes('遷悠')) {
        const makeFusionIcon = (colorStyle) => `<span style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:12px;height:12px;margin:0 0.5px;${colorStyle}"><span style="font-size:12px;line-height:1;">〇</span><span style="position:absolute;font-size:7px;line-height:1;top:50%;left:50%;transform:translate(-50%,-50%);">◇</span></span>`;
        const emptyIcon = '<span style="display:inline-block;width:11px;text-align:center;">－</span>';
        const isZenniEvo = category.includes('辿異');

        let slotHtml = '';
        for (let i = 0; i < 3; i++) {
          if (i < safeCount) {
            const color = (isZenniEvo && i === 0) ? 'color:#f87171;' : '';
            slotHtml += makeFusionIcon(color);
          } else {
            slotHtml += emptyIcon;
          }
        }

        const zenniStyle = 'display:inline-flex;align-items:center;background:rgba(14,165,233,0.15);color:#7dd3fc;border:1px solid rgba(14,165,233,0.45);border-radius:4px;padding:1px 6px;font-size:11px;line-height:1.4;white-space:nowrap;';
        badges.push(`<span style="${zenniStyle}">${(window.isEntityEn && window.isEntityEn()) ? "Slots" : "スロ"}:${slotHtml}</span>`);
      } else {
        const isSigil = /(?:G級|進化|祈歌)/.test(category);
        const activeChar = isSigil ? '◇' : '◯';
        const labelPrefix = isSigil ? 'シジル' : 'スロ';
        const slotStr = activeChar.repeat(safeCount) + '－'.repeat(3 - safeCount);
        badges.push(`<span style="${pillStyle}">${labelPrefix}:${escapeHtml(slotStr)}</span>`);
      }
    }

    const level = getWeaponLevel(w);
    if (level > 0) {
      badges.push(`<span style="${pillStyle}">Lv:${level}</span>`);
    }

    const originArmorVal = Number(document.getElementById('skill-origin-armor')?.value || 0);
    if ((originArmorVal > 0 && isOriginOrSimilarWeapon(w)) || document.getElementById('skill-inori-weapon')?.checked) {
      badges.push('<span style="background: rgba(14, 165, 233, 0.22); color: #38bdf8; border: 1px solid rgba(14, 165, 233, 0.5); border-radius: 4px; padding: 1px 7px; font-size: 11px; line-height: 1.4; white-space: nowrap; font-weight: 700;">切れ味ランクUP</span>');
    }

    const mainDesc = (w.desc || w.description || w.flavor || '').trim();
    const baseDesc = ((w._levelVariants && w._levelVariants[0] && w._levelVariants[0].desc) || '').trim();
    let rawDesc = (baseDesc && !mainDesc.includes(baseDesc) && /辿異|≪|→|←/.test(baseDesc))
      ? `${mainDesc} ${baseDesc}`.trim()
      : (mainDesc || baseDesc);
    rawDesc = rawDesc.replace(/≪祈歌武器≫\s*/g, '').trim();
  const reachMatch = rawDesc.match(/リーチ[：:]\s*(極短|短|中|長|極長)/);
    if (reachMatch) {
      const _rMap = {"極短":"Very Short","短":"Short","中":"Medium","長":"Long","極長":"Extreme Long","特":"Special"};
      const _rVal1 = (window.isEntityEn && window.isEntityEn()) ? (_rMap[reachMatch[1]] || reachMatch[1]) : reachMatch[1];
      badges.push(`<span style="${pillStyle}">${(window.isEntityEn && window.isEntityEn()) ? "Reach" : "リーチ"}:${escapeHtml(_rVal1)}</span>`);
      rawDesc = rawDesc.replace(reachMatch[0], '').trim();
    } else if (w.reach) {
      const _rMap2 = {"極短":"Very Short","短":"Short","中":"Medium","長":"Long","極長":"Extreme Long","特":"Special"};
      const _rVal2 = (window.isEntityEn && window.isEntityEn()) ? (_rMap2[String(w.reach)] || String(w.reach)) : String(w.reach);
      badges.push(`<span style="${pillStyle}">${(window.isEntityEn && window.isEntityEn()) ? "Reach" : "リーチ"}:${escapeHtml(_rVal2)}</span>`);
    }

    let skillLine = '';
    let flavorLine = '';

    const zenniMatch = rawDesc.match(/(辿異[：:][^\s≪＜<+0-9]+(?:\+\d)?)\d*(?:GSR|GR)?/);
    if (zenniMatch) {
      skillLine = `≪${escapeHtml(zenniMatch[1])}≫`;
      rawDesc = rawDesc.replace(zenniMatch[0], '').trim();
    }

    const skillSet = new Set();
    if (skillLine) {
      const cleanSkill = skillLine.replace(/^[≪&laquo;＜]|[≫&raquo;＞]$/g, '').trim();
      const isPureCategory = /^(?:(?:剛種|天嵐|烈種|覇種|始種|辿異|進化|遷悠|[GＧ]級)武器|(?:剛種|天嵐|烈種|覇種|始種|辿異|遷悠|[GＧ]級)|[GＧ]級技巧)$/.test(cleanSkill);
      if (!isPureCategory) {
        skillSet.add(skillLine);
      }
    }
    const bracketMatches = [...rawDesc.matchAll(/(?:≪|&laquo;|＜)([^≫&raquo;＞]+)(?:≫|&raquo;|＞)/g)];
    bracketMatches.forEach(m => {
      const inner = m[1].trim();
      const isPureCategory = /^(?:(?:剛種|天嵐|烈種|覇種|始種|辿異|進化|遷悠|[GＧ]級)武器|(?:剛種|天嵐|烈種|覇種|始種|辿異|遷悠|[GＧ]級)|[GＧ]級技巧)$/.test(inner);
      if (!isPureCategory) {
        skillSet.add(`≪${escapeHtml(inner)}≫`);
        rawDesc = rawDesc.replace(m[0], '').trim();
      } else {
        rawDesc = rawDesc.replace(m[0], '').trim();
      }
    });
    skillLine = [...skillSet].join(' ');

    if (!skillLine && category === '辿異進化武器') {
      skillLine = '≪辿異：スキル枠拡張+1≫';
    }

    flavorLine = escapeHtml(rawDesc)
      .replace(/\s*(?:火|水|雷|氷|龍|炎|雷極|光|天翔|熾凍|黒焔|奏|闇|風|響|紅魔|灼零|皇鳴|毒|麻痺|睡眠|爆破)\s*\d+\s*$/, '')
      .replace(/\s*\d*(?:GSR|GR)\s*$/, '')
      .replace(/(?:\s*[^\s→←]+x\d+)+\s*$/g, '')
      .replace(/\s*→\s*/g, '<br>→')
      .replace(/^<br>/, '');

    detailCard.style.cssText = 'display: flex; flex-direction: column; gap: 5px; background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(148, 163, 184, 0.22); border-left: 3px solid #f59e0b; border-radius: 6px; padding: 7px 9px; margin-bottom: 6px; box-shadow: 0 2px 6px rgba(0,0,0,0.25);';

    let html = '';
    if (badges.length > 0) {
      html += `<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px;">${badges.join('')}</div>`;
    }
    if (skillLine) {
      const dispSkillLine = window.tSkillLineEn ? window.tSkillLineEn(skillLine) : skillLine;
    html += `<div style="color: #38bdf8; font-weight: 600; font-size: 11.5px; line-height: 1.35; letter-spacing: 0.02em;">${dispSkillLine}</div>`;
    }
    if (flavorLine && !(window.isEntityEn && window.isEntityEn())) {
      html += `<div style="color: #cbd5e1; font-size: 11px; line-height: 1.4;">${flavorLine}</div>`;
    }

    const treeData = w.tree || w._levelVariants?.[0]?.tree || currentSelectedWeapon?.tree;
    if (Array.isArray(treeData) && treeData.length > 0) {
      const trTreeItem = (item) => {
      if (!(window.isEntityEn && window.isEntityEn()) || !window.tWeaponNameByJa) return item;
      if (item.endsWith('←')) return window.tWeaponNameByJa(item.slice(0, -1).trim()) + '←';
      if (item.startsWith('→')) return '→' + window.tWeaponNameByJa(item.slice(1).trim());
      return item;
    };
    const sources = treeData.filter(item => item.endsWith('←')).map(trTreeItem);
    const destinations = treeData.filter(item => item.startsWith('→')).map(trTreeItem);
      if (sources.length > 0 || destinations.length > 0) {
        html += `<div style="border-top: 1px solid rgba(148, 163, 184, 0.16); padding-top: 4px; margin-top: 2px; display: flex; flex-direction: column; gap: 1px;">`;
        sources.forEach(src => {
          html += `<div style="color: #94a3b8; font-size: 10.5px; line-height: 1.3;">${escapeHtml(src)}</div>`;
        });
        destinations.forEach(dst => {
          html += `<div style="color: #6ee7b7; font-size: 10.5px; line-height: 1.3;">${escapeHtml(dst)}</div>`;
        });
        html += `</div>`;
      }
    }

    detailCard.innerHTML = html;
  }

  if (w.gauge) {
    renderSharpnessGauges({ reach: w.reach || "中", normal: w.gauge.normal, plus1: w.gauge.plus1 });
  } else {
    renderSharpnessGauges(DEFAULT_GAUGE_DATA);
  }
}

function getRankUpSegments(segments) {
  if (!segments || typeof SHARPNESS_KEYS_LIST === 'undefined') return segments;
  const shifted = {};
  SHARPNESS_KEYS_LIST.forEach((color, idx) => {
    const nextColor = SHARPNESS_KEYS_LIST[Math.min(idx + 1, SHARPNESS_KEYS_LIST.length - 1)];
    shifted[nextColor] = (shifted[nextColor] || 0) + (segments[color] || 0);
  });
  return shifted;
}

function renderSharpnessGauges(gaugeData) {
  currentGauge = gaugeData;
  const reachEl = document.getElementById('weapon-reach');
  if (reachEl) reachEl.textContent = `リーチ：${gaugeData.reach || "中"}`;

  const originArmorVal = Number(document.getElementById('skill-origin-armor')?.value || 0);
  const isRankUpActive = Boolean(document.getElementById('skill-inori-weapon')?.checked) || (originArmorVal > 0 && currentSelectedWeapon && isOriginOrSimilarWeapon(currentSelectedWeapon));

  const normalSegments = isRankUpActive ? getRankUpSegments(gaugeData.normal) : gaugeData.normal;
  const plus1Segments = isRankUpActive ? getRankUpSegments(gaugeData.plus1) : gaugeData.plus1;

  currentGauge = { ...gaugeData, normal: normalSegments, plus1: plus1Segments };

  drawSingleBar('gauge-normal', normalSegments);
  drawSingleBar('gauge-plus1', plus1Segments);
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
  if (!targetSegments || Object.keys(targetSegments).length === 0) {
    sharpEl.value = "1.50"; // デフォルト白 (1.50)
    return;
  }

  let bestColor = "white";
  SHARPNESS_KEYS_LIST.forEach(color => {
    if ((targetSegments[color] || 0) > 0) bestColor = color;
  });
  sharpEl.value = SHARPNESS_MULT_MAP[bestColor] || "1.50";
}

document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'skill-origin-armor' && currentSelectedWeapon) {
    applyWeaponLevelData(currentSelectedWeapon);
    if (typeof calculate === 'function') calculate();
  }
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#weapon-page-prev, #weapon-page-next')) {
    const wl = document.getElementById('weapon-list');
    if (wl) {
      wl.scrollTop = 0;
      if (wl.parentElement) wl.parentElement.scrollTop = 0;
    }
  }
});


window.updateZenithSigilUI = function() {
  const typeEl = document.getElementById('zenith-sigil-type');
  const valGroup = document.getElementById('zenith-sigil-val-group');
  const durGroup = document.getElementById('zenith-sigil-dur-group');
  const ctGroup = document.getElementById('zenith-sigil-ct-group');
  const areaWrap = document.getElementById('zenith-sigil-area-slots');
  const previewEl = document.getElementById('zenith-sigil-preview');
  if (!typeEl || !previewEl || typeof getZenithSigilEffect !== 'function') return;

  const info = getZenithSigilEffect();
  const isEn = window.isEntityEn && window.isEntityEn();

  if (valGroup) valGroup.style.display = info.isArea ? 'none' : '';
  if (durGroup) durGroup.style.display = info.isArea ? 'none' : '';
  if (ctGroup) ctGroup.style.display = info.isArea ? 'none' : '';
  if (areaWrap) areaWrap.style.display = info.isArea ? 'flex' : 'none';

  for (let i = 1; i <= 3; i++) {
    const sType = document.getElementById(`zenith-area-type-${i}`)?.value || 'none';
    const sValGrp = document.getElementById(`zenith-area-val-group-${i}`);
    if (sValGrp) sValGrp.style.display = (sType === 'none' || sType === 'area-status') ? 'none' : '';
  }

  let effectText = '';
  if (info.type === 'zenith-raw') {
    effectText = isEn ? `True Raw +${info.previewRawBonus}` : `武器倍率 +${info.previewRawBonus}`;
  } else if (info.type === 'zenith-ele') {
    effectText = isEn ? `Element ×${info.previewEleMult.toFixed(1)}` : `属性値 ${info.previewEleMult.toFixed(1)}倍`;
  } else if (info.isArea) {
    const parts = [];
    if (info.previewEleFlat > 0) parts.push(isEn ? `Display Elem +${info.previewEleFlat}` : `表示属性値 +${info.previewEleFlat}`);
    if (info.previewAffBonus > 0) parts.push(isEn ? `Affinity +${info.previewAffBonus}%` : `会心率 +${info.previewAffBonus}%`);
    if (info.previewStatusMult > 1) parts.push(isEn ? `Status ×1.5` : `状態異常 1.5倍`);
    if (info.previewStunBonus > 0) parts.push(isEn ? `Stun +${info.previewStunBonus}` : `スタン値 +${info.previewStunBonus}`);
    effectText = parts.length ? parts.join(' / ') : (isEn ? 'No active area slot' : '効果なし');
  }

  const timeText = info.isArea
    ? (isEn ? `Duration: 25s | CT: 120s (Fixed)` : `効果時間: 25秒 ｜ CT: 120秒（固定）`)
    : (isEn ? `Duration: ${info.durationSec}s | CT: ${info.cooldownSec}s` : `効果時間: ${info.durationSec}秒 ｜ CT: ${info.cooldownSec}秒`);

  const badge = info.active
    ? `<span style="color:#4ade80;font-weight:700;">${isEn ? '[ACTIVE]' : '【反映中】'}</span>`
    : `<span style="color:#94a3b8;">${isEn ? '[PREVIEW]' : '【プレビュー】'}</span>`;

  const cycle = info.durationSec + info.cooldownSec;
  const maxUses10m = 1 + Math.floor(Math.max(0, 600 - info.durationSec) / cycle);
  const uptimePct = Math.round((info.durationSec / cycle) * 100);
  const guideText = isEn ? `10m Est: ${maxUses10m} uses (${uptimePct}% uptime)` : `10分目安: 最大${maxUses10m}回（稼働率${uptimePct}%）`;
  previewEl.innerHTML = `${badge} <span>${effectText}</span> <span style="color:#64748b;">｜</span> <span style="color:#bae6fd;">${timeText}</span> <span style="color:#64748b;">｜</span> <span style="color:#fde68a;">${guideText}</span>`;
};

document.addEventListener('DOMContentLoaded', () => {
  ['zenith-sigil-active', 'zenith-sigil-type', 'zenith-sigil-val', 'zenith-sigil-dur', 'zenith-sigil-ct',
   'zenith-area-type-1', 'zenith-area-val-1', 'zenith-area-type-2', 'zenith-area-val-2', 'zenith-area-type-3', 'zenith-area-val-3'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => { window.updateZenithSigilUI(); if (typeof calculate === 'function') calculate(); });
    el.addEventListener('change', () => { window.updateZenithSigilUI(); if (typeof calculate === 'function') calculate(); });
  });
  window.updateZenithSigilUI();
});


document.addEventListener('DOMContentLoaded', () => {
  const inoriCb = document.getElementById('skill-inori-weapon');
  const fwCb = document.getElementById('skill-feature-weapon');
  const hidenCb = document.getElementById('skill-hiden');
  if (!inoriCb) return;
  syncInoriWeaponCheckboxState(typeof currentSelectedWeapon !== 'undefined' ? currentSelectedWeapon : null);
  let prevFw = false;
  let prevHiden = false;
  inoriCb.addEventListener('change', () => {
    if (inoriCb.checked) {
      if (fwCb) { prevFw = fwCb.checked; fwCb.checked = true; fwCb.disabled = true; }
      if (hidenCb) { prevHiden = hidenCb.checked; hidenCb.checked = true; hidenCb.disabled = true; }
    } else {
      if (fwCb) { fwCb.disabled = false; fwCb.checked = prevFw; }
      if (hidenCb) { hidenCb.disabled = false; hidenCb.checked = prevHiden; }
    }
    if (typeof currentSelectedWeapon !== 'undefined' && currentSelectedWeapon) {
      applyWeaponLevelData(currentSelectedWeapon);
    }
    if (typeof calculate === 'function') calculate();
  });
});
