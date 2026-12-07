// Calcio Solare — Core Configuration, Clubs, Pitch & Tuning Constants

export const WORLD = {
  pitchW: 104, pitchH: 66, halfW: 52, halfH: 33, marginX: 14, marginY: 13,
  goalMouthW: 11.4, goalHalfMouth: 5.7, goalDepth: 4.0, goalHeight: 3.15,
  postRadius: 0.22, penaltyDepth: 16.5, penaltyHalfW: 17.0,
  sixYardDepth: 6.0, sixYardHalfW: 9.0, penaltySpotDist: 11.5,
  centerCircleR: 9.2, cornerArcR: 2.0, ballRadius: 0.44, playerRadius: 1.05,
};

export const CANVAS_LOGICAL = { width: 1280, height: 720 };

export const PHYSICS = {
  fixedDt: 1 / 60, gravity: 24.5, groundFriction: 2.35, airDrag: 0.42,
  bounceRestitution: 0.56, bounceSpinTransfer: 0.35, magnusFactor: 0.62,
  maxBallSpeed: 46, minPassSpeed: 17.5, maxPassSpeed: 29.5,
  minShotSpeed: 24.5, maxShotSpeed: 41.5, loftPassVz: 9.2, maxShotVz: 12.6,
  dribbleDist: 1.48, dribbleGrabRadius: 1.78, tackleRange: 2.35,
  slideRange: 3.15, slideSpeed: 17.8, slideDuration: 0.38,
  tackleCooldown: 0.52, stunDuration: 0.45,
};

export const STAMINA = {
  max: 100, sprintDrain: 24.0, jogRecover: 5.5, idleRecover: 14.5,
  lowThreshold: 25, sprintMultiplier: 1.38, tiredSpeedScale: 0.78, tiredShotSpread: 0.17,
};

export const MATCH_LENGTHS = [
  { id: '2m', label: '2 MIN', realSeconds: 120 },
  { id: '3m', label: '3 MIN', realSeconds: 180 },
];

export const DIFFICULTIES = {
  club: { id: 'club', label: 'CLUB', aiReaction: 0.72, aiPassAccuracy: 0.84, aiShotPower: 0.86, aiPressRate: 0.58, gkReflex: 0.78, aiSprintBudget: 0.72 },
  derby: { id: 'derby', label: 'DERBY', aiReaction: 0.88, aiPassAccuracy: 0.91, aiShotPower: 0.94, aiPressRate: 0.78, gkReflex: 0.89, aiSprintBudget: 0.86 },
  final: { id: 'final', label: 'FINAL', aiReaction: 0.98, aiPassAccuracy: 0.96, aiShotPower: 1.0, aiPressRate: 0.94, gkReflex: 0.96, aiSprintBudget: 0.96 },
};

export const CLUBS = {
  home: {
    id: 'home', code: 'SOL', name: 'SOLARE SC', shortName: 'Solare',
    kit: {
      pattern: 'stripes', primary: '#c82032', secondary: '#f7c948', shorts: '#152238',
      socks: '#f7c948', gkPrimary: '#167a63', gkSecondary: '#a7f3d0',
      numberColor: '#fffdf5', numberStroke: '#140f10', accent: '#c82032', badgeGold: '#f7c948',
    },
    roster: [
      { number: 1, name: 'M. Conti', short: 'Conti', role: 'GK', skin: '#e7be9c', hair: '#2b2019', pace: 11.4, shot: 0.72, pass: 0.84, tackle: 0.92 },
      { number: 4, name: 'L. Moretti', short: 'Moretti', role: 'DEF', skin: '#dfad86', hair: '#1e1917', pace: 13.6, shot: 0.82, pass: 0.88, tackle: 0.95 },
      { number: 7, name: 'E. Bellini', short: 'Bellini', role: 'MID_L', skin: '#ecc6a4', hair: '#5c3c24', pace: 14.7, shot: 0.88, pass: 0.94, tackle: 0.82 },
      { number: 10, name: 'A. De Luca', short: 'De Luca', role: 'MID_R', skin: '#d9a47c', hair: '#231b18', pace: 14.5, shot: 0.92, pass: 0.96, tackle: 0.8 },
      { number: 9, name: 'V. Rossi', short: 'Rossi', role: 'FWD', skin: '#e4b792', hair: '#3a271b', pace: 15.1, shot: 0.98, pass: 0.87, tackle: 0.76 },
    ],
  },
  away: {
    id: 'away', code: 'MIS', name: 'MISTRAL FC', shortName: 'Mistral',
    kit: {
      pattern: 'sash', primary: '#ffffff', secondary: '#1858c8', shorts: '#1e2c42',
      socks: '#1858c8', gkPrimary: '#1652c2', gkSecondary: '#bae6fd',
      numberColor: '#102448', numberStroke: '#ffffff', accent: '#1858c8', badgeGold: '#93c5fd',
    },
    roster: [
      { number: 1, name: 'R. Navarro', short: 'Navarro', role: 'GK', skin: '#dfb08a', hair: '#1f1c1b', pace: 11.4, shot: 0.72, pass: 0.84, tackle: 0.92 },
      { number: 3, name: 'I. Kovac', short: 'Kovac', role: 'DEF', skin: '#edd0b6', hair: '#4a3a2a', pace: 13.7, shot: 0.84, pass: 0.86, tackle: 0.94 },
      { number: 6, name: 'T. Laurent', short: 'Laurent', role: 'MID_L', skin: '#e6be9c', hair: '#32251d', pace: 14.4, shot: 0.87, pass: 0.93, tackle: 0.85 },
      { number: 8, name: 'M. Soren', short: 'Soren', role: 'MID_R', skin: '#f0d3bc', hair: '#8f6b3e', pace: 14.3, shot: 0.9, pass: 0.92, tackle: 0.83 },
      { number: 11, name: 'C. Alverez', short: 'Alverez', role: 'FWD', skin: '#cf956c', hair: '#1c1816', pace: 14.9, shot: 0.95, pass: 0.86, tackle: 0.76 },
    ],
  },
};

