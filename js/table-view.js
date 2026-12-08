// js/table-view.js - 計算結果のマトリクス表描画関数群
function getDisplayedHitzoneValue(rawValue, column, weaponState) {
  let bonus = 0;
  if (column.kind === 'physical') {
    bonus += weaponState.weakpointBonus;
    if (weaponState.weakpointSkillActive && rawValue >= 35) bonus += 5;
    if (weaponState.type === 'ms') bonus += weaponState.magneticSoftening;
  } else {
    if (weaponState.hasFutai || (weaponState.elementWeakpointActive && rawValue >= 20)) {
      bonus += 5;
    }
  }
  const effectiveValue = Math.min(100, rawValue + bonus);
  return { effectiveValue, adjustment: effectiveValue - rawValue };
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

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}
