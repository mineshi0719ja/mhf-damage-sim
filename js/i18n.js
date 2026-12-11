(function() {
  const STORAGE_KEY = 'mhf_sim_lang';
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'ja';

  const DICT_EXACT = {
    // Step 3 Finish (Ferias Standard)
    "※MV＝モーション値": "※MV = Motion Value",
    "※MV=モーション値": "※MV = Motion Value",
    "スキル": "Skills",
    "アイテム・旋律": "Items / Melodies",
    "武器固有": "Weapon Unique",
    "見切り": "Crit Eye",
    "見切り+1": "Crit Eye +1",
    "見切り+2": "Crit Eye +2",
    "見切り+3": "Crit Eye +3",
    "見切り+4": "Crit Eye +4",
    "見切り+5": "Crit Eye +5",
    "適応撃": "Adaptation",
    "適応撃+1": "Adaptation +1",
    "適応撃+2": "Adaptation +2",
    "餓狼": "Starving Wolf",
    "餓狼+1": "Starving Wolf +1",
    "餓狼+2": "Starving Wolf +2",
    '💬 フィードバック': '💬 Feedback',
    "痛撃": "Weakness Exploit",
    '段階1': 'Stage 1',
    '段階2': 'Stage 2',
    '段階3': 'Stage 3',
    '3段階': 'Stage 3',
    '累積半分目安': 'Half Stack (Est.)',
    '反射+3＋強化': 'Reflect +3 + Up',
    '反射+3+強化': 'Reflect +3 + Up',
    "モーション強化シジル": "Motion Boost Sigil",
    "氷界創生": "Frost Aura",
    "氷界創生強化": "Frost Aura Up",
    "反射": "Reflect",
    "反射+1": "Reflect +1",
    "反射+2": "Reflect +2",
    "反射+3": "Reflect +3",
    "刹那の守り【大】": "Moment of Guard (L)",
    "状態異常強化": "Status Attack Up",
    "劇物取扱皆伝": "Drug Knowledge",
    "支援": "Assistance",
    "絆": "Bond",
    "一匹狼": "Lone Wolf",
    "属性攻撃強化": "Elemental Attack Up",
    "火属性【大】": "Fire Atk (L)",
    "水属性【大】": "Water Atk (L)",
    "雷属性【大】": "Thunder Atk (L)",
    "氷属性【大】": "Ice Atk (L)",
    "龍属性【大】": "Dragon Atk (L)",
    "属性特効": "Elemental Exploit",
    "フィーチャー武器": "Feature Weapon",
    '3. スキル・火力補正': '3. Skills & Damage Modifiers',
    '※MV=モーション値': '*MV = Motion Value',
    '基本スキル': 'Basic Skills',
    '秘伝書・極征': 'Hiden / Conquest',
    'シジル・剣晶': 'Sigils / Crystals',
    '剛撃': 'Strong Attack',
    '剛撃+1': 'Strong Attack +1',
    '剛撃+2': 'Strong Attack +2',
    '剛撃+3': 'Strong Attack +3',
    '剛撃+4': 'Strong Attack +4',
    '剛撃+5': 'Strong Attack +5',
    '剛撃+6': 'Strong Attack +6',
    '一閃': 'Issen',
    '一閃+1': 'Issen +1',
    '一閃+2': 'Issen +2',
    '一閃+3': 'Issen +3',
    '底力 / 血気活性': 'Adrenaline / Bloodlust',
    '血気活性': 'Bloodlust',
    '血気活性【強化】': 'Bloodlust [Enhanced]',
    '火事場力+1': 'Adrenaline +1',
    '火事場力+2': 'Adrenaline +2',
    '心配性': 'Worrywart',
    '閃転': 'Critical Conversion',
    '閃転強化+1': 'Crit Conv Up +1',
    '閃転強化+2': 'Crit Conv Up +2',
    '不退ノ構': 'Determination',
    '秘伝スキル': 'Hiden Skill',
    '闘覇': 'Combat Supremacy',
    '剣術+2': 'Swordsmanship +2',
    'スタイル（型）': 'Weapon Style',
    '地ノ型': 'Earth Style',
    '天ノ型': 'Heaven Style',
    '嵐ノ型': 'Storm Style',
    '極ノ型': 'Extreme Style',
    '猛進': 'Rush',
    '1段階': 'Stage 1',
    '2段階': 'Stage 2',
    '【強化】3段階': '[Enhanced] Stage 3',
    '雌伏': 'Fortification',
    '1回': '1 Guard',
    '3回': '3 Guards',
    '5回': '5 Guards',
    '最大': 'Max',
    '【強化】最大': '[Enhanced] Max',
    '幕無': 'Ceaseless',
    '巧撃': 'Assault',
    '強化+1': 'Enhanced +1',
    '強化+2': 'Enhanced +2',
    '獅子奮迅': 'Furious',
    '吸血': 'Vampirism',
    '纏雷': 'Thunder Clad',
    '消費特効': 'Consumption Slayer',
    '一点突破': 'Point Breakthrough',
    '変撃': 'Status Assault',
    '無属性強化': 'Non-Elemental Boost',
    "強化レベル（進化 / G級）": "Upgrade Level (Evo / G-Rank)",
    "属性・状態異常なし": "No Element / Status",
    "2. 武器性能・切れ味": "2. Weapon Stats & Sharpness",
    "切れ味 (上:通常 / 下:+1)": "Sharpness (Top: Base / Bot: +1)",
    "切れ味（上:通常 / 下:+1）": "Sharpness (Top: Base / Bot: +1)",
    "計算切れ味": "Active Sharpness",
    "表示攻撃力": "Display Attack",
    "属性・状態異常なし": "No Element / Status",
    "空色": "Sky Blue",
    "紫": "Purple",
    "白": "White",
    "青": "Blue",
    "緑": "Green",
    "黄": "Yellow",
    "橙": "Orange",
    "赤": "Red",
    '1. 武器選択': '1. Weapon Setup',
    '1. 武器設定': '1. Weapon Setup',
    '武器種': 'Weapon Type',
    '▼ 3軸フィルタ（種類・リーチ・入手区分）': '▼ 3-Axis Filter (Type / Reach / Source)',
    '▲ 3軸フィルタ（種類・リーチ・入手区分）': '▲ 3-Axis Filter (Type / Reach / Source)',
    '種類': 'Weapon Category',
    'リーチ（複数選択可）': 'Reach (Multi-select)',
    '入手区分（複数選択可）': 'Source / Obtain Method (Multi-select)',
    '並び順': 'Sort By',
    '武器倍率順': 'True Raw (Desc)',
    '属性値順': 'Element Value (Desc)',
    '状態異常値順': 'Status Value (Desc)',
    '名前順': 'Name (A-Z)',
    '登録順': 'Default Order',
    '会心付倍率順': 'Effective Raw w/ Crit (Desc)',
    '武器名検索（部分一致）': 'Search Weapon Name',
    '属性': 'Element',
    '状態異常': 'Status',
    'すべて': 'All',
    '前へ': 'Prev',
    '次へ': 'Next',
    'カスタム入力中': 'Custom Input Active',
    '直接入力（カスタム）': 'Direct Input (Custom)',
    '2. 武器性能・斬れ味': '2. Weapon Stats & Sharpness',
    '斬れ味（手動・直接入力用）': 'Sharpness (Manual / Custom)',
    '斬れ味レベル+1': 'Sharpness +1',
    '空色': 'Sky Blue',
    '紫': 'Purple',
    '白': 'White',
    '青': 'Blue',
    '緑': 'Green',
    '黄': 'Yellow',
    '橙': 'Orange',
    '赤': 'Red',
    '武器倍率': 'True Raw',
    '会心率(%)': 'Affinity (%)',
    '属性種別': 'Element Type',
    '属性値': 'Element Value',
    '状態異常種別': 'Status Type',
    '状態異常値': 'Status Value',
    '有効武器倍率:': 'Effective True Raw:',
    '有効武器倍率': 'Effective True Raw',
    '合計会心率:': 'Total Affinity:',
    '合計会心率': 'Total Affinity',
    '会心ダメージ倍率:': 'Crit Multiplier:',
    '会心ダメージ倍率': 'Crit Multiplier',
    'なし': 'None',
    '火': 'Fire',
    '水': 'Water',
    '雷': 'Thunder',
    '龍': 'Dragon',
    '氷': 'Ice',
    '毒': 'Poison',
    '麻痺': 'Paralysis',
    '睡眠': 'Sleep',
    '爆破': 'Blast'
  };

  const PLACEHOLDER_DICT = {
    '例: ガラティーン': 'e.g. Galatine'
  };

  function normText(str) {
    return String(str || '').replace(/\s+/g, ' ').trim();
  }


  function translateInlineLabels(lang) {
    const scope = document.querySelector('.panel') || document.body;
    scope.querySelectorAll('label.inline-check, h2').forEach(el => {
      el.childNodes.forEach(node => {
        if (node.nodeType === 3) {
          const trimmed = normText(node.nodeValue);
          if (!trimmed) return;
          if (!node._jaOrig && DICT_EXACT[trimmed]) {
            node._jaOrig = trimmed;
          }
          if (node._jaOrig) {
            const replacement = lang === 'en' ? DICT_EXACT[node._jaOrig] : node._jaOrig;
            node.nodeValue = node.nodeValue.replace(trimmed, replacement);
          }
        }
      });
    });
  }

  function translateLeafElements(lang) {
    const scope = document.querySelector('.panel') || document.body;
    const candidates = scope.querySelectorAll('h1, h2, h3, label, button, span, option, div, p');
    candidates.forEach(el => {
      if (el.id === 'lang-toggle-btn') return;
      if (el.children.length > 0) return;

      const raw = el.textContent;
      const trimmed = normText(raw);
      if (!trimmed) return;

if (!el.dataset.jaOrig) {
        if (DICT_EXACT[trimmed] || /^該当武器:\s*\d+件$/.test(trimmed) || /^リーチ[:：]\s*.+$/.test(trimmed) || /^(空色|紫|白|青|緑|黄|橙|赤)\s*[\(（][0-9.]+[\)）]$/.test(trimmed)) {
          el.dataset.jaOrig = trimmed;
        }
      } else if (trimmed !== el.dataset.jaOrig && DICT_EXACT[trimmed]) {
        el.dataset.jaOrig = trimmed;
      }

      const jaBase = el.dataset.jaOrig;
      if (!jaBase) return;

      if (lang === 'en') {
        const countMatch = jaBase.match(/^該当武器:\s*(\d+)件$/);
        const reachMatch = jaBase.match(/^リーチ[:：]\s*(.+)$/);
        const sharpMatch = jaBase.match(/^(空色|紫|白|青|緑|黄|橙|赤)\s*[\(（]([0-9.]+)[\)）]$/);
        if (countMatch) {
          el.textContent = 'Matching Weapons: ' + countMatch[1];
        } else if (reachMatch) {
          const rMap = { '特': 'Special', '極短': 'Very Short', '短': 'Short', '中': 'Medium', '長': 'Long', '極長': 'Very Long', '-': '-' };
          const rVal = reachMatch[1].trim();
          el.textContent = 'Reach: ' + (rMap[rVal] || rVal);
        } else if (sharpMatch) {
          const sMap = { '空色': 'Sky Blue', '紫': 'Purple', '白': 'White', '青': 'Blue', '緑': 'Green', '黄': 'Yellow', '橙': 'Orange', '赤': 'Red' };
          el.textContent = (sMap[sharpMatch[1]] || sharpMatch[1]) + ' (' + sharpMatch[2] + ')';
        } else if (DICT_EXACT[jaBase]) {
          el.textContent = DICT_EXACT[jaBase];
        }
      } else {
        el.textContent = jaBase;
      }
    });

    document.querySelectorAll('input[placeholder]').forEach(inp => {
      const ph = normText(inp.getAttribute('placeholder'));
      if (!inp.dataset.jaPh && PLACEHOLDER_DICT[ph]) {
        inp.dataset.jaPh = ph;
      }
      if (inp.dataset.jaPh) {
        inp.setAttribute('placeholder', lang === 'en' ? PLACEHOLDER_DICT[inp.dataset.jaPh] : inp.dataset.jaPh);
      }
    });
  }

  function updateToggleBtn() {
    const btn = document.getElementById('lang-toggle-btn');
    if (btn) {
      btn.textContent = currentLang === 'en' ? '🌐 EN / JP' : '🌐 JP / EN';
    }
  }

  
  const REACH_MAP = {
    '特': 'Special',
    '極短': 'Ultra Short',
    '短': 'Short',
    '中': 'Medium',
    '長': 'Long',
    '極長': 'Extra Long'
  };

  function translateDynamicStats(lang) {
    const reachEl = document.getElementById('weapon-reach-display') || Array.from(document.querySelectorAll('span, div')).find(el => el.children.length === 0 && /^リーチ[：:]/.test(normText(el.textContent)));
    if (reachEl) {
      const cur = normText(reachEl.textContent);
      if (!reachEl.dataset.jaReach && /^リーチ[：:]/.test(cur)) {
        reachEl.dataset.jaReach = cur;
      } else if (/^リーチ[：:]/.test(cur)) {
        reachEl.dataset.jaReach = cur;
      }
      const jaR = reachEl.dataset.jaReach;
      if (jaR) {
        if (lang === 'en') {
          const val = jaR.replace(/^リーチ[：:]\s*/, '');
          reachEl.textContent = 'Reach: ' + (REACH_MAP[val] || val);
        } else {
          reachEl.textContent = jaR;
        }
      }
    }

    const lvlSel = document.getElementById('weapon-level-select');
    if (lvlSel) {
      Array.from(lvlSel.options).forEach(opt => {
        const cur = normText(opt.textContent);
        if (/^Lv\.\d+\s*\(倍率:/.test(cur)) {
          opt.dataset.jaOpt = cur;
        }
        const jaO = opt.dataset.jaOpt;
        if (jaO) {
          if (lang === 'en') {
            opt.textContent = jaO.replace('倍率:', 'Raw:').replace('会心:', 'Aff:');
          } else {
            opt.textContent = jaO;
          }
        }
      });
    }

    const subEl = document.getElementById('weapon-sub-info') || Array.from(document.querySelectorAll('p, div, span')).find(el => el.children.length === 0 && /^(属性・状態異常なし|属性値:|状態異常値:|No Element \/ Status|Element:|Status:)/.test(normText(el.textContent)));
    if (subEl) {
      const cur = normText(subEl.textContent);
      if (/^(属性・状態異常なし|属性値:|状態異常値:)/.test(cur)) {
        subEl.dataset.jaSub = cur;
      }
      const jaS = subEl.dataset.jaSub;
      if (jaS) {
        if (lang === 'en') {
          if (jaS === '属性・状態異常なし') {
            subEl.textContent = 'No Element / Status';
          } else {
            subEl.textContent = jaS
              .replace(/属性値:/g, 'Element:')
              .replace(/状態異常値:/g, 'Status:')
              .replace(/\(表示:/g, '(Display:')
              .replace(/火/g, 'Fire')
              .replace(/水/g, 'Water')
              .replace(/雷/g, 'Thunder')
              .replace(/龍/g, 'Dragon')
              .replace(/氷/g, 'Ice')
              .replace(/毒/g, 'Poison')
              .replace(/麻痺/g, 'Paralysis')
              .replace(/睡眠/g, 'Sleep')
              .replace(/爆破/g, 'Blast');
          }
        } else {
          subEl.textContent = jaS;
        }
      }
    }
  }

  function applyLanguage(lang) {
    currentLang = (lang === 'en') ? 'en' : 'ja';
    localStorage.setItem(STORAGE_KEY, currentLang);
    translateLeafElements(currentLang);
    translateInlineLabels(currentLang);
    translateDynamicStats(currentLang);
    updateToggleBtn();
  }

  function injectToggleButton() {
    if (document.getElementById('lang-toggle-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'lang-toggle-btn';
    btn.type = 'button';
    btn.style.cssText = 'display:inline-flex; align-items:center; gap:5px; padding:6px 12px; font-size:0.82rem; font-weight:600; color:#e2e8f0; background:#1e293b; border:1px solid #334155; border-radius:6px; cursor:pointer; box-shadow:0 2px 6px rgba(0,0,0,0.35); white-space:nowrap;';
    btn.addEventListener('click', () => {
      applyLanguage(currentLang === 'en' ? 'ja' : 'en');
    });
    

    updateToggleBtn();
  }

  window.mhfApplyLanguage = () => applyLanguage(currentLang);

  document.addEventListener('click', (e) => {
    const toggleBtn = e.target && e.target.closest('#weapon-filter-toggle');
    if (toggleBtn) {
      setTimeout(() => applyLanguage(currentLang), 0);
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectToggleButton();
    setTimeout(() => applyLanguage(currentLang), 150);
  });

  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    injectToggleButton();
    setTimeout(() => applyLanguage(currentLang), 150);
  }

  if (!window.__i18nWeaponSelectHooked) {
    window.__i18nWeaponSelectHooked = true;
    document.addEventListener('change', function(e) {
      if (e.target && (e.target.id === 'weapon-select' || e.target.id === 'weapon-type' || e.target.id === 'weapon-level-select')) {
        setTimeout(function() {
          applyLanguage(currentLang);
        }, 0);
      }
    });
  }

})();


(function() {
  if (window.__i18nStep2DynamicHooked) return;
  window.__i18nStep2DynamicHooked = true;

  const REACH_MAP = {
    '極短': 'Very Short',
    '短': 'Short',
    '中': 'Medium',
    '長': 'Long',
    '極長': 'Extra Long',
    '特': 'Special'
  };

  function translateStep2Dynamic() {
    const lang = localStorage.getItem('mhf_sim_lang') || 'ja';
    if (lang !== 'en') return;

    const reachEl = document.getElementById('weapon-reach');
    if (reachEl) {
      const txt = (reachEl.textContent || '').trim();
      const m = txt.match(/^リーチ[：:]\s*(.+)$/);
      if (m) {
        const rEn = REACH_MAP[m[1].trim()] || m[1].trim();
        reachEl.textContent = 'Reach: ' + rEn;
      }
    }

    document.querySelectorAll('select option, .w-stats').forEach(el => {
      const t = el.textContent || '';
      if (t.includes('倍率:') || t.includes('会心:')) {
        el.textContent = t
          .replace(/倍率:/g, 'Raw:')
          .replace(/会心:/g, 'Aff:')
          .replace(/\/ 属:/g, '/ Ele:')
          .replace(/\/ 火:/g, '/ Fire:')
          .replace(/\/ 水:/g, '/ Water:')
          .replace(/\/ 雷:/g, '/ Thunder:')
          .replace(/\/ 龍:/g, '/ Dragon:')
          .replace(/\/ 氷:/g, '/ Ice:');
      }
    });

    document.querySelectorAll('.sharpness-box div, .sharpness-box p, .sharpness-box span').forEach(el => {
      if (el.children.length === 0) {
        const t = (el.textContent || '').trim();
        if (t === '属性・状態異常なし') {
          el.textContent = 'No Element / Status';
        } else if (t.startsWith('属性値:') || t.startsWith('属性:') || t.startsWith('状態異常:')) {
          el.textContent = t
            .replace(/属性値:/g, 'Element:')
            .replace(/属性:/g, 'Element:')
            .replace(/状態異常:/g, 'Status:')
            .replace(/実質属性値/g, 'Effective Element');
        }
      }
    });
  }

  window.mhfTranslateStep2Dynamic = translateStep2Dynamic;

  const origApply = window.mhfApplyLanguage;
  window.mhfApplyLanguage = function() {
    if (typeof origApply === 'function') origApply();
    translateStep2Dynamic();
  };

  let currentLang = localStorage.getItem('mhf_sim_lang') || 'ja';

  function translateText(str) {
    if (!str || currentLang === 'ja') return str;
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
      const rMap = {
        '極短': 'Extra Short',
        '短': 'Short',
        '中': 'Medium',
        '長': 'Long',
        '極長': 'Extra Long',
        '特': 'Special'
      };
      const val = mReach[1].trim();
      return str.replace(trimmed, 'Reach: ' + (rMap[val] || val));
    }

    const mLv = trimmed.match(/^Lv\.(\d+)\s*\(倍率:(\d+)\s*\/\s*会心:([+-]?\d+)%\)$/);
    if (mLv) {
      return str.replace(trimmed, 'Lv.' + mLv[1] + ' (Raw:' + mLv[2] + ' / Aff:' + mLv[3] + '%)');
    }

    return str;
  }

  function applyDynamicHooks() {
    const reachEl = document.getElementById('weapon-reach');
    if (reachEl) {
      if (!reachEl.dataset.jaOrig) {
        reachEl.dataset.jaOrig = reachEl.textContent;
      } else if (reachEl.textContent.indexOf('リーチ') !== -1) {
        reachEl.dataset.jaOrig = reachEl.textContent;
      }
      reachEl.textContent = currentLang === 'en' ? translateText(reachEl.dataset.jaOrig) : reachEl.dataset.jaOrig;
    }

    const toggleLabel = document.getElementById('weapon-filter-toggle-label');
    if (toggleLabel) {
      const t = toggleLabel.textContent.trim();
      if (t.indexOf('3軸フィルタ') !== -1) {
        toggleLabel.dataset.jaOrig = toggleLabel.textContent;
      }
      if (toggleLabel.dataset.jaOrig) {
        toggleLabel.textContent = currentLang === 'en' ? translateText(toggleLabel.dataset.jaOrig) : toggleLabel.dataset.jaOrig;
      }
    }
  }

  function applyLanguage() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const p = n.parentElement;
      if (!p) continue;
      const tag = p.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') continue;
      if (p.closest('#weapon-list') || p.closest('#dps-matrix-body')) continue;
      nodes.push(n);
    }

    nodes.forEach(function (node) {
      if (!node._jaOrig) {
        node._jaOrig = node.nodeValue;
      } else if (currentLang === 'en' && node.nodeValue !== node._jaOrig && node.nodeValue !== translateText(node._jaOrig)) {
        node._jaOrig = node.nodeValue;
      }

      if (currentLang === 'en') {
        const nextVal = translateText(node._jaOrig);
        if (node.nodeValue !== nextVal) {
          node.nodeValue = nextVal;
        }
      } else {
        if (node.nodeValue !== node._jaOrig) {
          node.nodeValue = node._jaOrig;
        }
      }
    });

    document.querySelectorAll('input[placeholder]').forEach(function (inp) {
      if (!inp.dataset.jaPlaceholder) {
        inp.dataset.jaPlaceholder = inp.placeholder;
      }
      inp.placeholder = currentLang === 'en' ? translateText(inp.dataset.jaPlaceholder) : inp.dataset.jaPlaceholder;
    });

    applyDynamicHooks();

    const btn = document.getElementById('i18n-lang-toggle');
    if (btn) {
      btn.textContent = currentLang === 'en' ? '🌐 EN / JP' : '🌐 JP / EN';
    }
  }

  function initHeaderButtons() {
    const container = document.getElementById('header-top-actions');
    const btn = document.getElementById('i18n-lang-toggle');
    if (container && btn && btn.parentElement !== container) {
      container.appendChild(btn);
    }
    if (btn && !btn.dataset.i18nBound) {
      btn.dataset.i18nBound = '1';
      btn.addEventListener('click', function () {
        currentLang = currentLang === 'ja' ? 'en' : 'ja';
        localStorage.setItem('mhf_sim_lang', currentLang);
        applyLanguage();
      });
    }
  }

  document.addEventListener('change', function () {
    if (currentLang === 'en') {
      setTimeout(applyLanguage, 30);
    }
  });

  document.addEventListener('click', function (e) {
    if (e.target && (e.target.closest('#weapon-list') || e.target.closest('#weapon-filter-toggle'))) {
      setTimeout(applyDynamicHooks, 30);
      if (currentLang === 'en') {
        setTimeout(applyLanguage, 40);
      }
    }
  });

  window.addEventListener('DOMContentLoaded', function () {
    initHeaderButtons();
    setTimeout(function () {
      initHeaderButtons();
      applyLanguage();
    }, 150);
  });
})();
