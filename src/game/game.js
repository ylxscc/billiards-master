import {
  BALL_COLORS,
  BALL_R,
  BREAK_SPOT,
  CUSHION_BOTTOM,
  CUSHION_LEFT,
  CUSHION_RIGHT,
  CUSHION_TOP,
  MAX_SHOT_SPEED,
  MIN_SHOT_SPEED,
  RACK_APEX,
  RACK_LAYOUT
} from './constants'
import { allStopped, stepWorld } from './physics'

const MAX_FRAME_DELTA = 0.1
// 单个物理子步允许的最大位移，速度越快子步越细，避免高速球穿透
const MAX_SUBSTEP_DISTANCE = 2.5
const MAX_SUBSTEPS = 96

export const MODE = {
  AI: 'ai',
  PVP: 'pvp'
}

export const GROUP = {
  SOLID: 'solid',
  STRIPE: 'stripe'
}

export function groupOf(num) {
  return num > 8 ? GROUP.STRIPE : GROUP.SOLID
}

/**
 * 8 球对局状态机：物理推进 + 分组 / 轮转 / 犯规 / 胜负判定
 */
export class BilliardsGame {
  constructor(options = {}) {
    this.onPocket = options.onPocket || null
    this.onSettle = options.onSettle || null
    this.onTurnChange = options.onTurnChange || null
    this.onMatchEnd = options.onMatchEnd || null
    this.mode = options.mode || MODE.AI
    this.reset(this.mode)
  }

  reset(mode) {
    if (mode) this.mode = mode
    this.balls = createBalls()
    this.shots = 0
    this.elapsed = 0
    this.moving = false
    this.startTime = 0
    this.accumulator = 0

    this.whiteOut = false
    this.matchOver = false
    this.winner = null
    this.endReason = null
    this.turn = 0
    this.message = '开球吧'

    this.shotPotted = []
    this.shotWhitePocketed = false
    this.shotContact = false

    this.players =
      this.mode === MODE.PVP
        ? [createPlayer(0, '玩家1'), createPlayer(1, '玩家2')]
        : [createPlayer(0, '你'), createPlayer(1, '电脑', true)]
  }

  get whiteBall() {
    return this.balls[0]
  }

  get currentPlayer() {
    return this.players[this.turn]
  }

  get isAITurn() {
    return this.players[this.turn].ai
  }

  get remaining() {
    return this.balls.filter((b) => b.id !== 0 && b.num !== 8 && !b.pocketed).length
  }

  canShoot() {
    return !!this.whiteBall && !this.whiteBall.pocketed && !this.moving && !this.matchOver
  }

  groupRemaining(group) {
    if (!group) return 0
    return this.balls.filter((b) => b.id !== 0 && b.num !== 8 && !b.pocketed && groupOf(b.num) === group)
      .length
  }

  playerRemaining(index) {
    const player = this.players[index]
    if (!player || !player.group) {
      // 还没分组时统计全部目标球（含 8 号）
      return this.balls.filter((b) => b.id !== 0 && !b.pocketed).length
    }
    return this.groupRemaining(player.group)
  }

  shoot(dir, power) {
    if (!this.canShoot()) return false
    const p = Math.max(0.04, Math.min(1, power))
    const speed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * p
    const wb = this.whiteBall
    wb.vx = dir.x * speed
    wb.vy = dir.y * speed

    this.shotPotted = []
    this.shotWhitePocketed = false
    this.shotContact = false

    this.shots += 1
    if (!this.startTime) this.startTime = Date.now()
    this.moving = true
    this.accumulator = 0
    return true
  }

  update(deltaSeconds) {
    if (!this.moving) return
    const dt = Math.min(Math.max(deltaSeconds, 0), MAX_FRAME_DELTA)
    this.accumulator += dt
    if (this.accumulator <= 0) return

    let maxSpeed = 0
    for (const ball of this.balls) {
      if (ball.pocketed) continue
      const speed = Math.hypot(ball.vx, ball.vy)
      if (speed > maxSpeed) maxSpeed = speed
    }

    const steps = Math.min(
      MAX_SUBSTEPS,
      Math.max(2, Math.ceil((maxSpeed * this.accumulator) / MAX_SUBSTEP_DISTANCE))
    )
    const h = this.accumulator / steps
    this.accumulator = 0

    const events = []
    for (let i = 0; i < steps; i++) {
      stepWorld(this.balls, h, events)
    }

    this.handleEvents(events)

    if (this.startTime) {
      this.elapsed = (Date.now() - this.startTime) / 1000
    }

    if (allStopped(this.balls)) {
      this.moving = false
      this.accumulator = 0
      if (this.whiteOut) {
        this.whiteOut = false
        this.respawnWhite()
      }
      if (!this.matchOver) this.settleShot()
    }
  }

  handleEvents(events) {
    for (const evt of events) {
      if (evt.type === 'pocket') {
        const ball = this.balls.find((b) => b.id === evt.ballId)
        if (!ball) continue
        if (ball.id === 0) {
          this.shotWhitePocketed = true
          this.whiteOut = true
        } else {
          this.shotPotted.push(ball)
        }
        if (this.onPocket) this.onPocket(ball)
      } else if (evt.type === 'collision') {
        this.shotContact = true
      }
    }
  }

