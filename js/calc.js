window.getZenithSigilEffect = function() {
  const active = Boolean(document.getElementById('zenith-sigil-active')?.checked);
  const type = document.getElementById('zenith-sigil-type')?.value || 'zenith-raw';
  const nVal = Math.min(15, Math.max(1, Math.floor(Number(document.getElementById('zenith-sigil-val')?.value) || 15)));
  const nDur = Math.min(15, Math.max(1, Math.floor(Number(document.getElementById('zenith-sigil-dur')?.value) || 15)));
  const nCt = Math.min(15, Math.max(1, Math.floor(Number(document.getElementById('zenith-sigil-ct')?.value) || 15)));
  const isArea = type === 'area-multi' || type.startsWith('area-');
  const durationSec = isArea ? 25 : (12 + 2 * nDur);
  const cooldownSec = isArea ? 120 : (365 - 15 * nCt);

  let rawBonus = 0;
  let eleMult = 1.0;
  let eleFlat = 0;
  let affBonus = 0;
  let statusMult = 1.0;
  let stunBonus = 0;
  const areaSlots = [];

  if (type === 'zenith-raw') {
    rawBonus = 30 + 20 * nVal;
  } else if (type === 'zenith-ele') {
    eleMult = Number((1.3 + 0.1 * nVal).toFixed(2));
  } else if (isArea) {
    for (let i = 1; i <= 3; i++) {
      const sType = document.getElementById(`zenith-area-type-${i}`)?.value || (i === 1 ? 'area-ele' : 'none');
      const sVal = Math.min(15, Math.max(1, Math.floor(Number(document.getElementById(`zenith-area-val-${i}`)?.value) || 15)));
      areaSlots.push({ slot: i, type: sType, n: sVal });
      if (sType === 'area-ele') eleFlat += 50 + 50 * sVal;
      else if (sType === 'area-aff') affBonus += 20 + 2 * sVal;
      else if (sType === 'area-status') statusMult = 1.5;
      else if (sType === 'area-stun') stunBonus += 10 + 2 * sVal;
    }
  }

  return {
    active,
    type,
    isArea,
    nVal,
    nDur,
    nCt,
    areaSlots,
    durationSec,
    cooldownSec,
    rawBonus: active ? rawBonus : 0,
    eleMult: active ? eleMult : 1.0,
    eleFlat: active ? eleFlat : 0,
    affBonus: active ? affBonus : 0,
    statusMult: active ? statusMult : 1.0,
    stunBonus: active ? stunBonus : 0,
    previewRawBonus: rawBonus,
    previewEleMult: eleMult,
    previewEleFlat: eleFlat,
    previewAffBonus: affBonus,
    previewStatusMult: statusMult,
    previewStunBonus: stunBonus,
  };
};

// ダメージ計算ロジック (Part 1)
function floorWithPrecision(value) {
  const epsilon = Number.EPSILON * Math.max(1, Math.abs(value)) * 4;
  return Math.floor(value + epsilon);
}

function getShiriagariBonus() {
  const mins = Number(document.getElementById('skill-shiriagari')?.value) || 0;
  if (!mins) return 0;
  const isAvg = Boolean(document.getElementById('skill-shiriagari-avg')?.checked);
  const instantMap = { 1: 20, 3: 50, 5: 80, 10: 130, 15: 180, 20: 200, 25: 200, 30: 200 };
  const avgMap = { 1: 0, 3: 13, 5: 28, 10: 54, 15: 79, 20: 104, 25: 123, 30: 136 };
  return isAvg ? (avgMap[mins] ?? 0) : (instantMap[mins] ?? 0);
}