export const FORMATIONS = {
  balanced: {
    id: 'balanced', key: '1', code: '1-2-1', label: '1-2-1 BALANCED', pressDepth: 0.55,
    attackAnchors: { GK: { x: -47.5, y: 0 }, DEF: { x: -16, y: 0 }, MID_L: { x: 8, y: -16.5 }, MID_R: { x: 8, y: 16.5 }, FWD: { x: 27, y: 0 } },
    defendAnchors: { GK: { x: -48.5, y: 0 }, DEF: { x: -29, y: 0 }, MID_L: { x: -11, y: -13.5 }, MID_R: { x: -11, y: 13.5 }, FWD: { x: 8, y: 0 } },
  },
  highPress: {
    id: 'highPress', key: '2', code: '1-1-2', label: '1-1-2 HIGH PRESS', pressDepth: 0.84,
    attackAnchors: { GK: { x: -46.0, y: 0 }, DEF: { x: -8, y: 0 }, MID_L: { x: 14, y: -11 }, MID_R: { x: 26, y: 14.5 }, FWD: { x: 31, y: -10.5 } },
    defendAnchors: { GK: { x: -48.0, y: 0 }, DEF: { x: -23, y: 0 }, MID_L: { x: -4, y: -8 }, MID_R: { x: 10, y: 12 }, FWD: { x: 15, y: -10 } },
  },
  counter: {
    id: 'counter', key: '3', code: '2-1-1', label: '2-1-1 COUNTER', pressDepth: 0.35,
    attackAnchors: { GK: { x: -48.0, y: 0 }, DEF: { x: -23, y: -10.5 }, MID_L: { x: -18, y: 11.5 }, MID_R: { x: 10, y: 2.5 }, FWD: { x: 30, y: -2.0 } },
    defendAnchors: { GK: { x: -48.8, y: 0 }, DEF: { x: -33, y: -9.5 }, MID_L: { x: -31, y: 9.5 }, MID_R: { x: -14, y: 0 }, FWD: { x: 5, y: 0 } },
  },
};

export const FORMATION_ORDER = ['balanced', 'highPress', 'counter'];

export const SPONSORS = [
  { name: 'AURELIA', bg: '#21344d', fg: '#f6d57a', accent: '#c82032' },
  { name: 'MARE VENTO', bg: '#f3efe6', fg: '#1d4c9c', accent: '#2c7a7b' },
  { name: 'OLEIFICIO', bg: '#2a4a35', fg: '#f4c44e', accent: '#e7d7b8' },
  { name: 'SOLSTICE CUP', bg: '#7d1b28', fg: '#fff6e0', accent: '#f4c44e' },
  { name: 'CALCIO SOLARE', bg: '#162436', fg: '#f4c44e', accent: '#c82032' },
];
