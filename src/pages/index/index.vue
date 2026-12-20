<template>
  <view class="page" :class="{ landscape: isLandscape }">
    <view class="topbar" :style="topbarStyle">
      <view class="title-row">
        <text class="title">桌球大师</text>
        <text class="subtitle">{{ mode === 'ai' ? '人机对战' : '双人同屏' }}</text>
      </view>

      <view class="players">
        <view class="player" :class="{ active: hud.players[0].active }">
          <view class="p-head">
            <text class="p-name">{{ hud.players[0].name }}</text>
            <text v-if="hud.players[0].active" class="p-turn">击球中</text>
          </view>
          <text class="p-group">{{ hud.players[0].group }}</text>
          <text class="p-remain">剩 {{ hud.players[0].remaining }} 球</text>
        </view>

        <view class="vs">VS</view>

        <view class="player" :class="{ active: hud.players[1].active }">
          <view class="p-head">
            <text class="p-name">{{ hud.players[1].name }}</text>
            <text v-if="hud.players[1].active" class="p-turn">击球中</text>
          </view>
          <text class="p-group">{{ hud.players[1].group }}</text>
          <text class="p-remain">剩 {{ hud.players[1].remaining }} 球</text>
        </view>
      </view>

      <view class="meta">
        <text>杆数 {{ hud.shots }}</text>
        <text>用时 {{ hud.time }}</text>
      </view>
    </view>

    <view class="stage">
      <canvas
        id="gameCanvas"
        type="2d"
        class="board"
        :style="canvasStyle"
        @touchstart.stop.prevent="onTouchStart"
        @touchmove.stop.prevent="onTouchMove"
        @touchend.stop.prevent="onTouchEnd"
        @touchcancel.stop.prevent="onTouchEnd"
      ></canvas>

      <view v-if="tip.visible" class="float-tip">{{ tip.text }}</view>

      <view v-if="aim.power > 0" class="power">
        <view class="power-fill" :style="{ width: Math.round(aim.power * 100) + '%' }"></view>
      </view>

      <view v-if="hud.matchOver" class="overlay">
        <view class="card">
          <text class="card-title">{{ hud.resultTitle }}</text>
          <text class="card-sub">{{ hud.resultSub }}</text>
          <view class="result">
            <view class="result-item">
              <text class="result-value">{{ hud.players[0].remaining }}</text>
              <text class="result-label">{{ hud.players[0].name }}剩余</text>
            </view>
            <view class="result-item">
              <text class="result-value">{{ hud.players[1].remaining }}</text>
              <text class="result-label">{{ hud.players[1].name }}剩余</text>
            </view>
            <view class="result-item">
              <text class="result-value">{{ hud.shots }}</text>
              <text class="result-label">总杆数</text>
            </view>
          </view>
          <view class="card-btn" @click="restart">再来一局</view>
        </view>
      </view>
    </view>

    <view class="footer">
      <text class="hint">{{ hintText }}</text>
      <view class="actions">
        <view class="btn" @click="restart">重新开局</view>
        <view class="btn ghost" @click="openModePicker">换模式</view>
        <view class="btn ghost" @click="openHistory">历史</view>
        <view class="btn ghost" @click="showRules = true">玩法</view>
      </view>
    </view>

    <view v-if="showHistory" class="rules-mask" @click="showHistory = false">
      <view class="rules history-panel" @click.stop>
        <view class="history-head">
          <text class="rules-title">历史记录</text>
          <text class="history-clear" @click="clearHistoryData">清空</text>
        </view>

        <view class="history-stats">
          <view class="hs-item">
            <text class="hs-value">{{ historyStats.total }}</text>
            <text class="hs-label">总场次</text>
          </view>
          <view class="hs-item">
            <text class="hs-value">{{ historyStats.rate }}%</text>
            <text class="hs-label">胜率</text>
          </view>
          <view class="hs-item">
            <text class="hs-value">{{ historyStats.bestShots || '-' }}</text>
            <text class="hs-label">最少杆数</text>
          </view>
          <view class="hs-item">
            <text class="hs-value">{{ historyStats.streak }}</text>
            <text class="hs-label">最长连胜</text>
          </view>
        </view>

        <scroll-view scroll-y class="history-list">
          <view v-for="item in historyList" :key="item.id" class="history-row">
            <view class="hr-left">
              <text class="hr-result" :class="{ win: item.win }">{{ item.win ? '胜' : '负' }}</text>
              <view class="hr-info">
                <text class="hr-mode">
                  {{ item.mode === 'ai' ? '人机' : '双人' }} · {{ item.players[0] }} vs {{ item.players[1] }} · {{ item.winnerName }}胜
                </text>
                <text class="hr-time">{{ formatDate(item.at) }}</text>
              </view>
            </view>
            <view class="hr-right">
              <text class="hr-shots">{{ item.shots }} 杆</text>
              <text class="hr-dur">{{ formatTime(item.duration) }}</text>
            </view>
          </view>
          <view v-if="historyList.length === 0" class="history-empty">
            还没有对局记录，打完一局再来看看
          </view>
        </scroll-view>

        <view class="card-btn" @click="showHistory = false">关闭</view>
      </view>
    </view>

    <view v-if="showModePicker" class="rules-mask">
      <view class="rules" @click.stop>
        <text class="rules-title">选择对战模式</text>
        <text class="rules-line">经典 8 球规则：开球后第一颗进球决定分组，清完自己组后再打进 8 号球才算获胜。</text>
        <view class="mode-btn" @click="startMode('ai')">人机对战</view>
        <view class="mode-btn ghost" @click="startMode('pvp')">双人同屏</view>
        <view v-if="modePickerCancelable" class="mode-btn text" @click="showModePicker = false">
          继续当前对局
        </view>
      </view>
    </view>

    <view v-if="showRules" class="rules-mask" @click="showRules = false">
      <view class="rules" @click.stop>
        <text class="rules-title">8 球玩法</text>
        <text class="rules-line">1. 在白球后方按住并向后拖动，松手击球，拖动越远力度越大。</text>
        <text class="rules-line">2. 开球后第一颗入袋的目标球决定你的分组：1-7 为实心，9-15 为花纹。</text>
        <text class="rules-line">3. 打进自己组的球可以继续击球；打空、白球落袋或打进对方球则换手。</text>
        <text class="rules-line">4. 打完自己组全部球后，再打进 8 号球才获胜；自己组还有球时打进 8 号球，或 8 号球与白球同时落袋，都直接判负。</text>
        <view class="card-btn" @click="showRules = false">知道了</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { onReady, onUnload, onHide, onShow, onResize } from '@dcloudio/uni-app'
