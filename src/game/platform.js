/**
 * 跨端 Canvas 适配：小程序使用 Canvas 2D 节点 + 节点自带的 requestAnimationFrame，
 * H5 直接取 DOM canvas 元素并使用 window.requestAnimationFrame。
 */

/**
 * 获取 canvas 原生对象
 * @param {string} selector 例如 '#gameCanvas'
 * @param {Object} instance 页面/组件实例（小程序查询需要）
 */
export function getCanvasNode(selector, instance) {
  return new Promise((resolve, reject) => {
    // #ifdef H5
    const host = document.querySelector(selector)
    const el = host && host.tagName === 'CANVAS' ? host : host && host.querySelector('canvas')
    if (el) {
      resolve({ canvas: el, width: el.clientWidth, height: el.clientHeight })
    } else {
      reject(new Error('未找到 canvas 节点'))
    }
    // #endif

    // #ifndef H5
    const query = uni.createSelectorQuery().in(instance)
    query
      .select(selector)
      .fields({ node: true, size: true })
      .exec((res) => {
        const item = res && res[0]
        if (item && item.node) {
          resolve({ canvas: item.node, width: item.width, height: item.height })
        } else {
          reject(new Error('未找到 canvas 节点'))
        }
      })
    // #endif
  })
}

/**
 * 按逻辑坐标尺寸初始化画布
 */
export function setupCanvas(canvas, cssWidth, cssHeight, designWidth, designHeight) {
  // #ifdef H5
  // uni-app H5 的 Canvas 2D context 自带 DPR 适配（uni-canvas 的 hidpi 包装会把
  // canvas.width 设为 CSS 宽度 * devicePixelRatio 并按比例缩放绘制），
  // 这里若再乘一次 DPR，手机上画面会被二次放大而超出画布。
  canvas.style.width = cssWidth + 'px'
  canvas.style.height = cssHeight + 'px'
  canvas.style.display = 'block'

  const ctx = canvas.getContext('2d')
  const scale = cssWidth / designWidth
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  return { ctx, dpr: 1, scale }
  // #endif

  // #ifndef H5
  const dpr = getPixelRatio()
  const pixelWidth = Math.round(cssWidth * dpr)
  const pixelHeight = Math.round(cssHeight * dpr)

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }

  const ctx = canvas.getContext('2d')
  const scaleX = pixelWidth / designWidth
  const scaleY = pixelHeight / designHeight
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)
  return { ctx, dpr, scale: scaleX }
  // #endif
}

export function getPixelRatio() {
  // #ifdef H5
  return Math.min(window.devicePixelRatio || 1, 2.5)
  // #endif
  // #ifndef H5
  try {
    const info = uni.getSystemInfoSync()
    return Math.min(info.pixelRatio || 2, 3)
  } catch (e) {
    return 2
  }
  // #endif
}

export function getRaf(canvas) {
  if (canvas && typeof canvas.requestAnimationFrame === 'function') {
    return (cb) => canvas.requestAnimationFrame(cb)
  }
  // #ifdef H5
  return (cb) => window.requestAnimationFrame(cb)
  // #endif
  // #ifndef H5
  return (cb) => setTimeout(() => cb(Date.now()), 16)
  // #endif
}

export function cancelRaf(canvas, id) {
  if (canvas && typeof canvas.cancelAnimationFrame === 'function') {
    canvas.cancelAnimationFrame(id)
    return
  }
  // #ifdef H5
  window.cancelAnimationFrame(id)
  return
  // #endif
  // #ifndef H5
  clearTimeout(id)
  // #endif
}
