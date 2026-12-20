import {
  BALL_BOUNCE,
  CUSHION_BOTTOM,
  CUSHION_DAMP,
  CUSHION_LEFT,
  CUSHION_RIGHT,
  CUSHION_TOP,
  FRICTION_PER_SUBSTEP,
  MIN_SPEED,
  POCKET_R,
  POCKETS
} from './constants'

const SUBSTEPS_PER_SECOND = 240
// 碰撞迭代次数：球堆密集时多轮迭代才能正确传导冲量
const COLLISION_ITERATIONS = 4

/**
 * 推进一个物理子步
 * @param {Array} balls 所有球
 * @param {number} h 时间步（秒）
 * @param {Array} events 物理事件收集数组
 */
export function stepWorld(balls, h, events) {
  const friction = Math.pow(FRICTION_PER_SUBSTEP, h * SUBSTEPS_PER_SECOND)
  const minSpeedSq = MIN_SPEED * MIN_SPEED

  for (const ball of balls) {
    if (ball.pocketed) continue
    ball.x += ball.vx * h
    ball.y += ball.vy * h
    ball.vx *= friction
    ball.vy *= friction
    if (ball.vx * ball.vx + ball.vy * ball.vy < minSpeedSq) {
      ball.vx = 0
      ball.vy = 0
    }
  }

  // 位置与冲量求解多轮迭代，让球堆内的碰撞能一层层传导
  for (let iter = 0; iter < COLLISION_ITERATIONS; iter++) {
    const emit = iter === 0 ? events : null

    for (let i = 0; i < balls.length; i++) {
      const a = balls[i]
      if (a.pocketed) continue
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j]
        if (b.pocketed) continue
        resolveBallCollision(a, b, emit)
      }
    }

    for (const ball of balls) {
      if (ball.pocketed) continue
      handleCushion(ball, emit)
    }
  }

  for (const ball of balls) {
    if (ball.pocketed) continue
    handlePocket(ball, events)
  }
}

function resolveBallCollision(a, b, events) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const minDist = a.r + b.r
  const distSq = dx * dx + dy * dy
  if (distSq >= minDist * minDist) return

  const dist = Math.sqrt(distSq) || 0.0001
  const nx = dx / dist
  const ny = dy / dist
  const overlap = minDist - dist

  // 先按重叠量分离，避免两球卡在一起
  a.x -= nx * overlap * 0.5
  a.y -= ny * overlap * 0.5
  b.x += nx * overlap * 0.5
  b.y += ny * overlap * 0.5

  // 相对速度在法线上的投影：a 追向 b 时为正
  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
  if (approach <= 0) return

  // 等质量球的弹性碰撞：交换法向分量，切向速度保持不变
  const impulse = approach * (1 + BALL_BOUNCE) * 0.5
  a.vx -= impulse * nx
  a.vy -= impulse * ny
  b.vx += impulse * nx
  b.vy += impulse * ny

  if (approach > 20 && events && events.length < 160) {
    events.push({ type: 'collision', strength: approach })
  }
}

/**
 * 球是否位于袋口开口内（圆形范围）：只有在这个范围里才允许越过库边线进入袋口通道，
 * 超出范围的越界一律立即弹回，避免球在棕色木框里穿行。
 */
function nearPocketMouth(ball) {
  const reach = POCKET_R + ball.r
  for (const p of POCKETS) {
    const dx = ball.x - p.x
    const dy = ball.y - p.y
    if (dx * dx + dy * dy < reach * reach) return true
  }
  return false
}