import { TABLE_H, TABLE_W } from '../../game/constants'
import { BilliardsGame, MODE } from '../../game/game'
import { planShot } from '../../game/ai'
import { clearHistory, computeStats, loadHistory, saveMatch } from '../../game/history'
import { render } from '../../game/renderer'
import { cancelRaf, getCanvasNode, getRaf, setupCanvas } from '../../game/platform'

const instance = getCurrentInstance()
const topPad = ref(0)
const showRules = ref(false)
const showHistory = ref(false)
const showModePicker = ref(true)
const modePickerCancelable = ref(false)
const mode = ref(MODE.AI)
const isLandscape = ref(false)
const canvasW = ref(300)
const canvasH = ref(160)

const historyList = ref([])
const historyStats = reactive({ total: 0, wins: 0, rate: 0, bestShots: 0, streak: 0 })

const hud = reactive({
  players: [
    { name: '你', group: '未分组', remaining: 15, active: true },
    { name: '电脑', group: '未分组', remaining: 15, active: false }
  ],
  shots: 0,
  time: '00:00',
  moving: false,
  matchOver: false,
  resultTitle: '',
  resultSub: ''
})

const aim = reactive({
  active: false,
  startX: 0,
  startY: 0,
  power: 0,
  dir: { x: 0, y: 0 }
})

const tip = reactive({ visible: false, text: '' })

