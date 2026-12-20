import { BALL_R, POCKETS } from './constants'

const TAU = Math.PI * 2
const DIFFICULTY_ERROR = { easy: 4.2, normal: 1.8, hard: 0.7 }

function groupOfNum(num) {
  return num > 8 ? 'stripe' : 'solid'
}

function normalize(x, y) {
  const len = Math.hypot(x, y)
  if (len < 0.0001) return { x: 1, y: 0 }
  return { x: x / len, y: y / len }
}

/**
 * 线段是否被其他球挡住（球到线段的距离小于两球半径和）
 */
function segmentClear(ax, ay, bx, by, balls, ignoreIds) {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq < 0.0001) return true

  for (const b of balls) {
    if (ignoreIds.indexOf(b.id) >= 0) continue
    let t = ((b.x - ax) * dx + (b.y - ay) * dy) / lenSq
    t = Math.max(0, Math.min(1, t))
    const px = ax + dx * t
    const py = ay + dy * t
    if (Math.hypot(b.x - px, b.y - py) < b.r + BALL_R - 0.6) return false
  }
  return true
}

function rotate(dir, angle) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: dir.x * cos - dir.y * sin, y: dir.x * sin + dir.y * cos }
}

function withError(dir, difficulty) {
  const maxError =
    DIFFICULTY_ERROR[difficulty] != null ? DIFFICULTY_ERROR[difficulty] : DIFFICULTY_ERROR.normal
  const angle = (Math.random() * 2 - 1) * maxError * (Math.PI / 180)
  return rotate(dir, angle)
}

function powerFor(distance, cut) {
  const base = 0.3 + distance / 1500 + cut / TAU * 0.5
  return Math.max(0.28, Math.min(0.95, base))
}

/**
 * 电脑 AI 选杆：遍历「目标球 × 袋口」组合，用“幻影球”法计算进球线路，
 * 过滤被挡住的路线，选出最容易进的一杆；没有机会时朝最近的球轻推。
 * @param {Object} opts { balls, white, group, difficulty }
 */
export function planShot(opts) {
  const { balls, white, group, difficulty = 'normal' } = opts
  const pockets = opts.pockets || POCKETS
  const alive = balls.filter((b) => !b.pocketed)

  const targets = alive.filter((b) => b.id !== 0 && b.num !== 8 && (!group || groupOfNum(b.num) === group))
  const eight = alive.find((b) => b.num === 8)
  const shootable = targets.length > 0 ? targets : eight ? [eight] : []

  const candidates = []

  for (const target of shootable) {
    for (let i = 0; i < pockets.length; i++) {
      const pocket = pockets[i]
      const dx = pocket.x - target.x
      const dy = pocket.y - target.y
      const distToPocket = Math.hypot(dx, dy)
      if (distToPocket < 2 || distToPocket > 660) continue

      const ux = dx / distToPocket
      const uy = dy / distToPocket

      // 幻影球：白球需要到达的位置，使目标球沿袋口方向飞出
      const ghostX = target.x - ux * BALL_R * 2
      const ghostY = target.y - uy * BALL_R * 2

      const gdx = ghostX - white.x
      const gdy = ghostY - white.y
      const distToGhost = Math.hypot(gdx, gdy)
      if (distToGhost < BALL_R * 2 + 1) continue

      const dir = { x: gdx / distToGhost, y: gdy / distToGhost }

      // 切角：白球行进方向与目标球出射方向的夹角，越大越容易打薄
      const dot = dir.x * ux + dir.y * uy
      const cut = Math.acos(Math.max(-1, Math.min(1, dot)))
      if (cut > Math.PI * 0.66) continue

      const ignore = [white.id, target.id]
      if (!segmentClear(white.x, white.y, ghostX, ghostY, alive, ignore)) continue
      if (!segmentClear(target.x, target.y, pocket.x, pocket.y, alive, ignore)) continue

      const score = distToGhost * 1.2 + distToPocket + cut * 240 + i * 2
      candidates.push({
        dir,
        power: powerFor(distToGhost + distToPocket, cut),
        targetId: target.id,
        pocketIndex: i,
        score
      })
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.score - b.score)
    const best = candidates[0]
    return {
      dir: withError(best.dir, difficulty),
      power: Math.max(0.3, Math.min(0.98, best.power + (Math.random() * 2 - 1) * 0.05)),
      targetId: best.targetId,
      pocketIndex: best.pocketIndex,
      planned: true
    }
  }

  // 没有直接进球线路：朝最近的合法球轻推，避免空杆犯规
  let nearest = null
  let nearestDist = Infinity
  for (const ball of shootable) {
    const d = Math.hypot(ball.x - white.x, ball.y - white.y)
    if (d < nearestDist) {
      nearestDist = d
      nearest = ball
    }
  }

  const dir = nearest
    ? normalize(nearest.x - white.x, nearest.y - white.y)
    : { x: 1, y: 0 }

  return {
    dir: withError(dir, difficulty),
    power: 0.5 + Math.random() * 0.12,
    targetId: nearest ? nearest.id : null,
    pocketIndex: -1,
    planned: false
  }
}
