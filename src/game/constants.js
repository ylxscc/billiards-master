/**
 * 台球桌与球的几何、物理常量（逻辑坐标系，单位约为 1px）
 * 所有渲染都按逻辑坐标绘制，再整体缩放到画布尺寸，因此两端表现一致。
 */

// 球半径
export const BALL_R = 12

// 库边（台面外框）宽度
export const CUSHION = 28

// 可击球区域（台面内区）
export const PLAY_W = 900
export const PLAY_H = 450

// 整张球桌（含库边）
export const TABLE_W = PLAY_W + CUSHION * 2
export const TABLE_H = PLAY_H + CUSHION * 2

// 内区边界
export const CUSHION_LEFT = CUSHION
export const CUSHION_RIGHT = CUSHION + PLAY_W
export const CUSHION_TOP = CUSHION
export const CUSHION_BOTTOM = CUSHION + PLAY_H

// 袋口
export const POCKET_R = 21
export const POCKET_MOUTH = 30

// 速度参数（逻辑单位 / 秒）
export const MIN_SPEED = 18
export const MIN_SHOT_SPEED = 380
export const MAX_SHOT_SPEED = 1700

// 库边反弹损耗
export const CUSHION_DAMP = 0.96
// 球球碰撞损耗（台球接近完全弹性）
export const BALL_BOUNCE = 0.985
// 每 1/240 秒的摩擦衰减系数
export const FRICTION_PER_SUBSTEP = 0.9968

// 六个袋口位置：四角 + 上下中袋
export const POCKETS = [
  { x: CUSHION_LEFT, y: CUSHION_TOP, corner: true },
  { x: CUSHION_LEFT + PLAY_W / 2, y: CUSHION_TOP, corner: false },
  { x: CUSHION_RIGHT, y: CUSHION_TOP, corner: true },
  { x: CUSHION_LEFT, y: CUSHION_BOTTOM, corner: true },
  { x: CUSHION_LEFT + PLAY_W / 2, y: CUSHION_BOTTOM, corner: false },
  { x: CUSHION_RIGHT, y: CUSHION_BOTTOM, corner: true }
]

// 开球点（白球位置）
export const BREAK_SPOT = {
  x: CUSHION_LEFT + PLAY_W * 0.25,
  y: CUSHION_TOP + PLAY_H / 2
}

// 球堆顶点
export const RACK_APEX = {
  x: CUSHION_LEFT + PLAY_W * 0.7,
  y: CUSHION_TOP + PLAY_H / 2
}

// 标准 1-15 号球颜色
export const BALL_COLORS = {
  1: '#f5c518',
  2: '#1f62d8',
  3: '#d92b2b',
  4: '#7a3ba8',
  5: '#ef7d18',
  6: '#16945b',
  7: '#8e2233',
  8: '#161616',
  9: '#f5c518',
  10: '#1f62d8',
  11: '#d92b2b',
  12: '#7a3ba8',
  13: '#ef7d18',
  14: '#16945b',
  15: '#8e2233'
}

// 三角摆球（从顶点往后逐行，8 号球固定在第三行中央）
export const RACK_LAYOUT = [
  [1],
  [9, 2],
  [10, 8, 3],
  [11, 4, 14, 5],
  [6, 12, 15, 13, 7]
]

// 分值
export const SCORE = {
  solid: 10, // 1-7
  stripe: 15, // 9-15
  eight: 40, // 8
  whitePenalty: 15 // 白球落袋扣分
}