const canvasStyle = computed(() => `width: ${canvasW.value}px; height: ${canvasH.value}px;`)

// 横屏紧凑布局下顶部整行让给球桌，玩家信息改为左侧竖排（fixed）
const topbarStyle = computed(() =>
  isLandscape.value ? '' : `padding-top: ${topPad.value}px;`
)

const hintText = computed(() => {
  const stats = isLandscape.value ? `杆数 ${hud.shots} · 用时 ${hud.time} · ` : ''
  if (hud.matchOver) return `${stats}本局结束`
  if (hud.moving) return `${stats}球正在滚动…`
  if (aim.active) return `${stats}松手击球`
  if (mode.value === MODE.AI && hud.players[1].active) return `${stats}电脑正在瞄准…`
  return `${stats}在白球后方按住拖动，松手击球`
})

let canvasEl = null
let gameCtx = null
let game = null
let rafFn = null
let rafId = 0
let lastFrame = 0
let dpr = 2
let inited = false
let initializing = false
let initRetry = 0
let retryTimer = null
let tipTimer = null
let aiTimer = null
let loopRunning = false

const cssScale = () => canvasW.value / TABLE_W

function formatTime(seconds) {
  const total = Math.floor(seconds || 0)
  const m = String(Math.floor(total / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${m}:${s}`
}

function formatDate(timestamp) {
  const date = new Date(timestamp)
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`
}

function showTip(text) {
  tip.text = text
  tip.visible = true
  if (tipTimer) clearTimeout(tipTimer)
  tipTimer = setTimeout(() => {
    tip.visible = false
  }, 1000)
}

function vibrate() {
  // #ifdef MP-WEIXIN
  if (typeof uni.vibrateShort === 'function') {
    uni.vibrateShort({ type: 'light' })
  }
  // #endif
}

function createGame() {
  game = new BilliardsGame({
    mode: mode.value,
    onPocket(ball) {
      if (ball.num === 0) {
        showTip('白球落袋')
      } else if (ball.num === 8) {
        showTip('8 号球入袋')
      } else {
        showTip(`${ball.num} 号球入袋`)
      }
      vibrate()
    },
    onTurnChange() {
      scheduleAI()
    },
    onSettle() {
      scheduleAI()
    }
  })
}

function clearAI() {
  if (aiTimer) {
    clearTimeout(aiTimer)
    aiTimer = null
  }
}

function scheduleAI() {
  clearAI()
  if (!game || game.matchOver || game.moving) return
  if (!game.isAITurn) return

  aiTimer = setTimeout(() => {
    aiTimer = null
    runAIShot()
  }, 900)
}

function runAIShot() {
  if (!game || game.matchOver || !game.canShoot() || !game.isAITurn) return

  const plan = planShot({
    balls: game.balls,
    white: game.whiteBall,
    group: game.currentPlayer.group
  })

  aim.active = true
  aim.dir = { x: plan.dir.x, y: plan.dir.y }
  aim.power = plan.power

  aiTimer = setTimeout(() => {
    aiTimer = null
    if (!game || game.matchOver) {
      resetAim()
      return
    }
    const dir = { x: aim.dir.x, y: aim.dir.y }
    const power = aim.power
    resetAim()
    game.shoot(dir, power)
  }, 650)
}

function resetAim() {
  aim.active = false
  aim.power = 0
  aim.dir = { x: 0, y: 0 }
}

function applySize() {
  const sys = uni.getSystemInfoSync()
  let padTop = (sys.statusBarHeight || 0) + 8

  // 小程序右上角有胶囊按钮，标题需要放在胶囊下方，避免重叠
  // #ifdef MP-WEIXIN
  try {
    const menu = uni.getMenuButtonBoundingClientRect()
    if (menu && menu.bottom) padTop = menu.bottom + 6
  } catch (e) {
    // ignore
  }
  // #endif

  topPad.value = padTop

  const winWidth = sys.windowWidth || 375
  const winHeight = sys.windowHeight || 667
  // 手机横屏（高度较矮）时进入紧凑布局：玩家信息竖排到左侧，顶部高度全部让给球桌
  const compact = winWidth > winHeight && winHeight < 520
  isLandscape.value = compact

  // 左侧信息栏宽度（含间距），横屏时从球桌可用宽度中扣除
  const sideWidth = compact ? 124 : 0
  const maxW = Math.min(winWidth - 20 - sideWidth, 720)
  // 横屏顶部不再占位，底部只留提示行 + 按钮；竖屏保持信息区预留
  const reserved = compact ? 66 : 260
  const maxH = Math.max(winHeight - (compact ? 0 : padTop) - reserved, 120)
  const width = Math.max(200, Math.min(maxW, maxH * (TABLE_W / TABLE_H)))

  canvasW.value = Math.floor(width)
  canvasH.value = Math.floor(width * (TABLE_H / TABLE_W))
}

async function initGame() {
  if (inited || initializing) return
  initializing = true

  applySize()
  if (!game) createGame()

  await nextTick()
  let node = null
  try {
    node = await getCanvasNode('#gameCanvas', instance && instance.proxy)
  } catch (e) {
    node = null
  }

  // 小程序 onMounted 可能早于 onReady，节点未就绪时重试
  if (!node || !node.canvas) {
    initializing = false
    if (initRetry < 3) {
      initRetry += 1
      retryTimer = setTimeout(initGame, 300)
    } else {
      uni.showToast({ title: '画布初始化失败', icon: 'none' })
    }
    return
  }

  canvasEl = node.canvas
  const info = setupCanvas(canvasEl, canvasW.value, canvasH.value, TABLE_W, TABLE_H)
  info.ctx._billScale = info.scale
  gameCtx = info.ctx
  dpr = info.dpr
  rafFn = getRaf(canvasEl)

  inited = true
  initializing = false

  bindDesktopEvents()
  draw()
  syncHud()
  startLoop()
}

function ensureCanvas() {
  if (!canvasEl) return null

  // H5 端 canvas 的像素尺寸由 uni-canvas 组件按 DPR 管理，这里只保证 context 已初始化
  // #ifdef H5
  if (!gameCtx) {
    const info = setupCanvas(canvasEl, canvasW.value, canvasH.value, TABLE_W, TABLE_H)
    info.ctx._billScale = info.scale
    gameCtx = info.ctx
  }
  return gameCtx
  // #endif

  // #ifndef H5
  const needW = Math.round(canvasW.value * dpr)
  const needH = Math.round(canvasH.value * dpr)
  if (!gameCtx || canvasEl.width !== needW || canvasEl.height !== needH) {
    const info = setupCanvas(canvasEl, canvasW.value, canvasH.value, TABLE_W, TABLE_H)
    info.ctx._billScale = info.scale
    gameCtx = info.ctx
  }
  return gameCtx
  // #endif
}

function draw() {
  if (!game) return
  const ctx = ensureCanvas()
  if (!ctx) return
  render(ctx, game, aim)
}

function groupLabel(group) {
  if (group === 'solid') return '实心 1-7'
  if (group === 'stripe') return '花纹 9-15'
  return '未分组'
}

function recordMatch() {
  if (!game || !game.matchOver) return
  const p0 = game.players[0]
  const p1 = game.players[1]
  saveMatch({
    id: `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`,
    at: Date.now(),
    mode: game.mode,
    win: game.winner === 0,
    winnerName: game.players[game.winner].name,
    reason: game.endReason,
    players: [p0.name, p1.name],
    groups: [groupLabel(p0.group), groupLabel(p1.group)],
    shots: game.shots,
    duration: Math.round(game.elapsed),
    remaining: [game.playerRemaining(0), game.playerRemaining(1)]
  })
}

function openHistory() {
  const list = loadHistory().map((item) => ({
    ...item,
    winnerName: item.winnerName || (item.win ? '你' : '对方')
  }))
  historyList.value = list
  Object.assign(historyStats, computeStats(list))
  showHistory.value = true
}

function clearHistoryData() {
  uni.showModal({
    title: '清空历史记录',
    content: '确定删除全部对局记录吗？',
    success: (res) => {
      if (!res.confirm) return
      clearHistory()
      historyList.value = []
      Object.assign(historyStats, computeStats([]))
    }
  })
}

function syncHud() {
  if (!game) return

  if (hud.shots !== game.shots) hud.shots = game.shots
  if (hud.moving !== game.moving) hud.moving = game.moving
  const timeText = formatTime(game.elapsed)
  if (hud.time !== timeText) hud.time = timeText

  for (let i = 0; i < 2; i++) {
    const player = game.players[i]
    const item = hud.players[i]
    if (item.name !== player.name) item.name = player.name
    const label = groupLabel(player.group)
    if (item.group !== label) item.group = label
    const remaining = game.playerRemaining(i)
    if (item.remaining !== remaining) item.remaining = remaining
    const active = game.turn === i && !game.matchOver
    if (item.active !== active) item.active = active
  }

  if (hud.matchOver !== game.matchOver) {
    const finished = game.matchOver
    hud.matchOver = game.matchOver
    if (finished) {
      const winner = game.players[game.winner]
      const reason = game.endReason
      let detail = '8 号球拿下本局'
      if (reason === 'eight-early') {
        detail = '8 号球提前入袋，本局判负'
      } else if (reason === 'eight-white') {
        detail = '8 号球与白球同时落袋，本局判负'
      } else if (mode.value === MODE.AI) {
        detail = game.winner === 0 ? '8 号球稳稳拿下' : '电脑清台成功'
      }

      if (mode.value === MODE.AI) {
        hud.resultTitle = game.winner === 0 ? '你赢了！' : '电脑赢了'
      } else {
        hud.resultTitle = `${winner.name} 获胜`
      }
      hud.resultSub = detail
      recordMatch()
    } else {
      hud.resultTitle = ''
      hud.resultSub = ''
    }
  }
}

function startLoop() {
  if (!rafFn || loopRunning) return
  loopRunning = true
  lastFrame = 0

  const loop = (timestamp) => {
    if (!loopRunning) return
    const now = typeof timestamp === 'number' ? timestamp : Date.now()
    const dt = lastFrame ? (now - lastFrame) / 1000 : 0
    lastFrame = now

    if (game) game.update(dt)
    draw()
    syncHud()
    rafId = rafFn(loop)
  }

  rafId = rafFn(loop)
}

function stopLoop() {
  loopRunning = false
  if (rafFn && rafId) cancelRaf(canvasEl, rafId)
  rafId = 0
}

function touchToLogic(event, fallback) {
  const touches = (event && event.touches) || []
  const changed = (event && event.changedTouches) || []
  const point = touches[0] || changed[0] || fallback
  if (!point) return null

  // #ifdef H5
  if (canvasEl) {
    const rect = canvasEl.getBoundingClientRect()
    const scale = rect.width / TABLE_W || cssScale()
    const clientX = point.clientX != null ? point.clientX : point.x
    const clientY = point.clientY != null ? point.clientY : point.y
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }
  }
  // #endif

  // #ifndef H5
  const x = point.x != null ? point.x : point.clientX
  const y = point.y != null ? point.y : point.clientY
  const scale = cssScale()
  return { x: x / scale, y: y / scale }
  // #endif
}

function canHumanPlay() {
  return !!game && game.canShoot() && !game.isAITurn
}

function startAim(position) {
  if (!position || !canHumanPlay()) return
  aim.active = true
  aim.startX = position.x
  aim.startY = position.y
  aim.power = 0
  aim.dir = { x: 0, y: 0 }
}

function updateAim(position) {
  if (!aim.active || !position) return
  const dx = aim.startX - position.x
  const dy = aim.startY - position.y
  const dist = Math.hypot(dx, dy)
  if (dist < 3) {
    aim.power = 0
    aim.dir = { x: 0, y: 0 }
    return
  }
  aim.dir = { x: dx / dist, y: dy / dist }
  aim.power = Math.min(1, dist / 240)
}

function endAim(position) {
  if (!aim.active) return
  if (position) updateAim(position)

  const dir = aim.dir
  const power = aim.power
  resetAim()

  if (game && canHumanPlay() && power > 0.03 && (dir.x !== 0 || dir.y !== 0)) {
    game.shoot(dir, power)
  }
}

function onTouchStart(event) {
  startAim(touchToLogic(event))
}

function onTouchMove(event) {
  updateAim(touchToLogic(event))
}

function onTouchEnd(event) {
  endAim(touchToLogic(event))
}

let desktopHandlers = null

function bindDesktopEvents() {
  // #ifdef H5
  if (desktopHandlers || !canvasEl) return

  // uni-app H5 的 canvas 组件内部会覆盖一层透明 div，鼠标事件需绑定在组件宿主上
  const host = document.querySelector('#gameCanvas') || canvasEl

  const toPoint = (e) => ({ clientX: e.clientX, clientY: e.clientY })
  const onDown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    startAim(touchToLogic(null, toPoint(e)))
  }
  const onMove = (e) => {
    if (!aim.active) return
    e.preventDefault()
    updateAim(touchToLogic(null, toPoint(e)))
  }
  const onUp = (e) => {
    if (!aim.active) return
    endAim(touchToLogic(null, toPoint(e)))
  }

  desktopHandlers = { host, onDown, onMove, onUp }
  host.addEventListener('mousedown', onDown)
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
  window.addEventListener('resize', handleResize)
  // #endif
}

