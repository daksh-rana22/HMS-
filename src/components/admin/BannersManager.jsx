import { useState, useEffect, useRef } from 'react'
import {
  fetchBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  getBannerSlideDuration,
  saveBannerSlideDuration,
} from '../../services/api'

const OMEDO_REDIRECT_OPTIONS = [
  { value: '', label: 'None / No Redirect' },
  { value: '/omedo-clinic', label: 'OMEDO Clinic Edition (/omedo-clinic)' },
  { value: '/omedo-hms', label: 'OMEDO HMS Edition (/omedo-hms)' },
  { value: '/abdm-integration', label: 'ABDM Integration (/abdm-integration)' },
  { value: '/modules', label: 'All HMS Modules (/modules)' },
  { value: '/modules/clinical', label: 'Clinical & EMR (/modules/clinical)' },
  { value: '/modules/ipd', label: 'IPD & Bed Management (/modules/ipd)' },
  { value: '/modules/billing-accounts', label: 'Billing & Accounts (/modules/billing-accounts)' },
  { value: '/modules/laboratory', label: 'Laboratory LIS (/modules/laboratory)' },
  { value: '/modules/reports', label: 'Reports & Analytics (/modules/reports)' },
  { value: '/modules/it-admin', label: 'IT Admin & Security (/modules/it-admin)' },
  { value: '/contact', label: 'Book Demo / Contact (/contact)' },
  { value: '/about', label: 'About OMEDO (/about)' },
]

