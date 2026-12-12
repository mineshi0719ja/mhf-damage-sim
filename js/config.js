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
  blood: 1.15,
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
const DPS_COMBO_PRESETS = {
  sns: [
    {
      id: 'sns_shinku_loop',
      name: '真空回転斬ループ',
      steps: [
        { motion: '回避攻撃', frames: 20, count: 1 },
        { motion: '→真空回転斬', frames: 48, count: 1 }
      ]
    },
    {
      id: 'sns_loop_1',
      name: '無限連斬ループ',
      steps: [
        { motion: '無限連斬', frames: 24, count: 3 },
        { motion: '回転斬り', frames: 28, count: 1 }
      ]
    },
    {
      id: 'sns_loop_2',
      name: '横斬り→回転斬り',
      steps: [
        { motion: '横斬り', frames: 18, count: 2 },
        { motion: '回転斬り', frames: 28, count: 1 }
      ]
    }
  ],
  ds: [
    {
      id: 'ds_loop_1',
      name: '鬼人乱舞ループ',
      steps: [
        { motion: '鬼人乱舞', frames: 90, count: 1 },
        { motion: '二段斬り', frames: 22, count: 1 }
      ]
    },
    {
      id: 'ds_loop_2',
      name: '車輪引きループ',
      steps: [
        { motion: '車輪引き', frames: 35, count: 2 },
        { motion: '回転斬り', frames: 25, count: 1 }
      ]
    }
  ],
  gs: [
    {
      id: 'gs_loop_1',
      name: '溜め3斬り上げループ',
      steps: [
        { motion: '溜め斬り3', frames: 75, count: 1 },
        { motion: '斬り上げ', frames: 35, count: 1 },
        { motion: '横殴り', frames: 30, count: 1 }
      ]
    },
    {
      id: 'gs_loop_2',
      name: '強溜め3ループ',
      steps: [
        { motion: '強溜め斬り3', frames: 95, count: 1 },
        { motion: '強撃縦斬り', frames: 50, count: 1 }
      ]
    }
  ],
  ls: [
    {
      id: 'ls_loop_1',
      name: '縦斬り気刃ループ',
      steps: [
        { motion: '縦斬り', frames: 20, count: 2 },
        { motion: '踏み込み切り', frames: 25, count: 1 },
        { motion: '気刃斬りI', frames: 28, count: 1 }
      ]
    },
    {
      id: 'ls_loop_2',
      name: '気刃大回転ループ',
      steps: [
        { motion: '気刃大回転斬り', frames: 75, count: 1 },
        { motion: '踏み込み切り', frames: 25, count: 1 }
      ]
    }
  ],
  hammer: [
    {
      id: 'hm_loop_1',
      name: '縦殴りコンボループ',
      steps: [
        { motion: '縦殴り', frames: 22, count: 2 },
        { motion: 'たたきつけ', frames: 55, count: 1 }
      ]
    },
    {
      id: 'hm_loop_2',
      name: '溜め3スタンプーループ',
      steps: [
        { motion: '溜め攻撃（スタンプ）', frames: 60, count: 1 },
        { motion: 'ホームラン', frames: 70, count: 1 }
      ]
    }
  ],
  hh: [
    {
      id: 'hh_loop_1',
      name: '叩きつけ演奏ループ',
      steps: [
        { motion: '叩きつけ', frames: 45, count: 1 },
        { motion: '右ぶん回し', frames: 32, count: 1 },
        { motion: '柄攻撃', frames: 20, count: 1 }
      ]
    }
  ],
  lance: [
    {
      id: 'lance_loop_1',
      name: '上段突き3連ループ',
      steps: [
        { motion: '上段突きI', frames: 20, count: 3 },
        { motion: 'なぎ払い', frames: 28, count: 1 }
      ]
    },
    {
      id: 'lance_loop_2',
      name: 'カウンター突きループ',
      steps: [
        { motion: 'カウンター突き', frames: 35, count: 2 },
        { motion: '上段突きII', frames: 22, count: 1 }
      ]
    }
  ],
  gl: [
    {
      id: 'gl_loop_1',
      name: '上方突きループ',
      steps: [
        { motion: '上方突き', frames: 25, count: 3 },
        { motion: '砲撃', frames: 35, count: 1 }
      ]
    }
  ],
  tonfa: [
    {
      id: 'tonfa_loop_1',
      name: '急襲・乱突ループ',
      steps: [
        { motion: '連撃', frames: 18, count: 4 },
        { motion: '真武蓮突', frames: 55, count: 1 }
      ]
    }
  ],
  saf: [
    {
      id: 'saf_loop_1',
      name: '二連斬り・属性解放',
      steps: [
        { motion: '二連斬り', frames: 30, count: 2 },
        { motion: '属性解放斬りI', frames: 50, count: 1 }
      ]
    }
  ],
  ms: [
    {
      id: 'ms_slash_fin',
      name: '横斬り3連→フィニッシュ斬り',
      modes: ['slash'],
      steps: [
        { motion: '横斬り１', frames: 18, count: 1 },
        { motion: '横斬り２', frames: 18, count: 1 },
        { motion: '横斬り３', frames: 22, count: 1 },
        { motion: 'フィニッシュ斬り', frames: 38, count: 1 }
      ]
    },
    {
      id: 'ms_slash_basic',
      name: '縦斬り定点ループ',
      modes: ['slash'],
      steps: [
        { motion: '縦斬り１', frames: 20, count: 1 },
        { motion: '斬上げ', frames: 20, count: 1 },
        { motion: '縦斬り２', frames: 24, count: 1 }
      ]
    },
    {
      id: 'ms_blow_fin',
      name: '三連強打→溜め強打ループ',
      modes: ['blow'],
      steps: [
        { motion: '三連強打１', frames: 22, count: 1 },
        { motion: '三連強打２', frames: 24, count: 1 },
        { motion: '三連強打３', frames: 28, count: 1 },
        { motion: '溜め強打', frames: 42, count: 1 }
      ]
    },
    {
      id: 'ms_blow_basic',
      name: '横振り→振り回し→振り下ろし',
      modes: ['blow'],
      steps: [
        { motion: '横振り１', frames: 18, count: 1 },
        { motion: '横振り２', frames: 20, count: 1 },
        { motion: '振り回し', frames: 24, count: 1 },
        { motion: '振り下ろし', frames: 32, count: 1 }
      ]
    }
  ],
  lbg: [
    {
      id: 'lbg_loop_1',
      name: '通常弾速射ループ',
      steps: [
        { motion: '通常弾射撃', frames: 45, count: 2 }
      ]
    }
  ],
  hbg: [
    {
      id: 'hbg_loop_1',
      name: '通常弾・貫通弾ループ',
      steps: [
        { motion: '通常弾射撃', frames: 40, count: 2 }
      ]
    }
  ],
  bow: [
    {
      id: 'bow_loop_1',
      name: '連射・剛射ループ',
      steps: [
        { motion: '矢切り・射撃', frames: 35, count: 2 },
        { motion: '剛射', frames: 50, count: 1 }
      ]
    }
  ]
};