function unbindDesktopEvents() {
  // #ifdef H5
  if (desktopHandlers) {
    desktopHandlers.host.removeEventListener('mousedown', desktopHandlers.onDown)
    window.removeEventListener('mousemove', desktopHandlers.onMove)
    window.removeEventListener('mouseup', desktopHandlers.onUp)
    desktopHandlers = null
  }
  window.removeEventListener('resize', handleResize)
  // #endif
}

function handleResize() {
  // #ifdef H5
  const oldW = canvasW.value
  applySize()
  if (oldW !== canvasW.value) {
    if (canvasEl) {
      const info = setupCanvas(canvasEl, canvasW.value, canvasH.value, TABLE_W, TABLE_H)
      info.ctx._billScale = info.scale
      gameCtx = info.ctx
      dpr = info.dpr
    }
    draw()
  }
  // #endif
}

function openModePicker() {
  modePickerCancelable.value = true
  showModePicker.value = true
}

function startMode(nextMode) {
  mode.value = nextMode
  showModePicker.value = false
  modePickerCancelable.value = true
  clearAI()
  resetAim()
  if (!game) {
    createGame()
  } else {
    game.reset(nextMode)
  }
  hud.matchOver = false
  hud.resultTitle = ''
  hud.resultSub = ''
  draw()
  syncHud()
  if (!loopRunning) startLoop()
  scheduleAI()
}