export default function BannersManager() {
  const [banners, setBanners] = useState([])
  const [editDuration, setEditDuration] = useState(() => getBannerSlideDuration())
  const [bannerSuccess, setBannerSuccess] = useState('')
  const [bannerError, setBannerError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingBannerId, setEditingBannerId] = useState(null)
  const [showGuidelines, setShowGuidelines] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [sortOrder, setSortOrder] = useState(1)
  const [isActive, setIsActive] = useState(true)
  const [redirectPath, setRedirectPath] = useState('')
  const [fileBlob, setFileBlob] = useState(null)
  const [filePreview, setFilePreview] = useState('')

  const fileInputRef = useRef(null)

  useEffect(() => {
    fetchBanners().then((res) => {
      if (res?.list) setBanners(res.list)
    })
  }, [])

  const showSuccessNotice = (msg) => {
    setBannerSuccess(msg)
    setTimeout(() => setBannerSuccess(''), 4000)
  }

  const handleUpdateDuration = () => {
    const saved = saveBannerSlideDuration(editDuration)
    setEditDuration(saved)
    showSuccessNotice(`Autoplay slide interval updated to ${saved} seconds.`)
  }

  const openAddModal = () => {
    setEditingBannerId(null)
    setTitle('')
    setDescription('')
    setSortOrder(banners.length + 1)
    setIsActive(true)
    setRedirectPath('')
    setFileBlob(null)
    setFilePreview('')
    setBannerError('')
    setShowGuidelines(false)
    setShowModal(true)
  }

  const openEditModal = (banner) => {
    setEditingBannerId(banner.id)
    setTitle(banner.title || '')
    setDescription(banner.description || '')
    setSortOrder(banner.sort_order ?? 1)
    setIsActive(Boolean(banner.is_active))
    setRedirectPath(banner.redirect_path || '')
    setFileBlob(null)
    setFilePreview(banner.image_url || '')
    setBannerError('')
    setShowGuidelines(false)
    setShowModal(true)
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setBannerError('Banner image must be under 5MB.')
      return
    }
    setFileBlob(file)
    setBannerError('')
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFilePreview(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSaveBanner = async () => {
    if (!filePreview) {
      setBannerError('Please upload a banner image.')
      return
    }
    setIsSaving(true)
    setBannerError('')
    try {
      const effectiveTitle = title.trim() || `Product Banner ${sortOrder}`
      if (editingBannerId) {
        const res = await updateBanner(editingBannerId, {
          title: effectiveTitle,
          description: description.trim(),
          sort_order: sortOrder,
          is_active: isActive,
          redirect_path: redirectPath,
          file: fileBlob,
          image_url: filePreview,
        })
        if (res?.list) setBanners(res.list)
        showSuccessNotice('Banner updated successfully.')
      } else {
        const res = await createBanner({
          title: effectiveTitle,
          description: description.trim(),
          sort_order: sortOrder,
          is_active: isActive,
          redirect_path: redirectPath,
          file: fileBlob,
          image_url: filePreview,
        })
        if (res?.list) setBanners(res.list)
        showSuccessNotice('Banner added and published to homepage.')
      }
      setShowModal(false)
      setEditingBannerId(null)
    } catch (err) {
      setBannerError(err?.message || 'Failed to save banner.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteBanner = async (banner) => {
    if (!window.confirm(`Delete banner "${banner.title}"?`)) return
    const res = await deleteBanner(banner.id)
    if (res?.list) setBanners(res.list)
    showSuccessNotice('Banner deleted.')
  }

  const handleToggleBannerStatus = async (banner) => {
    const res = await updateBanner(banner.id, {
      ...banner,
      is_active: !banner.is_active,
    })
    if (res?.list) setBanners(res.list)
  }

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-[#64748b]">
          Total Banners: <strong className="text-[#0f172a]">{banners.length}</strong> ({banners.filter((b) => b.is_active).length} active)
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00685e] hover:bg-[#005149] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-base">add</span>
          <span>Add Banner</span>
        </button>
      </div>

      {bannerSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2 font-semibold shadow-2xs">
          <span className="material-symbols-outlined text-base">check_circle</span>
          <span>{bannerSuccess}</span>
        </div>
      )}

      {/* Autoplay Configuration */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-black text-slate-900">Autoplay Configuration</h3>
          <p className="text-xs text-slate-500">Set the time in seconds before homepage banner slides change automatically.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="number"
            min="1"
            max="60"
            value={editDuration}
            onChange={(e) => setEditDuration(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
            className="w-20 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#00685e] text-xs text-center font-bold"
          />
          <span className="text-xs text-slate-500 font-medium">seconds</span>
          <button
            type="button"
            onClick={handleUpdateDuration}
            className="px-4 py-2 rounded-xl bg-[#00685e] hover:bg-[#005149] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            Save Setting
          </button>
        </div>
      </div>

      {/* Banners Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        {banners.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {banners.map((banner) => (
              <div
                key={banner.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between hover:shadow-sm transition-all"
              >
                <div className="space-y-3">
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center relative">
                    <img
                      src={banner.image_url}
                      alt={banner.title}
                      className="w-full h-full object-cover select-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-slate-900 text-sm truncate" title={banner.title}>
                      {banner.title}
                    </h4>
                    {banner.description && (
                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{banner.description}</p>
                    )}
                    {banner.redirect_path && (
                      <p className="text-[11px] font-mono text-[#00685e] truncate">
                        Redirect: {banner.redirect_path}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleBannerStatus(banner)}
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase border cursor-pointer transition-colors ${
                        banner.is_active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {banner.is_active ? 'Active' : 'Inactive'}
                    </button>
                    {banner.sort_order != null && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border bg-blue-50 text-blue-700 border-blue-200">
                        Order: {banner.sort_order}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(banner)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">edit</span>
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBanner(banner)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-300">view_carousel</span>
            <p className="text-sm font-bold text-slate-700">No Homepage Banners Configured Yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click <strong>Add Banner</strong> to upload panoramic promotional banners that will slide at the top of the OMEDO homepage.
            </p>
          </div>
        )}
      </div>

      {/* Add / Edit Banner Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => { setShowModal(false); setEditingBannerId(null) }}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-black text-slate-900">
                {editingBannerId ? 'Edit Banner' : 'Add Homepage Product Banner'}
              </h3>
              <button
                type="button"
                onClick={() => { setShowModal(false); setEditingBannerId(null) }}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4 text-left">
              {bannerError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 font-semibold">
                  <span className="material-symbols-outlined text-base">error</span>
                  <span>{bannerError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                  Banner Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. OMEDO HMS Enterprise Suite"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00685e]/20 focus:border-[#00685e]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00685e]/20 focus:border-[#00685e]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                    Active Status
                  </label>
                  <div className="flex items-center gap-2.5 h-[36px]">
                    <button
                      type="button"
                      onClick={() => setIsActive(!isActive)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        isActive ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                          isActive ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <span className="text-xs font-semibold text-slate-700">
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                  Target Solution Page (&quot;More&quot; Button Redirect)
                </label>
                <select
                  value={redirectPath}
                  onChange={(e) => setRedirectPath(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00685e]/20 focus:border-[#00685e]"
                >
                  {OMEDO_REDIRECT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                  Banner Image <span className="text-red-500">*</span>
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 hover:border-[#00685e] rounded-xl flex items-center justify-center cursor-pointer bg-slate-50 hover:bg-teal-50/30 transition-all text-center overflow-hidden aspect-[4/1] w-full"
                >
                  {filePreview ? (
                    <img src={filePreview} alt="Banner Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="p-4 flex flex-col items-center justify-center">
                      <span className="material-symbols-outlined text-2xl text-slate-400 mb-1">upload_file</span>
                      <span className="text-xs text-slate-600 font-bold">Upload Image File</span>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {/* Guidelines Accordion */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowGuidelines(!showGuidelines)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-600 hover:text-slate-900 transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-amber-500">info</span>
                    <span>View Dimensions &amp; AI Prompt Suffix</span>
                  </span>
                  <span className={`material-symbols-outlined text-base transition-transform ${showGuidelines ? 'rotate-180' : ''}`}>
                    expand_more
                  </span>
                </button>

                {showGuidelines && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] leading-relaxed space-y-2">
                    <p className="font-semibold">
                      The homepage banner container has a wide display size of{' '}
                      <span className="font-black text-slate-900 underline decoration-amber-400">1880 x 449 pixels</span> (~4.2:1 aspect ratio).
                    </p>
                    <ul className="list-disc pl-4 space-y-1 font-medium text-slate-700">
                      <li>Design or crop your banner image to match this wide panoramic ratio.</li>
                      <li>
                        <strong className="text-amber-700">Safe Margin:</strong> Keep all text, logos, and critical visuals centered so they do not clip on smaller viewports.
                      </li>
                    </ul>
                    <div className="pt-2 border-t border-amber-200">
                      <span className="block text-[9px] font-black uppercase tracking-wider mb-1 text-slate-800">
                        AI Prompt Suffix (Copy &amp; Paste):
                      </span>
                      <div className="p-2 rounded bg-slate-900 text-slate-200 font-mono text-[9px] select-all break-words">
                        , ultra-wide 4:1 aspect ratio panoramic healthcare tech banner, keep all text, logos and main objects in the center 60%, left and right edges are empty gradients for safe margins --ar 4:1
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/70 shrink-0">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveBanner}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#00685e] hover:bg-[#005149] text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-base">check</span>
                <span>{isSaving ? 'Saving...' : (editingBannerId ? 'Save Changes' : 'Add Banner')}</span>
              </button>
              <button
                type="button"
                onClick={() => { setShowModal(false); setEditingBannerId(null) }}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
