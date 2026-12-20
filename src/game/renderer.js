import {
  BALL_R,
  CUSHION,
  CUSHION_LEFT,
  CUSHION_RIGHT,
  POCKETS,
  POCKET_R,
  PLAY_H,
  PLAY_W,
  TABLE_H,
  TABLE_W
} from './constants'
import { raycast } from './physics'

const TAU = Math.PI * 2

export function render(ctx, game, aim, canvasWidthCss) {
  // 画布被重建时尺寸会变化，这里统一重置变换
  const scale = ctx._billScale
  if (!scale) return

  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, TABLE_W, TABLE_H)
  ctx.save()
  drawTable(ctx)
  if (aim && aim.active) {
    drawAim(ctx, game, aim)
    drawCue(ctx, game, aim)
  }
  drawBalls(ctx, game.balls)
  ctx.restore()
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawTable(ctx) {
  // 木制外框
  const wood = ctx.createLinearGradient(0, 0, TABLE_W, TABLE_H)
  wood.addColorStop(0, '#8a5a34')
  wood.addColorStop(0.45, '#5d3620')
  wood.addColorStop(1, '#38200f')
  roundRect(ctx, 0, 0, TABLE_W, TABLE_H, 24)
  ctx.fillStyle = wood
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 226, 186, 0.22)'
  ctx.lineWidth = 2
  roundRect(ctx, 3, 3, TABLE_W - 6, TABLE_H - 6, 21)
  ctx.stroke()

  // 台呢
  const felt = ctx.createRadialGradient(
    TABLE_W * 0.5,
    TABLE_H * 0.45,
    PLAY_H * 0.15,
    TABLE_W * 0.5,
    TABLE_H * 0.5,
    TABLE_W * 0.72
  )
  felt.addColorStop(0, '#14a865')
  felt.addColorStop(0.6, '#0e8a52')
  felt.addColorStop(1, '#075c38')
  roundRect(ctx, CUSHION, CUSHION, PLAY_W, PLAY_H, 10)
  ctx.fillStyle = felt
  ctx.fill()

  // 台面内阴影，让球更有立体感
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.lineWidth = 8
  roundRect(ctx, CUSHION + 4, CUSHION + 4, PLAY_W - 8, PLAY_H - 8, 8)
  ctx.stroke()

  // 库边刻度（钻石点）
  ctx.fillStyle = 'rgba(255, 236, 206, 0.85)'
  const diamondY = [CUSHION / 2, 0]
  for (let i = 1; i <= 3; i++) {
    const x = CUSHION_LEFT + (PLAY_W / 4) * i
    drawDiamond(ctx, x, diamondY[0])
    if (i < 3) drawDiamond(ctx, x, TABLE_H - diamondY[0])
  }
  for (let i = 1; i <= 3; i++) {
    const y = CUSHION + (PLAY_H / 4) * i
    if (i !== 2) {
      drawDiamond(ctx, CUSHION / 2, y)
      drawDiamond(ctx, TABLE_W - CUSHION / 2, y)
    }
  }

  // 袋口
  for (const pocket of POCKETS) {
    ctx.beginPath()
    ctx.arc(pocket.x, pocket.y, POCKET_R + 5, 0, TAU)
    ctx.fillStyle = '#281910'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(pocket.x, pocket.y, POCKET_R, 0, TAU)
    ctx.fillStyle = '#06090c'
    ctx.fill()

    const inner = ctx.createRadialGradient(
      pocket.x,
      pocket.y,
      POCKET_R * 0.1,
      pocket.x,
      pocket.y,
      POCKET_R
    )
    inner.addColorStop(0, 'rgba(0, 0, 0, 0.9)')
    inner.addColorStop(1, 'rgba(60, 60, 60, 0.15)')
    ctx.beginPath()
    ctx.arc(pocket.x, pocket.y, POCKET_R, 0, TAU)
    ctx.fillStyle = inner
    ctx.fill()
  }
}

function drawDiamond(ctx, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.PI / 4)
  ctx.fillRect(-2.2, -2.2, 4.4, 4.4)
  ctx.restore()
}

function drawBalls(ctx, balls) {
  for (const ball of balls) {
    if (ball.pocketed) continue
    drawBall(ctx, ball)
  }
}