function restart() {
  clearAI()
  resetAim()
  showRules.value = false
  tip.visible = false

  if (!game) {
    createGame()
  } else {
    game.reset(mode.value)
  }

  hud.matchOver = false
  hud.resultTitle = ''
  hud.resultSub = ''
  draw()
  syncHud()
  if (!loopRunning) startLoop()
  scheduleAI()
}

onReady(() => {
  initGame()
})

onMounted(() => {
  initGame()
})

onShow(() => {
  if (inited) {
    startLoop()
    scheduleAI()
  }
})

// 小程序旋屏后重新计算画布尺寸
// #ifndef H5
onResize(() => {
  applySize()
  if (canvasEl) {
    const info = setupCanvas(canvasEl, canvasW.value, canvasH.value, TABLE_W, TABLE_H)
    info.ctx._billScale = info.scale
    gameCtx = info.ctx
    dpr = info.dpr
  }
  draw()
})
// #endif

onHide(() => {
  stopLoop()
  clearAI()
})

onUnload(() => {
  stopLoop()
  clearAI()
  unbindDesktopEvents()
  if (retryTimer) clearTimeout(retryTimer)
})

onUnmounted(() => {
  stopLoop()
  clearAI()
  unbindDesktopEvents()
  if (retryTimer) clearTimeout(retryTimer)
  if (tipTimer) clearTimeout(tipTimer)
})
</script>