function handleCushion(ball, events) {
  const inMouth = nearPocketMouth(ball)

  // 左 / 右库
  if (ball.x - ball.r < CUSHION_LEFT && !inMouth) {
    ball.x = CUSHION_LEFT + ball.r
    if (ball.vx < 0) {
      ball.vx = -ball.vx * CUSHION_DAMP
      ball.vy *= CUSHION_DAMP
      pushCushionEvent(events, ball)
    }
  } else if (ball.x + ball.r > CUSHION_RIGHT && !inMouth) {
    ball.x = CUSHION_RIGHT - ball.r
    if (ball.vx > 0) {
      ball.vx = -ball.vx * CUSHION_DAMP
      ball.vy *= CUSHION_DAMP
      pushCushionEvent(events, ball)
    }
  }

  // 上 / 下库：袋口开口内放行
  if (ball.y - ball.r < CUSHION_TOP && !inMouth) {
    ball.y = CUSHION_TOP + ball.r
    if (ball.vy < 0) {
      ball.vy = -ball.vy * CUSHION_DAMP
      ball.vx *= CUSHION_DAMP
      pushCushionEvent(events, ball)
    }
  } else if (ball.y + ball.r > CUSHION_BOTTOM && !inMouth) {
    ball.y = CUSHION_BOTTOM - ball.r
    if (ball.vy > 0) {
      ball.vy = -ball.vy * CUSHION_DAMP
      ball.vx *= CUSHION_DAMP
      pushCushionEvent(events, ball)
    }
  }
}

function pushCushionEvent(events, ball) {
  if (!events) return
  const speed = Math.hypot(ball.vx, ball.vy)
  if (speed > 150) events.push({ type: 'cushion', strength: speed })
}

function isOutside(ball) {
  return (
    ball.x < CUSHION_LEFT ||
    ball.x > CUSHION_RIGHT ||
    ball.y < CUSHION_TOP ||
    ball.y > CUSHION_BOTTOM
  )
}

function handlePocket(ball, events) {
  const speedSq = ball.vx * ball.vx + ball.vy * ball.vy
  const outside = isOutside(ball)
  const farOut =
    ball.x < CUSHION_LEFT - 60 ||
    ball.x > CUSHION_RIGHT + 60 ||
    ball.y < CUSHION_TOP - 60 ||
    ball.y > CUSHION_BOTTOM + 60

  if (!outside && !farOut && speedSq > 45 * 45) return

  let nearest = null
  let nearestDist = Infinity
  for (const p of POCKETS) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y)
    if (d < nearestDist) {
      nearestDist = d
      nearest = p
    }
  }

  // 台面内的慢球只有明显压住袋口才判入袋；已经越过库边线的球必须立即归袋，
  // 否则会在棕色木框区域里继续运动，看起来像“穿透桌框再弹回”。
  const reachInside = POCKET_R + ball.r * 0.35
  const reachOutside = POCKET_R + ball.r + 10
  const reach = outside ? reachOutside : reachInside

  if (nearest && (farOut || nearestDist < reach)) {
    ball.pocketed = true
    ball.vx = 0
    ball.vy = 0
    ball.x = nearest.x
    ball.y = nearest.y
    if (events) events.push({ type: 'pocket', ballId: ball.id })
  }
}

export function allStopped(balls) {
  return balls.every((b) => b.pocketed || (b.vx === 0 && b.vy === 0))
}

/**
 * 从白球沿方向做射线检测，返回最近碰撞点
 */
export function raycast(origin, dir, balls, ignoreId) {
  let best = null
  for (const b of balls) {
    if (b.pocketed || b.id === ignoreId) continue
    const ox = b.x - origin.x
    const oy = b.y - origin.y
    const proj = ox * dir.x + oy * dir.y
    if (proj <= 0) continue
    const rr = b.r + 12
    const perpSq = ox * ox + oy * oy - proj * proj
    if (perpSq > rr * rr) continue
    const t = proj - Math.sqrt(rr * rr - perpSq)
    if (t > 0 && (!best || t < best.t)) best = { t, ball: b }
  }

  const boundList = []
  if (dir.x > 0) boundList.push((CUSHION_RIGHT - origin.x) / dir.x)
  if (dir.x < 0) boundList.push((CUSHION_LEFT - origin.x) / dir.x)
  if (dir.y > 0) boundList.push((CUSHION_BOTTOM - origin.y) / dir.y)
  if (dir.y < 0) boundList.push((CUSHION_TOP - origin.y) / dir.y)
  const wallT = boundList.length ? Math.min.apply(null, boundList) : Infinity

  if (!best || wallT < best.t) return { t: wallT, ball: null }
  return best
}