function drawBall(ctx, ball) {
  const { x, y, r } = ball

  // 阴影
  ctx.beginPath()
  ctx.arc(x + 2.4, y + 3.4, r * 0.96, 0, TAU)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)'
  ctx.fill()

  if (ball.num === 0) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.6, '#f7f6f2')
    g.addColorStop(1, '#b8bcc4')
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fillStyle = g
    ctx.fill()

    ctx.beginPath()
    ctx.arc(x + r * 0.25, y + r * 0.15, r * 0.12, 0, TAU)
    ctx.fillStyle = 'rgba(214, 40, 40, 0.9)'
    ctx.fill()
  } else if (ball.striped) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fillStyle = '#f7f4ea'
    ctx.fill()

    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.clip()
    const g = ctx.createLinearGradient(0, y - r * 0.66, 0, y + r * 0.66)
    g.addColorStop(0, shade(ball.color, 0.28))
    g.addColorStop(0.5, ball.color)
    g.addColorStop(1, shade(ball.color, -0.32))
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r * 0.62, r * 2, r * 1.24)
    ctx.restore()
  } else {
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.08, x, y, r * 1.05)
    g.addColorStop(0, shade(ball.color, 0.35))
    g.addColorStop(0.55, ball.color)
    g.addColorStop(1, shade(ball.color, -0.42))
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fillStyle = g
    ctx.fill()
  }

  // 号码底盘
  if (ball.num > 0) {
    ctx.beginPath()
    ctx.arc(x, y, r * 0.56, 0, TAU)
    ctx.fillStyle = '#f8f6f0'
    ctx.fill()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)'
    ctx.lineWidth = 0.8
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(x, y, r * 0.56, 0, TAU)
    ctx.fillStyle = '#f8f6f0'
    ctx.fill()
    ctx.fillStyle = '#14181d'
    ctx.font = `bold ${Math.round(r * 0.72)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(ball.num), x, y + 0.5)
  }

  // 高光
  ctx.beginPath()
  ctx.arc(x - r * 0.36, y - r * 0.42, r * 0.24, 0, TAU)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.fill()

  // 描边
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.lineWidth = 0.9
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)'
  ctx.stroke()
}

function drawAim(ctx, game, aim) {
  const white = game.whiteBall
  if (!white || white.pocketed || !aim.dir || aim.dir.x === 0 && aim.dir.y === 0) return

  const dir = aim.dir
  const hit = raycast(white, dir, game.balls, white.id)
  const lingLength = Math.min(hit.t, 620)
  const endX = white.x + dir.x * lingLength
  const endY = white.y + dir.y * lingLength

  ctx.save()
  ctx.setLineDash([8, 7])
  ctx.lineWidth = 1.8
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.beginPath()
  ctx.moveTo(white.x + dir.x * (BALL_R + 1), white.y + dir.y * (BALL_R + 1))
  ctx.lineTo(endX, endY)
  ctx.stroke()
  ctx.restore()

  if (hit.ball) {
    // 目标球轮廓
    ctx.beginPath()
    ctx.arc(hit.ball.x, hit.ball.y, hit.ball.r + 3, 0, TAU)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    const nx = hit.ball.x - endX
    const ny = hit.ball.y - endY
    const nlen = Math.hypot(nx, ny) || 1
    const ux = nx / nlen
    const uy = ny / nlen

    // 目标球出射方向
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = 'rgba(255, 244, 170, 0.9)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(hit.ball.x, hit.ball.y)
    ctx.lineTo(hit.ball.x + ux * 150, hit.ball.y + uy * 150)
    ctx.stroke()

    // 白球碰撞后的切线方向
    const dot = dir.x * ux + dir.y * uy
    let tx = dir.x - ux * dot
    let ty = dir.y - uy * dot
    const tlen = Math.hypot(tx, ty)
    if (tlen > 0.001) {
      tx /= tlen
      ty /= tlen
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(endX, endY)
      ctx.lineTo(endX + tx * 110, endY + ty * 110)
      ctx.stroke()
    }
    ctx.setLineDash([])
  } else {
    // 库边命中点
    ctx.beginPath()
    ctx.arc(endX, endY, 3.4, 0, TAU)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.fill()
  }
}

function drawCue(ctx, game, aim) {
  const white = game.whiteBall
  if (!white || white.pocketed || !aim.dir) return
  const dir = aim.dir
  const pull = BALL_R + 8 + aim.power * 34

  ctx.save()
  ctx.translate(white.x, white.y)
  ctx.rotate(Math.atan2(dir.y, dir.x))
  // +x 方向即击球方向，球杆画在 -x 侧

  // 球杆阴影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.fillRect(-pull - 250, 2, 248, 5.4)

  // 杆身
  const shaft = ctx.createLinearGradient(-pull - 250, 0, -pull, 0)
  shaft.addColorStop(0, '#3d2312')
  shaft.addColorStop(0.7, '#b98a55')
  shaft.addColorStop(1, '#e8d3ae')
  ctx.fillStyle = shaft
  ctx.fillRect(-pull - 248, -2.6, 240, 5.2)

  // 皮头
  ctx.fillStyle = '#2f6fd0'
  ctx.fillRect(-pull, -2.6, 9, 5.2)
  ctx.restore()
}

function shade(hex, amount) {
  const value = hex.replace('#', '')
  const num = parseInt(
    value.length === 3
      ? value
          .split('')
          .map((c) => c + c)
          .join('')
      : value,
    16
  )
  let r = (num >> 16) & 0xff
  let g = (num >> 8) & 0xff
  let b = num & 0xff

  if (amount >= 0) {
    r = Math.round(r + (255 - r) * amount)
    g = Math.round(g + (255 - g) * amount)
    b = Math.round(b + (255 - b) * amount)
  } else {
    const k = 1 + amount
    r = Math.round(r * k)
    g = Math.round(g * k)
    b = Math.round(b * k)
  }
  return `rgb(${r}, ${g}, ${b})`
}