<style>
.page {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: radial-gradient(circle at 50% 0%, #17263f 0%, #0b1220 55%, #070c16 100%);
  color: #e8eef7;
  overflow: hidden;
}

.topbar {
  width: 100%;
  padding-left: 12px;
  padding-right: 12px;
  padding-bottom: 4px;
}

.title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #f2f6ff;
}

.subtitle {
  font-size: 12px;
  color: #8fa3bf;
}

.players {
  display: flex;
  align-items: stretch;
  margin-top: 10px;
}

.player {
  flex: 1;
  padding: 7px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid transparent;
  display: flex;
  flex-direction: column;
}

.player.active {
  background: rgba(53, 208, 127, 0.14);
  border-color: rgba(53, 208, 127, 0.55);
}

.p-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.p-name {
  font-size: 13px;
  font-weight: 700;
  color: #eaf2ff;
}

.p-turn {
  font-size: 9px;
  color: #35d07f;
}

.p-group {
  font-size: 10px;
  color: #8fa3bf;
  margin-top: 4px;
}

.p-remain {
  font-size: 11px;
  color: #f7d774;
  margin-top: 2px;
}

.vs {
  width: 26px;
  font-size: 10px;
  color: #5c7089;
  display: flex;
  align-items: center;
  justify-content: center;
}

