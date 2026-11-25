import { useState, useEffect, useMemo } from 'react'
import { initialClientLogos } from '../../data/clientLogos'
import { fetchCompanyClients, formatLogoUrl, resolveClientCategory } from '../../services/api'
import SafeImage from '../common/SafeImage'
import { safeSetItem, safeGetItem } from '../../utils/storage'
import trustedByBg from '../../assets/trusted_by_bg.jpg'

/**
 * Reusable "TRUSTED BY LEADING INSTITUTIONS" marquee section.
 * Filters active clients by product category: 'all' | 'clinic' | 'hms'.
 */
export default function TrustedInstitutionsSection({
  category = 'all',
  className = '',
  subtitle = 'Hospitals • Specialty Clinics • Diagnostic Centers Across India',
}) {
  const [clients, setClients] = useState(() => {
    const s = safeGetItem('omedo_admin_clients')
    if (s) {
      try {
        const parsed = JSON.parse(s)
        if (Array.isArray(parsed) && parsed.length > 0 && parsed.some((item) => item.logoUrl)) {
          return parsed.map((c) => ({ ...c, category: resolveClientCategory(c) }))
        }
      } catch (e) {
        console.error(e)
      }
    }
    return initialClientLogos.map((c) => ({ ...c, category: resolveClientCategory(c) }))
  })

  useEffect(() => {
    const loadLive = async () => {
      try {
        const cRes = await fetchCompanyClients()
        if (cRes && cRes.success && Array.isArray(cRes.list) && cRes.list.length > 0) {
          const normClients = cRes.list.map((c, idx) => ({
            id: c.id ?? idx + 1,
            name: c.client_name || c.name || 'Healthcare Partner',
            location: c.short_description || c.location || '',
            logoUrl: formatLogoUrl(c.logo_url || c.logoUrl || c.image_base64 || null),
            logoText: (c.client_name || c.name || 'HOSPITAL').slice(0, 10).toUpperCase(),
            status: (c.is_active ?? (c.status !== 'INACTIVE')) ? 'ACTIVE' : 'INACTIVE',
            featured: c.is_featured ?? c.featured ?? true,
            badgeColor: c.badgeColor || '#00685e',
            category: resolveClientCategory(c),
          }))
          setClients(normClients)
          safeSetItem('omedo_admin_clients', normClients)
        }
      } catch (err) {
        console.warn('Clients sync notice:', err)
      }
    }
    loadLive()

    const handleSync = () => {
      const sClients = safeGetItem('omedo_admin_clients')
      if (sClients) {
        try {
          const parsed = JSON.parse(sClients)
          if (Array.isArray(parsed) && parsed.length > 0) {
            const validClients = parsed
              .filter((item) => item && (item.logoUrl || item.location || !item.content))
              .map((c) => ({ ...c, category: resolveClientCategory(c) }))
            if (validClients.length > 0) setClients(validClients)
          }
        } catch (e) {
          console.error(e)
        }
      }
    }

    window.addEventListener('storage', handleSync)
    window.addEventListener('omedo_clients_updated', handleSync)
    return () => {
      window.removeEventListener('storage', handleSync)
      window.removeEventListener('omedo_clients_updated', handleSync)
    }
  }, [])

  const activeClients = useMemo(() => {
    return clients.filter((c) => {
      if (c.status === 'INACTIVE') return false
      if (category === 'all') return true
      const clientCat = resolveClientCategory(c)
      return clientCat === category || clientCat === 'both'
    })
  }, [clients, category])

  const loopedClients = useMemo(() => {
    if (activeClients.length === 0) return []
    let repeated = [...activeClients]
    while (repeated.length < 10) {
      repeated = [...repeated, ...activeClients]
    }
    return [...repeated, ...repeated]
  }, [activeClients])

  return (
    <section
      className={`py-12 sm:py-14 md:py-16 relative overflow-hidden shadow-2xl transition-all duration-500 bg-cover bg-center bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url(${trustedByBg})`,
        backgroundColor: '#07152d',
        borderTop: '1px solid rgba(245, 158, 11, 0.28)',
        borderBottom: '1px solid rgba(245, 158, 11, 0.22)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.15), inset 0 -1px 0 rgba(255, 255, 255, 0.05), 0 18px 36px -12px rgba(7, 21, 45, 0.5)',
      }}
    >
      {/* Subtle Ambient Radial Overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 70% 50% at 50% 50%, rgba(7, 21, 45, 0.4) 0%, rgba(7, 21, 45, 0.8) 100%)',
        }}
      />

      {/* Content Header */}
      <div className="site-wrapper text-center relative z-10 space-y-2 sm:space-y-3 mb-8 sm:mb-10">
        <p
          className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.25em] text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-300 drop-shadow-sm"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          TRUSTED BY LEADING INSTITUTIONS
        </p>

        <h2
          className="text-xl sm:text-2xl lg:text-3xl 2xl:text-4xl font-extrabold text-white tracking-tight drop-shadow-md"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          Healthcare Organizations &amp; Medical Centers
        </h2>

        <p
          className="text-[11px] sm:text-xs md:text-sm font-semibold tracking-wide max-w-xl mx-auto text-blue-100/90"
          style={{ fontFamily: "'Inter', sans-serif" }}
        >
          {subtitle.split('•').map((part, idx, arr) => (
            <span key={part}>
              {part.trim()}
              {idx < arr.length - 1 && (
                <>
                  {' '}&nbsp;<span className="text-amber-300 font-normal">•</span>&nbsp;{' '}
                </>
              )}
            </span>
          ))}
        </p>

        {/* Glowing Indicator Accent Bars */}
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          <span className="w-6 h-1 rounded-full bg-white/25" />
          <span className="w-11 h-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
          <span className="w-6 h-1 rounded-full bg-white/25" />
        </div>
      </div>

      {/* Client Logos Carousel / Ticker */}
      {activeClients.length > 0 && (
        <div className="relative w-full overflow-hidden z-10 py-2">
          {/* Edge Blur / Fade Mask Overlays */}
          <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-20 bg-gradient-to-r from-[#07152d]/80 to-transparent z-20 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-20 bg-gradient-to-l from-[#07152d]/80 to-transparent z-20 pointer-events-none" />

          {/* Continuous Infinite Ticker Row */}
          <div className="flex w-max animate-omedo-marquee items-center gap-6 sm:gap-10 md:gap-12 px-4">
            {loopedClients.map((client, idx) => (
              <div
                key={`${client.id || idx}-${idx}`}
                className="flex flex-col items-center shrink-0 group transition-transform duration-300 hover:scale-105 px-1 sm:px-1.5"
              >
                <div className="relative w-32 sm:w-36 md:w-40 aspect-[4/3] rounded-2xl shadow-md flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:shadow-2xl group-hover:scale-105 cursor-pointer">
                  <SafeImage
                    src={client.logoUrl}
                    alt={client.name}
                    className="w-full h-full object-fill select-none rounded-2xl transition-transform duration-300 group-hover:scale-105"
                    fallback={
                      <div
                        className="w-full h-full rounded-2xl flex items-center justify-center text-xs sm:text-sm font-black tracking-wider text-white shadow-inner p-2 text-center"
                        style={{ background: client.badgeColor || '#00685e' }}
                      >
                        {client.logoText || (client.name || 'HOSPITAL').slice(0, 10).toUpperCase()}
                      </div>
                    }
                  />

                  {/* Dark Frosted Hover Overlay with Purple Pin and Location */}
                  <div className="absolute inset-0 bg-[#0f172a]/80 backdrop-blur-[2px] rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-2 z-10 select-none">
                    <span className="material-symbols-outlined text-[#a855f7] text-xl sm:text-2xl drop-shadow-md mb-0.5">
                      location_on
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-black uppercase text-white tracking-wider text-center leading-tight drop-shadow-md px-1 line-clamp-2">
                      {client.location || client.name || 'INDIA'}
                    </span>
                  </div>
                </div>

                <p className="text-[10px] sm:text-[11px] font-semibold text-center truncate mt-2.5 w-32 sm:w-36 md:w-40 transition-colors tracking-wide text-blue-100/90 group-hover:text-amber-300 drop-shadow-sm">
                  {client.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
