/**
 * 本地对局历史记录（H5 落 localStorage，小程序落 Storage，双端同一套 API）
 * 只保存本机数据，不涉及任何个人信息上报。
 */

const STORAGE_KEY = 'billiards_match_history_v1'
const MAX_RECORDS = 100

export function loadHistory() {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (!raw) return []
    const list = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(list) ? list : []
  } catch (e) {
    return []
  }
}

export function saveMatch(record) {
  const list = loadHistory()
  list.unshift(record)
  const trimmed = list.slice(0, MAX_RECORDS)
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(trimmed))
  } catch (e) {
    // 存储失败时不影响对局
  }
  return trimmed
}

export function clearHistory() {
  try {
    uni.removeStorageSync(STORAGE_KEY)
  } catch (e) {
    // ignore
  }
  return []
}

/**
 * 统计：总场次、胜场、胜率、获胜局最少杆数、最长连胜
 */
export function computeStats(list) {
  const total = list.length
  let wins = 0
  let bestShots = 0
  let streak = 0
  let current = 0

  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i]
    if (!item) continue
    if (item.win) {
      wins += 1
      current += 1
      if (current > streak) streak = current
      if (item.shots > 0 && (!bestShots || item.shots < bestShots)) bestShots = item.shots
    } else {
      current = 0
    }
  }

  return {
    total,
    wins,
    rate: total ? Math.round((wins / total) * 100) : 0,
    bestShots,
    streak
  }
}