.meta {
  display: flex;
  justify-content: space-between;
  padding: 7px 2px 0;
  font-size: 11px;
  color: #8fa3bf;
}

.stage {
  position: relative;
  margin-top: auto;
  margin-bottom: auto;
  display: flex;
  justify-content: center;
}

.board {
  border-radius: 14px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.5);
}

.float-tip {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  padding: 4px 14px;
  border-radius: 14px;
  background: rgba(12, 20, 34, 0.86);
  border: 1px solid rgba(247, 215, 116, 0.5);
  color: #f7d774;
  font-size: 13px;
}

.power {
  position: absolute;
  left: 6%;
  right: 6%;
  bottom: -8px;
  height: 7px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.power-fill {
  height: 100%;
  border-radius: 6px;
  background: linear-gradient(90deg, #35d07f, #f7d774, #e0574b);
  transition: width 0.06s linear;
}

.overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 14px;
  background: rgba(6, 12, 22, 0.86);
  display: flex;
  align-items: center;
  justify-content: center;
}

.card {
  width: 250px;
  padding: 16px 14px;
  border-radius: 14px;
  background: linear-gradient(160deg, #1c3a2c, #12241f);
  border: 1px solid rgba(110, 224, 170, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.card-title {
  font-size: 18px;
  font-weight: 700;
  color: #7fe3b2;
}

.card-sub {
  font-size: 11px;
  color: #9db7ab;
  margin-top: 4px;
}

.result {
  width: 100%;
  display: flex;
  margin-top: 12px;
}

.result-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.result-value {
  font-size: 16px;
  font-weight: 700;
  color: #f7d774;
}

.result-label {
  font-size: 10px;
  color: #9db7ab;
}

.card-btn {
  margin-top: 14px;
  padding: 8px 26px;
  border-radius: 18px;
  background: linear-gradient(135deg, #35d07f, #1f8d55);
  color: #042c1b;
  font-size: 13px;
  font-weight: 700;
}

.footer {
  width: 100%;
  padding: 14px 16px calc(18px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  align-items: center;
}

.hint {
  font-size: 12px;
  color: #8fa3bf;
  margin-bottom: 10px;
}

.actions {
  display: flex;
}

.btn {
  margin: 0 4px;
  padding: 7px 12px;
  border-radius: 20px;
  background: linear-gradient(135deg, #2f9e6b, #1b7a4f);
  color: #eafff4;
  font-size: 11px;
  font-weight: 600;
}

.btn.ghost {
  background: rgba(255, 255, 255, 0.1);
  color: #cfdcf0;
}

.rules-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(4, 8, 16, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99;
}

.rules {
  width: 82%;
  max-width: 420px;
  padding: 18px;
  border-radius: 16px;
  background: #16233a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
}

.rules-title {
  font-size: 16px;
  font-weight: 700;
  color: #f2f6ff;
  margin-bottom: 10px;
}

.rules-line {
  font-size: 12px;
  line-height: 19px;
  color: #b3c4db;
  margin-bottom: 6px;
}

.mode-btn {
  margin-top: 10px;
  padding: 11px 0;
  border-radius: 12px;
  text-align: center;
  font-size: 14px;
  font-weight: 700;
  background: linear-gradient(135deg, #35d07f, #1f8d55);
  color: #042c1b;
}

.mode-btn.ghost {
  background: rgba(255, 255, 255, 0.1);
  color: #cfe0f5;
  font-weight: 600;
}

.mode-btn.text {
  background: transparent;
  color: #8fa3bf;
  font-size: 12px;
  font-weight: 400;
  margin-top: 4px;
}

.rules .card-btn {
  align-self: center;
}

.history-panel {
  max-height: 80vh;
}

.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.history-clear {
  font-size: 11px;
  color: #e0574b;
  padding: 4px 6px;
}

.history-stats {
  display: flex;
  margin-top: 8px;
}

.hs-item {
  flex: 1;
  margin: 0 3px;
  padding: 6px 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.05);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.hs-value {
  font-size: 15px;
  font-weight: 700;
  color: #f7d774;
}

.hs-label {
  font-size: 9px;
  color: #8fa3bf;
  margin-top: 2px;
}

.history-list {
  margin-top: 10px;
  height: 240px;
}

.history-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 2px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.hr-left {
  flex: 1;
  display: flex;
  align-items: center;
}

.hr-result {
  width: 26px;
  height: 26px;
  line-height: 26px;
  border-radius: 13px;
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: #ffd7d7;
  background: rgba(224, 87, 75, 0.22);
  margin-right: 10px;
}

.hr-result.win {
  color: #b9ffd9;
  background: rgba(53, 208, 127, 0.25);
}

.hr-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.hr-mode {
  font-size: 11px;
  color: #d7e2f2;
}

.hr-time {
  font-size: 10px;
  color: #7387a1;
  margin-top: 2px;
}

.hr-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.hr-shots {
  font-size: 11px;
  color: #f7d774;
}

.hr-dur {
  font-size: 10px;
  color: #7387a1;
  margin-top: 2px;
}

.history-empty {
  padding: 30px 0;
  text-align: center;
  font-size: 12px;
  color: #7387a1;
}

/* 手机横屏紧凑布局：顶部整行让给球桌，玩家卡竖排到左侧信息栏 */
.page.landscape .topbar {
  height: 0;
  padding: 0;
  overflow: visible;
}

.page.landscape .title-row,
.page.landscape .meta {
  display: none;
}

.page.landscape .players {
  position: fixed;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 112px;
  margin: 0;
  display: flex;
  flex-direction: column;
  z-index: 5;
}

.page.landscape .players .vs {
  display: none;
}

.page.landscape .players .player {
  width: 100%;
  flex: none;
  padding: 6px 8px;
  margin-bottom: 10px;
}

.page.landscape .players .player:last-child {
  margin-bottom: 0;
}

.page.landscape .p-turn,
.page.landscape .p-group {
  display: none;
}

.page.landscape .p-remain {
  margin-top: 1px;
  font-size: 10px;
}

.page.landscape .stage {
  padding-left: 124px;
  margin: auto 0;
}

.page.landscape .overlay {
  left: 124px;
}

.page.landscape .footer {
  padding-top: 4px;
  padding-bottom: calc(6px + env(safe-area-inset-bottom));
}

.page.landscape .actions .btn {
  padding: 5px 12px;
  font-size: 11px;
}
</style>
