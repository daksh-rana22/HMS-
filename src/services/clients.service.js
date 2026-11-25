/**
 * Company Clients and Website Clients API Services
 */

import { http, API_ENDPOINTS } from './apiClient'
import { sanitizeUrl } from '../utils/imageUtils'
import { safeGetItem, safeSetItem } from '../utils/storage'

const CLIENT_CATEGORIES_STORAGE_KEY = 'omedo_client_categories'

/**
 * Normalize client category to 'clinic' | 'hms' | 'both'
 * @param {string} [val]
 * @returns {'clinic' | 'hms' | 'both'}
 */
export function normalizeClientCategory(val) {
  const s = String(val || '').trim().toLowerCase()
  if (s === 'clinic' || s === 'omedo clinic' || s === 'omedo-clinic') return 'clinic'
  if (s === 'hms' || s === 'omedo hms' || s === 'omedo-hms') return 'hms'
  return 'both'
}

/**
 * Persist client category locally by ID and name so category filtering survives reloads
 * even if the backend schema does not echo back a category field.
 */
export function saveClientCategory(id, name, category) {
  const normalized = normalizeClientCategory(category)
  try {
    const raw = safeGetItem(CLIENT_CATEGORIES_STORAGE_KEY)
    const map = raw ? JSON.parse(raw) : {}
    if (id !== undefined && id !== null && id !== '') {
      map[`id:${id}`] = normalized
    }
    if (name && typeof name === 'string') {
      map[`name:${name.trim().toLowerCase()}`] = normalized
    }
    safeSetItem(CLIENT_CATEGORIES_STORAGE_KEY, map)
  } catch {
    // Ignore storage errors
  }
  return normalized
}

/**
 * Resolve a client's category from API fields or local category map
 * @param {Object} client
 * @returns {'clinic' | 'hms' | 'both'}
 */
