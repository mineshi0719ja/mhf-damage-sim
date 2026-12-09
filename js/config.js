const COMPOUND_ELEMENT_MAP = {
  "炎":   { "火": 0.7, "龍": 0.7 },
  "雷極": { "雷": 0.7, "龍": 0.7 },
  "光":   { "火": 0.7, "雷": 0.7 },
  "天翔": { "火": 0.3, "水": 1.0, "雷": 0.7 },
  "熾凍": { "火": 0.8, "氷": 0.8, "龍": 0.4 },
  "黒焔": { "火": 0.5, "龍": 1.5 },
  "奏":   { "水": 1.0, "氷": 1.0 },
  "闇":   { "氷": 0.8, "龍": 0.8 },
  "風":   { "雷": 0.8, "氷": 0.8 },
  "響":   { "水": 1.0, "龍": 1.0 },
  "紅魔": { "火": 1.5, "龍": 0.5 },
  "灼零": { "火": 1.25, "氷": 1.25 },
  "皇鳴": { "雷": 1.50, "龍": 0.50 }
};

const ELEMENT_TYPE_MAP = {
  "火": "fire",
  "水": "water",
  "雷": "thunder",
  "氷": "ice",
  "龍": "dragon"
};

const WEAPON_CONFIG = {
  sns:    { mult: 1.4, hidenName: "秘伝スキル", hidenMult: 1.3 },
  ds:     { mult: 1.4, hidenName: "秘伝スキル", hidenMult: 1.2 },
  gs:     { mult: 4.8, hidenName: "秘伝スキル", hidenMult: 1.2 },
  ls:     { mult: 4.8, hidenName: "秘伝スキル", hidenMult: 1.2 },
  hammer: { mult: 5.2, hidenName: "秘伝スキル", hidenMult: 1.2 },
  hh:     { mult: 5.2, hidenName: "秘伝スキル", hidenMult: 1.2 },
  lance:  { mult: 2.3, hidenName: "秘伝スキル", hidenMult: 1.2 },
  gl:     { mult: 2.3, hidenName: "秘伝スキル", hidenMult: 1.2 },
  saf:    { mult: 5.4, hidenName: "秘伝スキル", hidenMult: 1.2 },
  tonfa:  { mult: 1.8, hidenName: "秘伝スキル", hidenMult: 1.2 },
  ms:     { mult: 5.4, hidenName: "秘伝スキル", hidenMult: 1.2 },
  lbg:    { mult: 1.2, hidenName: "秘伝スキル", hidenMult: 1.3 },
  hbg:    { mult: 1.2, hidenName: "秘伝スキル", hidenMult: 1.3 },
  bow:    { mult: 1.2, hidenName: "秘伝スキル", hidenMult: 1.3 }
};

const WEAPON_GIMMICK_CONFIG = {
  gs: { midsectionMultiplier: 1.05 },
  ls: { affinityByGauge: { none: 1.0, white: 1.05, yellow: 1.10, red: 1.15 } },
  hh: { attackUp: { none: 1.0, small: 1.10, large: 1.15, stacked: 1.20 } },
  saf: { phial: { none: 1.0, strong: 1.20, element: 1.30 } },
  bow: { charge: { 1: 0.4, 2: 1.0, 3: 1.5 } }
};

const GUNNER_DISTANCE_MULTIPLIERS = {
  out: 1.0,
  critical: 1.5,
  enhanced: 1.7,
  sniper: 1.8
};

const GUNNER_AMMO_MULTIPLIERS = {
  none: 1.0,
  normal: 1.10,
  pierce: 1.10,
  spread: 1.30
};

const BOTTOM_SKILL_MULTIPLIERS = {
  none: 1.0,
  blood: 1.1,
  "blood-enhanced": 1.15,
  fire1: 1.3,
  fire2: 1.5,
  worry: 0.7
};

const SWORD_CRYSTAL_CONFIG = {
  none: null,
  "fire-1": { type: "火", value: 300 },
  "fire-2": { type: "火", value: 600 },
  "fire-3": { type: "火", value: 800 },
  "water-1": { type: "水", value: 300 },
  "water-2": { type: "水", value: 600 },
  "water-3": { type: "水", value: 800 },
  "thunder-1": { type: "雷", value: 300 },
  "thunder-2": { type: "雷", value: 600 },
  "thunder-3": { type: "雷", value: 800 },
  "ice-1": { type: "氷", value: 300 },
  "ice-2": { type: "氷", value: 600 },
  "ice-3": { type: "氷", value: 800 },
  "dragon-1": { type: "龍", value: 300 },
  "dragon-2": { type: "龍", value: 600 },
  "dragon-3": { type: "龍", value: 800 }
};

const SHARPNESS_KEYS = ["red", "orange", "yellow", "green", "blue", "white", "purple", "cyan"];

const SHARPNESS_MULT = {
  cyan: 1.80,
  purple: 1.60,
  white: 1.50,
  blue: 1.325,
  green: 1.125,
  yellow: 1.00,
  orange: 0.75,
  red: 0.50
};

const SHARPNESS_AFFINITY_BONUS = {
  1.80: 10,
  1.60: 10,
  1.50: 10,
  1.325: 5,
  1.125: 0,
  1.00: 0,
  0.75: 0,
  0.50: 0
};

const SHARPNESS_ELEMENT_MULT = {
  1.80: 1.25, // Cyan (空)
  1.60: 1.20, // Purple (紫)
  1.50: 1.125,// White (白)
  1.325: 1.0625, // Blue (青)
  1.125: 1.00, // Green (緑)
  1.00: 1.00, // Yellow
  0.75: 1.00, // Orange
  0.50: 1.00  // Red
};

const DEFAULT_GAUGE = {
  reach: "長",
  normal: { white: 12, purple: 63, cyan: 12 },
  plus1:  { white: 12, purple: 63, cyan: 25 }
};
