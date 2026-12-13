const STORAGE_KEY = 'mhf_sim_skill_mysets_v1';
const TARGET_PANEL_IDS = ['panel-skills', 'panel-items', 'panel-extreme'];
function isEn() { return (window.isEntityEn && window.isEntityEn()) || localStorage.getItem('mhf_sim_lang_v1') === 'en'; }
function loadMysets() { try { const r = localStorage.getItem(STORAGE_KEY); const p = r ? JSON.parse(r) : {}; return p && typeof p === 'object' ? p : {}; } catch (_) { return {}; } }
function saveMysets(m) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(m)); } catch (e) {} }
function getControllableElements() {
  const els = [];
  document.querySelectorAll('.skill-panel').forEach((panel) => {
    panel.querySelectorAll('input[id], select[id]').forEach((el) => {
      if (el.type !== 'button' && el.type !== 'submit' && el.type !== 'hidden') els.push(el);
    });
  });
  return els;
}
function captureCurrentState() {
  const s = {};
  for (const el of getControllableElements()) s[el.id] = el.type === 'checkbox' ? Boolean(el.checked) : String(el.value ?? '');
  return s;
}
function applyState(state) {
  if (!state || typeof state !== 'object') return;
  const inoriCb = document.getElementById('skill-inori-weapon');
  if (inoriCb && inoriCb.checked && !state['skill-inori-weapon']) { inoriCb.checked = false; inoriCb.dispatchEvent(new Event('change')); }
  for (const el of getControllableElements()) {
    const has = Object.prototype.hasOwnProperty.call(state, el.id);
    if (el.type === 'checkbox') el.checked = has ? Boolean(state[el.id]) : Boolean(el.defaultChecked);
    else if (el.tagName === 'SELECT') { const v = has ? String(state[el.id]) : (el.options[0]?.value ?? ''); el.value = Array.from(el.options).some(o => o.value === v) ? v : (el.options[0]?.value ?? ''); }
    else el.value = has ? String(state[el.id]) : (el.defaultValue || '0');
  }
  // Dispatch change events across restored controls so dependent UI locks (Futai, Inori, Zenith sigils, etc.) sync automatically
  for (const el of getControllableElements()) {
    if (el.type === 'checkbox' || el.tagName === 'SELECT') {
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  if (typeof calculate === 'function') calculate();
}
function refreshMysetSelect(selectedName) {
  const sel = document.getElementById('skill-myset-select'), ow = document.getElementById('skill-myset-overwrite-btn'), del = document.getElementById('skill-myset-delete-btn');
  if (!sel) return;
  const mysets = loadMysets(), names = Object.keys(mysets), ph = isEn() ? '-- Select Myset --' : '-- マイセット選択 --';
  sel.innerHTML = `<option value="">${ph}</option>` + names.map(n => `<option value="${n.replace(/"/g, '&quot;')}">${n.replace(/</g, '&lt;')}</option>`).join('');
  sel.value = (selectedName && Object.prototype.hasOwnProperty.call(mysets, selectedName)) ? selectedName : '';
  const has = Boolean(sel.value);
  if (ow) ow.disabled = !has;
  if (del) del.disabled = !has;
}
function showMysetToast(msg) {
  const st = document.getElementById('skill-myset-status');
  if (!st) return;
  st.textContent = msg; clearTimeout(st._timer); st._timer = setTimeout(() => { st.textContent = ''; }, 2600);
}
document.addEventListener('DOMContentLoaded', () => {
  const sel = document.getElementById('skill-myset-select'), save = document.getElementById('skill-myset-save-btn'), ow = document.getElementById('skill-myset-overwrite-btn'), del = document.getElementById('skill-myset-delete-btn');
  if (!sel || !save) return;
  refreshMysetSelect('');
  sel.addEventListener('change', () => { const n = sel.value; if (ow) ow.disabled = !n; if (del) del.disabled = !n; if (!n) return; const m = loadMysets(); if (m[n]) { applyState(m[n]); showMysetToast(isEn() ? `Loaded: ${n}` : `読込完了: ${n}`); } });
  save.addEventListener('click', () => { const raw = window.prompt(isEn() ? 'Enter myset name:' : '登録するマイセット名を入力（スキル・アイテム旋律・秘伝書を一括保存）:', sel.value || (isEn() ? 'Myset 1' : 'マイセット1')); if (!raw || !raw.trim()) return; const n = raw.trim(), m = loadMysets(); if (Object.prototype.hasOwnProperty.call(m, n) && !window.confirm(isEn() ? `Overwrite "${n}"?` : `既存の「${n}」を上書きしますか？`)) return; m[n] = captureCurrentState(); saveMysets(m); refreshMysetSelect(n); showMysetToast(isEn() ? `Saved: ${n}` : `保存完了: ${n}`); });
  if (ow) ow.addEventListener('click', () => { const n = sel.value; if (!n) return; const m = loadMysets(); m[n] = captureCurrentState(); saveMysets(m); showMysetToast(isEn() ? `Updated: ${n}` : `上書保存: ${n}`); });
  if (del) del.addEventListener('click', () => { const n = sel.value; if (!n || !window.confirm(isEn() ? `Delete "${n}"?` : `「${n}」を削除しますか？`)) return; const m = loadMysets(); delete m[n]; saveMysets(m); refreshMysetSelect(''); showMysetToast(isEn() ? `Deleted: ${n}` : `削除完了: ${n}`); });
});
window.refreshSkillMysetI18n = () => { const s = document.getElementById('skill-myset-select'); refreshMysetSelect(s ? s.value : ''); };