export function resolveClientCategory(client = {}) {
  const direct = client.category || client.client_category || client.product_category || client.clientCategory
  if (direct) return normalizeClientCategory(direct)

  try {
    const raw = safeGetItem(CLIENT_CATEGORIES_STORAGE_KEY)
    if (raw) {
      const map = JSON.parse(raw)
      if (client.id !== undefined && client.id !== null && map[`id:${client.id}`]) {
        return normalizeClientCategory(map[`id:${client.id}`])
      }
      const nameKey = (client.client_name || client.name || '').trim().toLowerCase()
      if (nameKey && map[`name:${nameKey}`]) {
        return normalizeClientCategory(map[`name:${nameKey}`])
      }
    }
  } catch {
    // Ignore parse errors
  }

  return 'both'
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * COMPANY CLIENTS API SERVICES
 * Endpoint: /it/api/v1/omedo/websites/company-clients
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * Fetch list of company clients
 * @returns {Promise<{ success: boolean, list: any[], raw?: any }>}
 */
export async function fetchCompanyClients() {
  try {
    const data = await http.get(API_ENDPOINTS.COMPANY_CLIENTS)
    let list = []
    if (Array.isArray(data)) list = data
    else if (data && Array.isArray(data.data)) list = data.data
    else if (data && Array.isArray(data.content)) list = data.content
    else if (data && Array.isArray(data.results)) list = data.results
    return { success: true, list, raw: data }
  } catch (err) {
    console.warn('fetchCompanyClients error:', err.message)
    return { success: false, list: [] }
  }
}

/**
 * Create a new company client
 * @param {Object} payload
 * @returns {Promise<any>}
 */
export async function createCompanyClient(payload) {
  const category = normalizeClientCategory(payload.category)
  const clientName = (payload.client_name || payload.name || '').trim().slice(0, 255)
  const body = {
    client_name: clientName,
    logo_url: sanitizeUrl(payload.logo_url || payload.logoUrl),
    website_url: sanitizeUrl(payload.website_url || payload.websiteUrl),
    short_description: (payload.short_description || payload.location || payload.description || '').slice(0, 500),
    display_order: Number(payload.display_order ?? payload.displayOrder ?? 0),
    is_featured: payload.is_featured ?? payload.featured ?? true,
    is_active: payload.is_active ?? (payload.status !== 'INACTIVE'),
    category,
  }

  const res = await http.post(API_ENDPOINTS.COMPANY_CLIENTS, body)
  const savedId = res?.data?.id ?? res?.id
  saveClientCategory(savedId, clientName, category)
  return res
}

/**
 * Update an existing company client
 * @param {string|number} id
 * @param {Object} payload
 * @returns {Promise<any>}
 */
export async function updateCompanyClient(id, payload) {
  const category = normalizeClientCategory(payload.category)
  const clientName = (payload.client_name || payload.name || '').trim().slice(0, 255)
  const body = {
    client_name: clientName,
    logo_url: sanitizeUrl(payload.logo_url || payload.logoUrl),
    website_url: sanitizeUrl(payload.website_url || payload.websiteUrl),
    short_description: (payload.short_description || payload.location || payload.description || '').slice(0, 500),
    display_order: Number(payload.display_order ?? payload.displayOrder ?? 0),
    is_featured: payload.is_featured ?? payload.featured ?? true,
    is_active: payload.is_active ?? (payload.status !== 'INACTIVE'),
    category,
  }

  saveClientCategory(id, clientName, category)
  return http.put(`${API_ENDPOINTS.COMPANY_CLIENTS}/${id}`, body)
}

/**
 * Delete a company client
 * @param {string|number} id
 * @returns {Promise<any>}
 */
export async function deleteCompanyClient(id) {
  await http.delete(`${API_ENDPOINTS.COMPANY_CLIENTS}/${id}`)
  return true
}

/**
 * Patch company client active status
 * @param {string|number} id
 * @param {boolean} isActive
 * @returns {Promise<any>}
 */
export async function patchCompanyClientStatus(id, isActive) {
  const endpoint = `${API_ENDPOINTS.COMPANY_CLIENTS}/${id}/status?isActive=${Boolean(isActive)}`
  return http.patch(endpoint, {
    is_active: Boolean(isActive),
    isActive: Boolean(isActive),
  })
}

/**
 * Patch company client featured flag
 * @param {string|number} id
 * @param {boolean} isFeatured
 * @returns {Promise<any>}
 */
export async function patchCompanyClientFeatured(id, isFeatured) {
  const endpoint = `${API_ENDPOINTS.COMPANY_CLIENTS}/${id}/featured?isFeatured=${Boolean(isFeatured)}`
  return http.patch(endpoint, {
    is_featured: Boolean(isFeatured),
    isFeatured: Boolean(isFeatured),
  })
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * WEBSITE CLIENTS API SERVICES (BLOB / Multipart Logo)
 * Endpoint: /it/api/v1/omedo/websites/clients
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * Fetch list of website clients
 * @returns {Promise<{ success: boolean, list: any[], raw?: any }>}
 */
export async function fetchWebsiteClients() {
  try {
    const data = await http.get(API_ENDPOINTS.WEBSITE_CLIENTS)
    let list = []
    if (Array.isArray(data)) list = data
    else if (data && Array.isArray(data.data)) list = data.data
    else if (data && Array.isArray(data.content)) list = data.content
    return { success: true, list, raw: data }
  } catch (err) {
    console.warn('fetchWebsiteClients error:', err.message)
    return { success: false, list: [] }
  }
}

/**
 * Post Client Details (Hospital / Client Logo and Metadata)
 * @param {Object} params
 * @param {File|Blob} [params.file] - Binary file
 * @param {string} params.clientName - Name of the client
 * @param {string} [params.cityName] - City name
 * @param {boolean} [params.isActive=true] - Initial active status
 * @returns {Promise<{ message?: string, data?: any }>}
 */
export async function postClientDetails({ file, clientName, cityName, isActive = true, category }) {
  const formData = new FormData()
  const normalizedCategory = category ? normalizeClientCategory(category) : undefined

  if (file) {
    formData.append('file', file)
  }
  if (clientName) {
    formData.append('clientName', clientName.slice(0, 100))
  }
  if (cityName) {
    formData.append('cityName', cityName.slice(0, 100))
  }
  if (normalizedCategory) {
    formData.append('category', normalizedCategory)
  }
  formData.append('isActive', String(isActive !== false))

  try {
    const res = await http.post(API_ENDPOINTS.WEBSITE_CLIENTS, formData, { isFormData: true })
    if (normalizedCategory) {
      saveClientCategory(res?.data?.id ?? res?.id, clientName, normalizedCategory)
    }
    return res
  } catch (err) {
    throw err instanceof Error ? err : new Error('Failed to post client details. Please try again.')
  }
}

/**
 * Delete a website client
 * @param {string|number} id
 * @returns {Promise<any>}
 */
export async function deleteWebsiteClient(id) {
  await http.delete(`${API_ENDPOINTS.WEBSITE_CLIENTS}/${id}`)
  return true
}

/**
 * Patch website client status
 * @param {string|number} id
 * @param {boolean} isActive
 * @returns {Promise<any>}
 */
export async function patchWebsiteClientStatus(id, isActive) {
  const endpoint = `${API_ENDPOINTS.WEBSITE_CLIENTS}/${id}/status?isActive=${Boolean(isActive)}`
  return http.patch(endpoint, {
    is_active: Boolean(isActive),
    isActive: Boolean(isActive),
  })
}