function getWeaponStateForCalculation() {
  const type = document.getElementById('weapon-type')?.value || 'sns';
  const cfg = WEAPON_CONFIG[type] || WEAPON_CONFIG.sns;
  const isSns = type === 'sns';

  const readNumber = (id, fallback = 0) => {
    const value = Number(document.getElementById(id)?.value);
    return Number.isFinite(value) ? value : fallback;
  };
  const readClampedNumber = (id, min, max, fallback = min) =>
    Math.min(max, Math.max(min, readNumber(id, fallback)));
  const isChecked = id => Boolean(document.getElementById(id)?.checked);
  const baseRaw = readNumber('weapon-raw');
  const baseAff = readNumber('weapon-affinity');
  const sharpness = readNumber('weapon-sharpness', 1);
  const sharpnessAffinityBonus = SHARPNESS_AFFINITY_BONUS[sharpness] || 0;
  const issenLv = readNumber('skill-issen');
  const hasFutai = isChecked('skill-futai');
  const sentenLevel = readNumber('skill-senten');
  const hasSenten = sentenLevel > 0;
  const hasHiden = isChecked('skill-hiden');
  const isInoriWeapon = isChecked('skill-inori-weapon') && !document.getElementById('skill-inori-weapon')?.disabled;
  const strengthMode = document.getElementById('skill-kajiba')?.value || 'none';
  const bloodActive = strengthMode === 'blood' || strengthMode === 'blood-enhanced';
  const bloodMultiplier = 1.15;
  const adaptabilityActive = readNumber('skill-adaptability') > 0;
  const garouLevel = readNumber('skill-garou');
  const mukuLv = readNumber('skill-maku');
  const mmCapMode = document.getElementById('skill-mm-cap')?.value || '8000';
  const rawCapLimit = mmCapMode === 'unlimited'
    ? Infinity
    : (mmCapMode === '800' ? 800 : 8000);
  const baseElement = readNumber('weapon-ele');
  const currentWeapon = currentSelectedWeapon || {};
  const crystal = SWORD_CRYSTAL_CONFIG[document.getElementById('skill-sword-crystal')?.value] || null;
  const statusValues = [
    Number(currentWeapon.status),
    ...(Array.isArray(currentWeapon.statuses)
      ? currentWeapon.statuses.map(status => Number(status.value))
      : []),
    ...(Array.isArray(currentWeapon.additionalStatuses)
      ? currentWeapon.additionalStatuses.map(status => Number(status.value))
      : [])
  ].filter(Number.isFinite);
  const weaponStatusValue = Math.max(0, ...statusValues);
  const weaponHasElement = baseElement > 0
    || Number(currentWeapon.ele) > 0
    || (Array.isArray(currentWeapon.elements)
      && currentWeapon.elements.some(element => Number(element.value) > 0))
    || (Array.isArray(currentWeapon.additionalElements)
      && currentWeapon.additionalElements.some(element => Number(element.value) > 0));
  const weaponHasStatus = weaponStatusValue > 0;
  const henkaDamage = isChecked('skill-henka') && weaponHasStatus
    ? Math.floor(weaponStatusValue / 10)
    : 0;
  const noElementalActive = isChecked('skill-non-elemental')
    && ['sns', 'bow'].includes(type)
    && !weaponHasElement && !weaponHasStatus && !crystal;

  const issenAffMap = { 0: 0, 1: 5, 2: 10, 3: 20 };
  const issenCritMap = { 0: 1.25, 1: 1.35, 2: 1.40, 3: 1.50 };
  const makuAffMap = { 0: 0, 1: 35, 2: 50 };
  const makuCritMap = { 0: 0, 1: 0.10, 2: 0.15 };
  const garouCritMult = garouLevel >= 2 ? 1.35 : 1.25;
  const baseCritMult = Math.max(
    hasFutai ? 1.50 : (issenCritMap[issenLv] || 1.25),
    garouCritMult
  );
  const sigilWeaponBoost = readClampedNumber('sigil-weapon-boost', 0, 15, 0);
  const zenithSigil = getZenithSigilEffect();
  const critMult = baseCritMult + (makuCritMap[mukuLv] || 0);

  const shishifunjinLv = readNumber('skill-shishifunjin');
  const shishifunjinRawMap = { 0: 0, 1: 70, 2: 100, 3: 180 };
  const shishifunjinAffMap = { 0: 0, 1: 10, 2: 20, 3: 40 };
  const shishifunjinEleMap = { 0: 1.0, 1: 1.05, 2: 1.10, 3: 1.20 };
  const kyuketsuRaw = Number(document.getElementById('skill-kyuketsu')?.value || 0);
  const shouhiTokkouActive = isChecked('skill-shouhi-tokkou');
  const isMeleeWeapon = !['lbg', 'hbg', 'bow'].includes(type);
  const shouhiRawBonus = shouhiTokkouActive && isMeleeWeapon ? 100 : 0;
  if (shouhiTokkouActive && type === 'bow') {
    bowPhysicalMultiplier *= 1.7; // 弓ビン強化相当
  }

  const rawTotalAff = baseAff
    + sharpnessAffinityBonus
    + readNumber('skill-mikiri')
    + (issenAffMap[issenLv] || 0)
    + (hasSenten ? 30 : 0)
    + (hasFutai ? 100 : 0)
    + (garouLevel > 0 ? 50 : 0)
    + readClampedNumber('skill-hiden-aff', 0, 26, 26)
    + readNumber('sigil-aff') + sigilWeaponBoost + zenithSigil.affBonus
    + (makuAffMap[mukuLv] || 0)
    + (shishifunjinAffMap[shishifunjinLv] || 0);
  const overflowAffinity = Math.max(0, rawTotalAff - 100);
  const sentenWeaponAffinity = Math.max(0, baseAff);
  const sentenEnhancementLv = sentenLevel === 2 ? 1 : (sentenLevel === 3 ? 2 : 0);
  const sentenBonus = hasSenten
    ? Math.floor(overflowAffinity * 0.7)
      + Math.floor(5 * sentenEnhancementLv * Math.sqrt(sentenWeaponAffinity))
    : 0;
  let effectiveAff = Math.max(0, Math.min(100, rawTotalAff));

  const moshinRaw = readNumber('skill-moshin');
  const fushibuRaw = readNumber('skill-fushibu');
  const kougekiRaw = readNumber('skill-kougeki');
  const hasStatusWeapon = weaponHasStatus;
  const additiveRaw = baseRaw
    + readNumber('skill-gougeki')
    + (hasFutai ? 100 : 0)
    + readClampedNumber('skill-gsr-attack', 0, 100, 100)
    + readClampedNumber('skill-kyokusei', 0, 65)
    + readNumber('skill-g-rank-armor')
    + ((!currentSelectedWeapon || (typeof isOriginOrSimilarWeapon === 'function' && isOriginOrSimilarWeapon(currentSelectedWeapon))) ? readNumber('skill-origin-armor') : 0)
    + readNumber('sigil-raw') + sigilWeaponBoost + zenithSigil.rawBonus
    + sentenBonus
    + moshinRaw
    + fushibuRaw
    + kougekiRaw
    + (isChecked('skill-support-raw') ? 20 : 0)
    + (isChecked('skill-kizuna-raw') ? 5 : 0)
    + (isChecked('skill-one-wolf') ? 100 : 0)
    + (isChecked('item-attack-medicine') ? 100 : 0)
    + (isChecked('skill-hiden-kaigan') ? 150 : 0)
    + (isInoriWeapon ? 45 : 0)
    + getShiriagariBonus()
    + (isChecked('skill-sendo') ? 40 : 0)
    + (isChecked('item-charm-claw') ? 15 : 0)
    + Math.max(0, readNumber('item-meal-drug-raw'))
    + Math.max(0, readNumber('item-seed-pill'))
    + (isChecked('skill-theatrical-poison') && weaponStatusValue > 0 ? Math.max(1, Math.floor((weaponStatusValue / 10) * 0.25)) : 0)
    + (shishifunjinRawMap[shishifunjinLv] || 0)
    + kyuketsuRaw
    + shouhiRawBonus
    + (strengthMode === 'blood-enhanced' ? 100 : 0);
  let totalRaw = additiveRaw;
  if (isChecked('skill-touha')) totalRaw = floorWithPrecision(totalRaw * 1.2);
  if (hasHiden) totalRaw = floorWithPrecision(totalRaw * cfg.hidenMult);
  const strengthMultiplier = strengthMode === 'fire2' && type === 'bow'
    ? 1.3
    : (BOTTOM_SKILL_MULTIPLIERS[strengthMode] ?? 1);
  if (!bloodActive) totalRaw = floorWithPrecision(totalRaw * strengthMultiplier);
  if (isChecked('skill-abareuchi')) totalRaw = floorWithPrecision(totalRaw * 1.1);
  const bukiJutsuMult = readClampedNumber('item-buki-jutsu', 1, 2, 1.0);
  if (bukiJutsuMult > 1.0) totalRaw = floorWithPrecision(totalRaw * bukiJutsuMult);

  const modeId = document.getElementById('weapon-motion-mode')?.value || 'default';
  const safPhial = type === 'saf' ? (document.getElementById('saf-phial')?.value || 'none') : 'none';
  const safInSwordMode = modeId === 'sword' || modeId === 'light-sword';
  const safPhialCustomMultiplier = Math.max(0, readNumber('saf-phial-custom', 1));
  const safElementValue = type === 'saf' && safInSwordMode && safPhial === 'dragon'
    ? Math.max(0, readNumber('saf-element-value')) * safPhialCustomMultiplier
    : 0;
  const safStatusValue = type === 'saf' && safInSwordMode
    && ['paralysis', 'poison', 'blast'].includes(safPhial)
    ? Math.max(0, readNumber('saf-status-value')) * safPhialCustomMultiplier
    : 0;
  let weaponPhysicalMultiplier = 1;
  let weaponElementMultiplier = 1;
  let gunnerPhysicalMultiplier = 1;
  let bowPhysicalMultiplier = 1;
  let bowElementMultiplier = 1;
  let weaponSharpness = sharpness;
  let forceCritical = false;
  let gsCenterMultiplier = 1;
  let lanceHitZoneMode = 'motion';
  let lanceFinisherMultiplier = 1;
  let lanceStyleMultiplier = 1;
  let magneticSoftening = 0;
  let magneticMultiplier = 1;
  let tonfaGaugeStage = 0;
  let gunnerDistanceMultiplier = 1;
  let gunnerAmmoBoost = 'none';
  let rapidShotMultiplier = 1;
  let fixedHitDamage = 0;
  let fixedHitMultiplier = 1;
  let rapidShotCount = 1;

  const attackUp = document.getElementById('hh-attack-up')?.value || 'none';
  if (type === 'hh') {
    weaponPhysicalMultiplier *= WEAPON_GIMMICK_CONFIG.hh.attackUp[attackUp] || 1;
    if (isChecked('hh-element-up')) weaponElementMultiplier *= 1.1;
  }

  if (type === 'ds') {
    weaponPhysicalMultiplier *= Math.max(0, readNumber('ds-physical-multiplier', 1));
    weaponElementMultiplier *= Math.max(0, readNumber('ds-element-multiplier', 1));
    if (modeId.startsWith('true-kijin') && isChecked('ds-slip-active')) {
      weaponPhysicalMultiplier *= Math.max(0, readNumber('ds-slip-multiplier', 1));
    }
  } else if (type === 'ls') {
    const gauge = document.getElementById('ls-gauge-color')?.value || 'none';
    weaponPhysicalMultiplier *= WEAPON_GIMMICK_CONFIG.ls.affinityByGauge[gauge] || 1;
    if (isChecked('ls-secret-active')) {
      weaponPhysicalMultiplier *= Math.max(0, readNumber('ls-secret-multiplier', 1));
    }
  } else if (type === 'gl' && isChecked('gl-heat-active')) {
    forceCritical = true;
    weaponPhysicalMultiplier *= Math.max(0, readNumber('gl-heat-multiplier', 1));
    const sharpnessSteps = [0.5, 0.75, 1, 1.125, 1.325, 1.5, 1.6, 1.8];
    const currentStep = sharpnessSteps.findIndex(value => Math.abs(value - sharpness) < 0.0001);
    if (currentStep >= 0) weaponSharpness = sharpnessSteps[Math.min(currentStep + 1, sharpnessSteps.length - 1)];
  } else if (type === 'saf') {
    const phial = safPhial;
    const inSwordMode = safInSwordMode;
    const phialConfig = WEAPON_GIMMICK_CONFIG.saf.phial;
    if (inSwordMode && phial === 'strong') {
      weaponPhysicalMultiplier *= phialConfig.strong * safPhialCustomMultiplier;
    } else if (inSwordMode && phial === 'element') {
      weaponElementMultiplier *= phialConfig.element * safPhialCustomMultiplier;
    }
  } else if (type === 'tonfa') {
    tonfaGaugeStage = Math.max(0, Math.min(3, Math.floor(readNumber('tonfa-gauge-stage'))));
    weaponPhysicalMultiplier *= Math.max(0, readNumber(`tonfa-gauge-multiplier-${tonfaGaugeStage}`, 1));
  } else if (type === 'ms' && isChecked('ms-magnetic-active')) {
    magneticSoftening = Math.max(0, Math.min(100, readNumber('ms-magnetic-soften')));
    magneticMultiplier = Math.max(0, readNumber('ms-magnetic-multiplier', 1));
  } else if (type === 'lbg') {
    gunnerDistanceMultiplier = GUNNER_DISTANCE_MULTIPLIERS[document.getElementById('lbg-distance')?.value] || 1;
    gunnerAmmoBoost = document.getElementById('lbg-ammo-boost')?.value || 'none';
    if (isChecked('lbg-rapid-active')) {
      rapidShotCount = Math.max(1, Math.min(10, Math.floor(readNumber('lbg-rapid-count', 1))));
      rapidShotMultiplier = rapidShotCount * Math.max(0, readNumber('lbg-rapid-power', 1));
    }
    gunnerPhysicalMultiplier *= Math.max(0, readNumber('lbg-compression', 1));
    fixedHitDamage = Math.max(0, readNumber('lbg-fixed-damage'));
  } else if (type === 'hbg') {
    gunnerDistanceMultiplier = GUNNER_DISTANCE_MULTIPLIERS[document.getElementById('hbg-distance')?.value] || 1;
    gunnerAmmoBoost = document.getElementById('hbg-ammo-boost')?.value || 'none';
    gunnerPhysicalMultiplier *= Math.max(0, readNumber('hbg-compression', 1));
    gunnerPhysicalMultiplier *= Math.max(0, readNumber('hbg-gunslinger', 1));
    fixedHitDamage = Math.max(0, readNumber('hbg-fixed-damage'));
    fixedHitMultiplier = Math.max(0, readNumber('hbg-heat', 1));
  } else if (type === 'bow') {
    gunnerDistanceMultiplier = GUNNER_DISTANCE_MULTIPLIERS[document.getElementById('bow-distance')?.value] || 1;
    gunnerAmmoBoost = document.getElementById('bow-ammo-boost')?.value || 'none';
    const charge = readNumber('bow-charge-stage', 3);
    const chargeMultiplier = charge === 4
      ? readNumber('bow-charge4-multiplier', 1.5)
      : (WEAPON_GIMMICK_CONFIG.bow.charge[charge] || 1);
    bowPhysicalMultiplier *= chargeMultiplier;
    bowElementMultiplier *= Math.max(0, readNumber('bow-charge-element', 1));
    const coating = document.getElementById('bow-coating')?.value || 'none';
    if (coating === 'power') bowPhysicalMultiplier *= 1.5;
    else if (coating === 'power-g') bowPhysicalMultiplier *= 1.6;
    else if (coating === 'element') bowElementMultiplier *= 1.5;
  } else if (type === 'lance') {
    lanceHitZoneMode = document.getElementById('lance-hitzone-mode')?.value || 'motion';
    lanceFinisherMultiplier = Math.max(0, readNumber('lance-finisher-multiplier', 1));
    lanceStyleMultiplier = Math.max(0, readNumber('lance-style-multiplier', 1));
  } else if (type === 'gs' && isChecked('gs-center-hit')) {
    gsCenterMultiplier = WEAPON_GIMMICK_CONFIG.gs.midsectionMultiplier;
  }
  const featureActive = isChecked('skill-feature-weapon');
  if (featureActive) {
    if (type === 'sns' || type === 'saf') {
      weaponElementMultiplier *= 1.2;
    } else if (type === 'gs') {
      gsCenterMultiplier *= 1.1; // 溜め斬り威力1.1倍相当
    } else if (['gl', 'tonfa'].includes(type)) {
      fixedHitMultiplier *= 1.2;
    } else if (type === 'hbg') {
      fixedHitMultiplier *= 1.2; // 排熱等
    }
  }
  if (type === 'gl' && forceCritical) effectiveAff = 100;
  const uncappedRaw = floorWithPrecision(totalRaw * weaponPhysicalMultiplier);
  const mmCapWarning = Number.isFinite(rawCapLimit) && uncappedRaw > rawCapLimit
    ? uncappedRaw
    : null;
  totalRaw = Number.isFinite(rawCapLimit) ? Math.min(uncappedRaw, rawCapLimit) : uncappedRaw;

  const sigilElement = readNumber('sigil-ele') + sigilWeaponBoost * 10 + zenithSigil.eleFlat;
  const elementItemMultiplier = isChecked('item-element-potion') ? 1.1 : 1;
  const inoriBaseElement = baseElement * (isInoriWeapon ? 2 : 1);
  const totalEleDisplay = ((crystal ? crystal.value : safElementValue || inoriBaseElement) + sigilElement)
    * elementItemMultiplier * (shishifunjinEleMap[shishifunjinLv] || 1.0) * zenithSigil.eleMult;
  const customEleType = document.getElementById('weapon-ele-type')?.value;
  const customStatusType = document.getElementById('weapon-status-type')?.value;
  const customStatusVal = readNumber('weapon-status');

  const elementType = crystal?.type
    || (safElementValue > 0 ? '龍' : null)
    || (customEleType !== undefined && customEleType !== '' ? customEleType : null)
    || currentSelectedWeapon?.eleType
    || currentSelectedWeapon?.elements?.[0]?.type
    || '火';
  const hasElementUp = isChecked('skill-element-up');
  const elementLargeSkillControls = {
    '火': 'skill-element-fire-large',
    '水': 'skill-element-water-large',
    '雷': 'skill-element-thunder-large',
    '氷': 'skill-element-ice-large',
    '龍': 'skill-element-dragon-large'
  };
  const baseElementMultiplier = 1.0;
  const elementSkillMultiplierByType = Object.fromEntries(
    Object.entries(elementLargeSkillControls).map(([element, controlId]) => {
      const hasLargeSkill = isChecked(controlId);
      const multiplier = (hasElementUp && hasLargeSkill
        ? 1.3
        : (hasElementUp ? 1.1 : (hasLargeSkill ? 1.2 : 1))) * baseElementMultiplier;
      return [element, multiplier];
    })
  );
  const defenseInput = document.getElementById('defense-rate')?.value.trim() ?? '';
  const parsedDefRate = defenseInput === '' ? 1.0 : Number(defenseInput);
  const defRate = Number.isFinite(parsedDefRate) ? parsedDefRate : 1.0;
  const sigilMotionEnhanced = isChecked('skill-motion-sigil');

  const elementTypesList = ['火', '水', '雷', '氷', '龍'];
  const effectiveElements = {};
  elementTypesList.forEach(el => {
    let ratio = 0;
    const compound = COMPOUND_ELEMENT_MAP[elementType];
    if (compound) {
      ratio = compound[el] || 0;
    } else if (elementType === el) {
      ratio = 1.0;
    }
    const skillMult = elementSkillMultiplierByType[el] || 1.0;
    const val = Math.floor(totalEleDisplay * ratio * skillMult);
    if (val > 0) effectiveElements[el] = val;
  });

  const weaponStatuses = [
    { type: currentWeapon.statusType || '', value: currentWeapon.status || 0 },
    ...(Array.isArray(currentWeapon.statuses) ? currentWeapon.statuses : []),
    ...(Array.isArray(currentWeapon.additionalStatuses) ? currentWeapon.additionalStatuses : [])
  ];
  if (!weaponStatuses.length && (currentWeapon.statusType || currentWeapon.status > 0)) {
    weaponStatuses.push({ type: currentWeapon.statusType || '', value: currentWeapon.status || 0 });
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
  const statusValuesMap = new Map();
  if (customStatusType && customStatusVal > 0) {
    const type = canonicalStatus(customStatusType);
    statusValuesMap.set(type, customStatusVal);
  } else {
    weaponStatuses.forEach(status => {
      const type = canonicalStatus(status.type || status.statusType || status.status);
      if (!type) return;
      statusValuesMap.set(type, (statusValuesMap.get(type) || 0) + Math.max(0, Number(status.value) || 0));
    });
  }
  const sigilStatus = readNumber('sigil-status');
  const hasCrystal = Boolean(crystal && crystal.type && crystal.type !== 'none');
  const featureStatusMultiplier = (featureActive && (type === 'sns' || (type === 'saf' && safInSwordMode)) && !hasCrystal) ? 1.2 : 1;
  const statusUpMult = isChecked('skill-status-up') ? 1.125 : 1;
  const shishifunjinStatusMult = (shishifunjinEleMap[shishifunjinLv] || 1.0) * zenithSigil.statusMult;

  let statusType = null;
  let totalStatusDisplay = 0;
  for (const [stType, baseVal] of statusValuesMap.entries()) {
    if (['毒', '麻痺', '睡眠', '爆破'].includes(stType) && baseVal > 0) {
      const inoriBaseStatus = baseVal * (isInoriWeapon ? 2 : 1);
      const computed = Math.floor((inoriBaseStatus + sigilStatus) * statusUpMult * shishifunjinStatusMult * featureStatusMultiplier);
      if (computed > totalStatusDisplay) {
        statusType = stType;
        totalStatusDisplay = computed;
      }
    }
  }

  return {
    type, modeId, totalRaw, mmCapWarning,
    displayAttack: Math.round(totalRaw * cfg.mult), sharpness: weaponSharpness,
    critMult, effectiveAff, rawTotalAff, defRate, isSns,
    physicalMultiplier: (bloodActive ? bloodMultiplier : 1) * (noElementalActive ? 1.1 : 1),
    weaponElementMultiplier, elementSkillMultiplierByType,
    gunnerPhysicalMultiplier, bowPhysicalMultiplier, bowElementMultiplier,
    gsCenterMultiplier, lanceHitZoneMode,
    lanceFinisherMultiplier, lanceStyleMultiplier, magneticSoftening,
    magneticMultiplier, tonfaGaugeStage,
    gunnerDistanceMultiplier, gunnerAmmoBoost,
    rapidShotMultiplier, rapidShotCount, rapidFireActive: isChecked('lbg-rapid-active'),
    fixedHitDamage, fixedHitMultiplier, forceCritical, safPhial, safStatusValue,
    weakpointBonus: (isChecked('skill-itten-toppa') ? 5 : 0) + (hasFutai ? 5 : 0) + (isChecked('skill-tenrai') ? 5 : 0),
    weakpointSkillActive: isChecked('skill-weakpoint') && !hasFutai,
    elementWeakpointActive: isChecked('skill-element-weakpoint') && !hasFutai,
    hasFutai,
    adaptabilityActive,
    swordArtMultiplier: isChecked('skill-kenjutsu') && !['lbg', 'hbg', 'bow'].includes(type) ? 0.2 : 0,
    henkaDamage,
    elementType,
    sigilMotionEnhanced, totalEleDisplay, elementType, effectiveElements,
    statusType, totalStatusDisplay
  };
}

function getSkillStateForCalculation() {
  const currentWeapon = selectedWeaponEntry || weaponsData[0] || {};
  const elementsList = getWeaponElements(currentWeapon);
  const _zs = getZenithSigilEffect();
  const sigilEle = (Number(document.getElementById('sigil-ele')?.value) || 0) + readClampedNumber('sigil-weapon-boost', 0, 15, 0) * 10 + _zs.eleFlat;
  const eleDisplay = Number(document.getElementById('weapon-ele').value) || 0;
  const sharpness = Number(document.getElementById('weapon-sharpness').value) || 1.0;
  const eleSharpnessMult = SHARPNESS_ELEMENT_MULT[sharpness] || 1.0;
  const elementItemMultiplier = (document.getElementById('item-element-potion')?.checked ? 1.1 : 1) * _zs.eleMult;

  return { elementsList, sigilEle, eleDisplay, eleSharpnessMult, elementItemMultiplier };
}


function normalizeAttackType(hit) {
  const attackType = String(hit.attackType || hit.attr || hit.type || 'cut').toLowerCase();
  if (['impact', '打', 'blunt'].includes(attackType)) return 'impact';
  if (['shot', 'arrow', '弾', '矢', 'bullet'].includes(attackType)) return 'shot';
  if (['ignore', '肉質無視', 'true'].includes(attackType)) return 'ignore';
  return 'cut';
}

function getAttackHitzone(target, attackType) {
  if (attackType === 'ignore') return 100;

  const aliases = {
    cut: ['cut', 'slash', '斬', 'hitzonePhys'],
    impact: ['impact', 'hit', 'blunt', '打', 'hitzoneHit'],
    shot: ['shot', 'bullet', 'arrow', '弾', '矢', 'hitzoneShot']
  };
  const zones = target?.hitzones || {};
  for (const key of aliases[attackType] || aliases.cut) {
    const rawValue = target?.[key] ?? zones[key];
    if (rawValue === undefined || rawValue === null || rawValue === '') continue;
    const value = Number(rawValue);
    if (Number.isFinite(value) && value >= 0) return value;
  }

  const fallback = Number(target?.cut ?? target?.hitzonePhys);
  return Number.isFinite(fallback) && fallback >= 0 ? fallback : 0;
}

function getElementHitzoneForCalculation(target, elementType, fallback = 0) {
  const zones = target?.hitzones || target || {};
  const readZone = type => {
    const key = ELEMENT_TYPE_MAP[type];
    const value = Number(zones[key] ?? fallback);
    return Number.isFinite(value) ? value : fallback;
  };
  const compoundElements = COMPOUND_ELEMENT_MAP[elementType];
  if (compoundElements) {
    return Object.entries(compoundElements).reduce(
      (total, [element, ratio]) => total + readZone(element) * ratio,
      0
    );
  }
  return readZone(elementType);
}

function calculateHitDamage(hit, motion, weaponState, skillState, hitzoneData) {
  if (hit.mv === null || hit.unsupported) {
    return { finalNormal: 0, finalCrit: 0, expected: 0, unsupported: true };
  }

  const {
    type: weaponType, totalRaw, sharpness, critMult, effectiveAff, defRate, isSns,
    sigilMotionEnhanced, physicalMultiplier = 1, weakpointBonus = 0,
    weakpointSkillActive = false, adaptabilityActive = false, swordArtMultiplier = 0,
    elementWeakpointActive = false, weaponElementMultiplier = 1, hasFutai = false,
    bowElementMultiplier = 1,
  } = weaponState;
  const { defaultEleHit, hitzones } = hitzoneData;
  const attackType = normalizeAttackType(hit);

  let mvVal = hit.mv;
  if (sigilMotionEnhanced && hit.sigilBonus && hit.sigilBonus > 0) {
    mvVal = hit.sigilBonus;
  }

  let weaponCorrection = 1.0;
  if (isSns && attackType === 'cut') {
    weaponCorrection = 1.25;
  }

  const effectiveSharpness = attackType === 'shot'
    ? 1
    : (hit.sharpness === '白' ? 1.50 : sharpness);
  const physicalHitzoneType = attackType !== 'ignore' && adaptabilityActive
    ? 'best'
    : (weaponType === 'tonfa' && attackType !== 'ignore' ? 'impact' : attackType);
  const basePhysicalHit = physicalHitzoneType === 'best'
    ? Math.max(
      getAttackHitzone(hitzoneData, 'cut'),
      getAttackHitzone(hitzoneData, 'impact'),
      getAttackHitzone(hitzoneData, 'shot')
    )
    : getAttackHitzone(hitzoneData, physicalHitzoneType);
  const painBonus = weakpointSkillActive && basePhysicalHit >= 35 ? 5 : 0;
  const targetPhysHit = Math.min(100, basePhysicalHit
    + (attackType === 'ignore' ? 0 : weakpointBonus + painBonus));

  const rawNormal = totalRaw * (mvVal / 100) * effectiveSharpness * weaponCorrection
    * (targetPhysHit / 100) * physicalMultiplier * (1 + swordArtMultiplier);
  const rawCrit = rawNormal * (motion.critEligible === false || hit.critEligible === false ? 1 : critMult);

  let totalEleDmg = 0;
  if (attackType !== 'impact' && attackType !== 'ignore' && motion.eleMod > 0) {
    const {
        elementsList, sigilEle, eleDisplay, eleSharpnessMult,
        elementItemMultiplier = 1
    } = skillState;
    const eleMod = motion.eleMod;
    const bowElementScale = weaponType === 'bow' ? bowElementMultiplier : 1;

    if (elementsList.length > 0) {
      elementsList.forEach(el => {
        const elValue = (Number(el.value) + sigilEle) * elementItemMultiplier;
        const rawHitzone = getElementHitzoneForCalculation(hitzoneData, el.type, defaultEleHit);
        const hitzoneVal = Math.min(100, rawHitzone
          + (hasFutai || (elementWeakpointActive && rawHitzone >= 20) ? 5 : 0));
        totalEleDmg += (elValue / 10) * eleMod * (hitzoneVal / 100)
          * eleSharpnessMult * weaponElementMultiplier * bowElementScale
          * (weaponState.elementSkillMultiplierByType?.[el.type] || 1);
      });
    } else if (eleDisplay > 0 || sigilEle > 0) {
      const totalDispEle = (eleDisplay + sigilEle) * elementItemMultiplier;
      const trueEle = totalDispEle / 10;
      const elementType = weaponState.elementType || '火';
      const compoundElements = COMPOUND_ELEMENT_MAP[elementType];
      if (compoundElements) {
        totalEleDmg = Object.entries(compoundElements).reduce((sum, [element, ratio]) => {
          const baseZone = getElementHitzoneForCalculation(hitzoneData, element, defaultEleHit);
          const effectiveZone = Math.min(100, baseZone
            + (hasFutai || (elementWeakpointActive && baseZone >= 20) ? 5 : 0));
          const skillMult = weaponState.elementSkillMultiplierByType?.[element] || 1;
          return sum + (trueEle * ratio) * eleMod * (effectiveZone / 100)
            * eleSharpnessMult * weaponElementMultiplier * bowElementScale * skillMult;
        }, 0);
      } else {
        const rawHitzone = getElementHitzoneForCalculation(hitzoneData, elementType, defaultEleHit);
        const hitzoneVal = Math.min(100, rawHitzone
          + (hasFutai || (elementWeakpointActive && rawHitzone >= 20) ? 5 : 0));
        const elementSkillMultiplier = weaponState.elementSkillMultiplierByType?.[elementType] || 1;
        totalEleDmg = trueEle * eleMod * (hitzoneVal / 100) * eleSharpnessMult
          * weaponElementMultiplier * bowElementScale * elementSkillMultiplier;
      }
  }
  }
  const finalNormal = Math.max(1, floorWithPrecision((rawNormal + totalEleDmg) * defRate));
  const finalCrit = Math.max(1, floorWithPrecision((rawCrit + totalEleDmg) * defRate));
  const expected = (finalNormal * (100 - effectiveAff) + finalCrit * effectiveAff) / 100;

  return { finalNormal, finalCrit, expected };
}

function calculateMotionDamage(motion, weaponState, skillState, hitzoneData) {
  let sumNormal = 0;
  let sumCrit = 0;
  let sumExpected = 0;
  let hasUnsupportedHit = false;

  motion.hits.forEach(hit => {
    const d = calculateHitDamage(hit, motion, weaponState, skillState, hitzoneData);
    sumNormal += d.finalNormal;
    sumCrit += d.finalCrit;
    sumExpected += d.expected;
    hasUnsupportedHit ||= d.unsupported === true;
  });

  if (weaponState.henkaDamage > 0
    && motion.hits.some(hit => hit.mv !== null && !hit.unsupported)) {
    const statusDamage = Math.floor(weaponState.henkaDamage
      * (weaponState.defRate || 1));
    sumNormal += statusDamage;
    sumCrit += statusDamage;
    sumExpected += statusDamage;
  }

  return {
    normal: sumNormal,
    crit: sumCrit,
    expected: Math.round(sumExpected * 10) / 10,
    hasUnsupportedHit
  };
}

function calculateStatusEffectHits(resistance, buildupPerEffect, applicationCount = 4, isTheatricalPoison = false) {
  const initial = Number(resistance?.initial);
  const increase = Number(resistance?.increase);
  if (!Number.isFinite(initial) || initial <= 0 || !Number.isFinite(buildupPerEffect)
    || buildupPerEffect <= 0) {
    return [];
  }

  const parsedMaxCount = Number(resistance?.maxCount);
  const count = Number.isFinite(parsedMaxCount) && parsedMaxCount > 0
    ? Math.min(applicationCount, Math.floor(parsedMaxCount))
    : applicationCount;
  return Array.from({ length: count }, (_, index) => {
    const threshold = initial + (Number.isFinite(increase) ? increase * index : 0);
    const rawEffects = threshold / buildupPerEffect;
    const effects = isTheatricalPoison
      ? Math.ceil(rawEffects)
      : Math.ceil(rawEffects * 3);
    return {
      application: index + 1,
      threshold,
      effects
    };
  });
}