  /**
   * 一杆结束后的 8 球规则结算
   */
  settleShot() {
    const player = this.players[this.turn]
    const opponent = this.players[1 - this.turn]
    const potted = this.shotPotted
    const eightPotted = potted.some((b) => b.num === 8)

    // 首次进球决定分组
    if (!player.group) {
      const first = potted.find((b) => b.num !== 8)
      if (first) {
        player.group = groupOf(first.num)
        opponent.group = player.group === GROUP.SOLID ? GROUP.STRIPE : GROUP.SOLID
      }
    }

    for (const ball of potted) {
      if (ball.num === 8) continue
      const g = groupOf(ball.num)
      if (player.group === g) player.potted += 1
      else if (opponent.group === g) opponent.potted += 1
    }

    if (eightPotted) {
      const cleared = !!player.group && this.groupRemaining(player.group) === 0
      const legal = cleared && !this.shotWhitePocketed && this.shotContact
      // 记录判负原因，便于结算界面说明
      let reason = 'legal'
      if (!cleared) reason = 'eight-early'
      else if (this.shotWhitePocketed) reason = 'eight-white'
      this.endMatch(legal ? player.id : opponent.id, reason)
      return
    }

    const foul = this.shotWhitePocketed || !this.shotContact
    const targets = player.group ? potted.filter((b) => groupOf(b.num) === player.group) : potted
    const others = player.group ? potted.filter((b) => groupOf(b.num) !== player.group) : []

    let continueTurn = false
    if (foul) {
      this.message = this.shotWhitePocketed ? '白球落袋，换对手' : '空杆犯规，换对手'
    } else if (targets.length > 0 && others.length === 0) {
      continueTurn = true
      this.message = `${player.name} 进球，继续击球`
    } else if (others.length > 0 && targets.length === 0) {
      this.message = `打进了对手的球，换手`
    } else {
      this.message = '没有进球，换手'
    }

    this.shotPotted = []
    this.shotWhitePocketed = false
    this.shotContact = false

    if (!continueTurn) {
      this.turn = 1 - this.turn
    }

    if (this.onTurnChange) {
      this.onTurnChange({ turn: this.turn, continueTurn, foul })
    }
    if (this.onSettle) this.onSettle({ continueTurn, foul })
  }

  endMatch(winnerId, reason = 'legal') {
    this.matchOver = true
    this.winner = winnerId
    this.endReason = reason
    this.shotPotted = []
    this.shotContact = false
    this.message = '比赛结束'
    if (this.onMatchEnd) this.onMatchEnd({ winner: winnerId, players: this.players, reason })
  }

  respawnWhite() {
    const white = this.whiteBall
    const left = CUSHION_LEFT + BALL_R + 1
    const right = CUSHION_RIGHT - BALL_R - 1
    const top = CUSHION_TOP + BALL_R + 1
    const bottom = CUSHION_BOTTOM - BALL_R - 1

    let spot = null
    for (let ring = 0; ring < 14 && !spot; ring++) {
      const offset = ring * 26
      const candidates = [
        [BREAK_SPOT.x + offset, BREAK_SPOT.y],
        [BREAK_SPOT.x - offset, BREAK_SPOT.y],
        [BREAK_SPOT.x, BREAK_SPOT.y + offset],
        [BREAK_SPOT.x, BREAK_SPOT.y - offset],
        [BREAK_SPOT.x + offset, BREAK_SPOT.y + offset],
        [BREAK_SPOT.x - offset, BREAK_SPOT.y - offset]
      ]
      for (const [cx, cy] of candidates) {
        const x = Math.min(right, Math.max(left, cx))
        const y = Math.min(bottom, Math.max(top, cy))
        if (this.isFreeSpot(x, y, white.id)) {
          spot = { x, y }
          break
        }
      }
    }

    if (!spot) spot = { x: BREAK_SPOT.x, y: BREAK_SPOT.y }
    white.x = spot.x
    white.y = spot.y
    white.vx = 0
    white.vy = 0
    white.pocketed = false
  }

  isFreeSpot(x, y, ignoreId) {
    for (const b of this.balls) {
      if (b.pocketed || b.id === ignoreId) continue
      const dx = b.x - x
      const dy = b.y - y
      if (dx * dx + dy * dy < (b.r + BALL_R + 2) * (b.r + BALL_R + 2)) return false
    }
    return true
  }
}

function createPlayer(id, name, ai = false) {
  return { id, name, group: null, ai, potted: 0 }
}

function createBalls() {
  const balls = [
    {
      id: 0,
      num: 0,
      x: BREAK_SPOT.x,
      y: BREAK_SPOT.y,
      vx: 0,
      vy: 0,
      r: BALL_R,
      color: '#ffffff',
      striped: false,
      pocketed: false,
      points: 0
    }
  ]

  const gap = 0.3
  const rowGapX = BALL_R * 2 * 0.866 + gap
  const colGapY = BALL_R * 2 + gap

  RACK_LAYOUT.forEach((row, rowIndex) => {
    row.forEach((num, colIndex) => {
      balls.push({
        id: num,
        num,
        x: RACK_APEX.x + rowIndex * rowGapX,
        y: RACK_APEX.y + (colIndex - rowIndex / 2) * colGapY,
        vx: 0,
        vy: 0,
        r: BALL_R,
        color: BALL_COLORS[num],
        striped: num > 8,
        pocketed: false,
        points: num === 8 ? 40 : num > 8 ? 15 : 10
      })
    })
  })

  return balls
}
