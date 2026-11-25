/**
 * Homepage Product Banners API & LocalStorage Sync Service
 * Supports backend REST API (/it/api/v1/omedo/websites/banners) with seamless
 * localStorage persistence fallback so banners work immediately in both Admin and Home.
 */

import { http, API_ENDPOINTS } from './apiClient'
import { safeGetItem, safeSetItem } from '../utils/storage'
import { sanitizeUrl } from '../utils/imageUtils'

const BANNERS_STORAGE_KEY = 'omedo_admin_banners'
const BANNER_DURATION_STORAGE_KEY = 'omedo_banner_slide_duration'

function notifyBannersUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('omedo_banners_updated'))
  }
}

export function getBannerSlideDuration() {
  try {
    const raw = safeGetItem(BANNER_DURATION_STORAGE_KEY)
    const parsed = Number(raw)
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 60) return parsed
  } catch {
    // Ignore
  }
  return 5
}

export function saveBannerSlideDuration(seconds) {
  const safeVal = Math.max(1, Math.min(60, Number(seconds) || 5))
  safeSetItem(BANNER_DURATION_STORAGE_KEY, String(safeVal))
  notifyBannersUpdated()
  return safeVal
}

export function getCachedBanners() {
  try {
    const raw = safeGetItem(BANNERS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // Ignore
  }
  return []
}

function setCachedBanners(list) {
  const sorted = [...list].sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
  safeSetItem(BANNERS_STORAGE_KEY, sorted)
  notifyBannersUpdated()
  return sorted
}

export function normalizeBannerRecord(b, idx = 0) {
  return {
    id: b.id !== undefined ? b.id : Date.now() + idx,
    title: (b.title || 'Homepage Banner').trim(),
    description: b.description || '',
    sort_order: Number(b.sort_order ?? b.sortOrder ?? b.display_order ?? idx + 1),
    is_active: b.is_active !== undefined ? Boolean(b.is_active) : (b.isActive !== undefined ? Boolean(b.isActive) : true),
    redirect_path: b.redirect_path || b.redirectPath || '',
    image_url: sanitizeUrl(b.image_url || b.imageUrl || b.image_base64 || '') || b.image_url || b.imageUrl || '',
  }
}

/**
 * Fetch banners from backend API with localStorage cache fallback
 */
export async function fetchBanners() {
  try {
    const data = await http.get(API_ENDPOINTS.BANNERS, {
      skipAuth: true,
      requireAuth: false,
    })
    let list = []
    if (Array.isArray(data)) list = data
    else if (data && Array.isArray(data.data)) list = data.data
    else if (data && Array.isArray(data.content)) list = data.content
    else if (data && Array.isArray(data.results)) list = data.results

    if (list.length > 0) {
      const normalized = list.map(normalizeBannerRecord)
      return { success: true, list: setCachedBanners(normalized) }
    }
  } catch (err) {
    console.warn('fetchBanners fallback to local cache:', err?.message || err)
  }

  const cached = getCachedBanners().map(normalizeBannerRecord)
  return { success: true, list: cached, offline: true }
}

/**
 * Create a new banner
 */
export async function createBanner({
  title,
  description = '',
  sort_order = 1,
  is_active = true,
  redirect_path = '',
  file,
  image_url = '',
}) {
  const formData = new FormData()
  formData.append('title', (title || 'Homepage Banner').trim())
  if (description) formData.append('description', description)
  formData.append('sort_order', String(Number(sort_order) || 1))
  formData.append('is_active', String(Boolean(is_active)))
  if (redirect_path) formData.append('redirect_path', redirect_path)
  if (file) formData.append('file', file)

  let savedRecord = null
  try {
    const res = await http.post(API_ENDPOINTS.BANNERS, formData, { isFormData: true })
    savedRecord = res?.data || res
  } catch (err) {
    console.warn('Backend createBanner notice (saving locally):', err?.message || err)
  }

  const newBanner = normalizeBannerRecord({
    ...(savedRecord || {}),
    id: savedRecord?.id || Date.now(),
    title: savedRecord?.title || title || 'Homepage Banner',
    description: savedRecord?.description ?? description,
    sort_order: savedRecord?.sort_order ?? sort_order,
    is_active: savedRecord?.is_active ?? is_active,
    redirect_path: savedRecord?.redirect_path ?? redirect_path,
    image_url: savedRecord?.image_url || savedRecord?.imageUrl || image_url,
  })

  const updated = setCachedBanners([...getCachedBanners(), newBanner])
  return { success: true, banner: newBanner, list: updated }
}

/**
 * Update an existing banner
 */
export async function updateBanner(id, {
  title,
  description = '',
  sort_order = 1,
  is_active = true,
  redirect_path = '',
  file,
  image_url = '',
}) {
  const formData = new FormData()
  formData.append('title', (title || 'Homepage Banner').trim())
  if (description) formData.append('description', description)
  formData.append('sort_order', String(Number(sort_order) || 1))
  formData.append('is_active', String(Boolean(is_active)))
  if (redirect_path) formData.append('redirect_path', redirect_path)
  if (file) formData.append('file', file)

  let savedRecord = null
  try {
    const res = await http.patch(`${API_ENDPOINTS.BANNERS}/${id}`, formData, { isFormData: true })
    savedRecord = res?.data || res
  } catch (err) {
    console.warn('Backend updateBanner notice (updating locally):', err?.message || err)
  }

  const existing = getCachedBanners()
  const updatedList = existing.map((b) =>
    b.id === id
      ? normalizeBannerRecord({
          ...b,
          ...(savedRecord || {}),
          id,
          title: savedRecord?.title || title || b.title,
          description: savedRecord?.description ?? description,
          sort_order: savedRecord?.sort_order ?? sort_order,
          is_active: savedRecord?.is_active ?? is_active,
          redirect_path: savedRecord?.redirect_path ?? redirect_path,
          image_url: savedRecord?.image_url || savedRecord?.imageUrl || image_url || b.image_url,
        })
      : b
  )

  return { success: true, list: setCachedBanners(updatedList) }
}

/**
 * Delete a banner
 */
export async function deleteBanner(id) {
  try {
    await http.delete(`${API_ENDPOINTS.BANNERS}/${id}`)
  } catch (err) {
    console.warn('Backend deleteBanner notice (removing locally):', err?.message || err)
  }

  const remaining = getCachedBanners().filter((b) => b.id !== id)
  return { success: true, list: setCachedBanners(remaining) }
}
