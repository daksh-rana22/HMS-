/**
 * Homepage Product Banners API Service
 * Connects directly to backend REST API: /it/api/v1/omedo/websites/banners
 */

import { http, API_ENDPOINTS, API_BASE_URL } from './apiClient'
import { getAuthHeaders } from './auth.service'

const BANNER_DURATION_STORAGE_KEY = 'omedo_banner_slide_duration'

function notifyBannersUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('omedo_banners_updated'))
  }
}

export function getBannerSlideDuration() {
  try {
    const raw = localStorage.getItem(BANNER_DURATION_STORAGE_KEY)
    const parsed = Number(raw)
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 60) return parsed
  } catch {
    // Ignore
  }
  return 5
}

export function saveBannerSlideDuration(seconds) {
  const safeVal = Math.max(1, Math.min(60, Number(seconds) || 5))
  try {
    localStorage.setItem(BANNER_DURATION_STORAGE_KEY, String(safeVal))
  } catch {
    // Ignore
  }
  notifyBannersUpdated()
  return safeVal
}

/**
 * Resolve backend banner image URLs such as `/v1/omedo/websites/banners/1/image`
 * into full gateway URLs `https://api.omedosoft.com/it/api/v1/omedo/websites/banners/1/image`.
 */
export function resolveBannerImageUrl(rawUrl, id) {
  if (rawUrl && typeof rawUrl === 'string') {
    const trimmed = rawUrl.trim()
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('blob:')
    ) {
      return trimmed
    }
    if (trimmed.startsWith('/it/api/')) {
      return `${API_BASE_URL}${trimmed}`
    }
    if (trimmed.startsWith('/v1/')) {
      return `${API_BASE_URL}/it/api${trimmed}`
    }
    if (trimmed.startsWith('/')) {
      return `${API_BASE_URL}/it/api${trimmed}`
    }
  }
  if (id !== undefined && id !== null) {
    return `${API_ENDPOINTS.BANNERS}/${id}/image`
  }
  return ''
}

export function normalizeBannerRecord(b, idx = 0) {
  const id = b.id ?? b.banner_id ?? idx + 1
  const rawImage = b.image_url || b.imageUrl || b.image_base64 || ''
  return {
    id,
    title: (b.banner_title || b.bannerTitle || b.title || 'Homepage Banner').trim(),
    description: b.description || '',
    sort_order: Number(b.sort_order ?? b.sortOrder ?? b.display_order ?? idx + 1),
    is_active:
      b.is_active !== undefined
        ? Boolean(b.is_active)
        : b.isActive !== undefined
        ? Boolean(b.isActive)
        : true,
    image_url: resolveBannerImageUrl(rawImage, id),
  }
}

/**
 * Fetch banners from backend API (public endpoint)
 * @param {Object} [params]
 * @param {boolean} [params.isActive] - Optional filter: true = active only, false = inactive only
 */
export async function fetchBanners({ isActive } = {}) {
  try {
    const query =
      isActive !== undefined && isActive !== null ? `?isActive=${Boolean(isActive)}` : ''
    const data = await http.get(`${API_ENDPOINTS.BANNERS}${query}`, {
      headers: getAuthHeaders(),
      skipAuth: true,
      requireAuth: false,
    })
    let list = []
    if (Array.isArray(data)) list = data
    else if (data && Array.isArray(data.data)) list = data.data
    else if (data && Array.isArray(data.content)) list = data.content
    else if (data && Array.isArray(data.results)) list = data.results

    const normalized = list
      .map(normalizeBannerRecord)
      .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
    return { success: true, list: normalized }
  } catch (err) {
    console.warn('fetchBanners error:', err?.message || err)
    return { success: false, list: [], error: err?.message }
  }
}

/**
 * Helper to build multipart FormData for banner create/update
 */
function buildBannerFormData({ title, sort_order, is_active, file }) {
  const formData = new FormData()
  formData.append('bannerTitle', (title || 'Homepage Banner').trim())
  formData.append('sortOrder', String(Math.max(1, Number(sort_order) || 1)))
  formData.append('isActive', String(Boolean(is_active)))
  if (file) formData.append('file', file)
  return formData
}

/**
 * Rebalance banner sort orders so every banner has a unique sequential order (1, 2, 3...)
 * and no two banners share the same sort_order.
 */
async function rebalanceBannerSortOrders(priorityId, desiredOrder) {
  const { list } = await fetchBanners()
  if (!list || list.length === 0) return list

  const others = list
    .filter((b) => String(b.id) !== String(priorityId))
    .sort((a, b) => Number(a.sort_order) - Number(b.sort_order) || Number(a.id) - Number(b.id))

  const priorityItem = list.find((b) => String(b.id) === String(priorityId))
  const ordered = [...others]

  if (priorityItem) {
    const targetIdx = Math.max(0, Math.min(ordered.length, (Number(desiredOrder) || 1) - 1))
    ordered.splice(targetIdx, 0, priorityItem)
  }

  const updates = []
  ordered.forEach((b, idx) => {
    const targetOrder = idx + 1
    if (Number(b.sort_order) !== targetOrder) {
      const fd = buildBannerFormData({
        title: b.title,
        sort_order: targetOrder,
        is_active: b.is_active,
      })
      updates.push(http.put(`${API_ENDPOINTS.BANNERS}/${b.id}`, fd, { isFormData: true }))
    }
  })

  if (updates.length > 0) {
    await Promise.all(updates)
  }
}

/**
 * Create a new banner on backend API
 * POST /it/api/v1/omedo/websites/banners
 * Multipart fields: bannerTitle, sortOrder, isActive, file
 */
export async function createBanner({
  title,
  sort_order = 1,
  is_active = true,
  file,
}) {
  const targetOrder = Math.max(1, Number(sort_order) || 1)
  const formData = buildBannerFormData({ title, sort_order: targetOrder, is_active, file })

  const res = await http.post(API_ENDPOINTS.BANNERS, formData, { isFormData: true })
  const createdId = res?.data?.id ?? res?.data?.banner_id ?? res?.id ?? res?.banner_id
  if (createdId !== undefined && createdId !== null) {
    await rebalanceBannerSortOrders(createdId, targetOrder)
  }
  notifyBannersUpdated()
  const refreshed = await fetchBanners()
  return { success: true, data: res?.data || res, list: refreshed.list }
}

/**
 * Update an existing banner on backend API
 * PUT /it/api/v1/omedo/websites/banners/{banner_id}
 * Multipart fields: bannerTitle, sortOrder, isActive, optional file
 */
export async function updateBanner(id, {
  title,
  sort_order = 1,
  is_active = true,
  file,
}) {
  const targetOrder = Math.max(1, Number(sort_order) || 1)
  const formData = buildBannerFormData({ title, sort_order: targetOrder, is_active, file })

  const res = await http.put(`${API_ENDPOINTS.BANNERS}/${id}`, formData, { isFormData: true })
  await rebalanceBannerSortOrders(id, targetOrder)
  notifyBannersUpdated()
  const refreshed = await fetchBanners()
  return { success: true, data: res?.data || res, list: refreshed.list }
}

/**
 * Toggle banner active status
 * PATCH /it/api/v1/omedo/websites/banners/{banner_id}/status
 * Body: { "is_active": true/false }
 */
export async function patchBannerStatus(id, isActive) {
  const res = await http.patch(`${API_ENDPOINTS.BANNERS}/${id}/status`, {
    is_active: Boolean(isActive),
  })
  notifyBannersUpdated()
  const refreshed = await fetchBanners()
  return { success: true, data: res?.data || res, list: refreshed.list }
}

/**
 * Delete a banner on backend API
 * DELETE /it/api/v1/omedo/websites/banners/{banner_id}
 */
export async function deleteBanner(id) {
  await http.delete(`${API_ENDPOINTS.BANNERS}/${id}`)
  await rebalanceBannerSortOrders(null, 1)
  notifyBannersUpdated()
  const refreshed = await fetchBanners()
  return { success: true, list: refreshed.list }
}
