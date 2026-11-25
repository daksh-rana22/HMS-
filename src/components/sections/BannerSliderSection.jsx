import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronLeft, ChevronRight, ArrowRight, X } from 'lucide-react'
import {
  fetchBanners,
  getCachedBanners,
  getBannerSlideDuration,
} from '../../services/api'

/**
 * Homepage Product Banner Slider (ported from Reckon website)
 * Displays active banners configured in the Admin Console (/login -> Banners tab).
 */
export default function BannerSliderSection() {
  const [banners, setBanners] = useState(() => getCachedBanners())
  const [slideDuration, setSlideDuration] = useState(() => getBannerSlideDuration())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [direction, setDirection] = useState(0)
  const [isVisible, setIsVisible] = useState(true)
  const timerRef = useRef(null)

  useEffect(() => {
    fetchBanners().then((res) => {
      if (res?.list) setBanners(res.list)
    })

    const handleSync = () => {
      setBanners(getCachedBanners())
      setSlideDuration(getBannerSlideDuration())
    }

    window.addEventListener('storage', handleSync)
    window.addEventListener('omedo_banners_updated', handleSync)
    return () => {
      window.removeEventListener('storage', handleSync)
      window.removeEventListener('omedo_banners_updated', handleSync)
    }
  }, [])

  const activeBanners = (banners || []).filter((b) => b.is_active && b.image_url)

  useEffect(() => {
    if (currentIndex >= activeBanners.length && activeBanners.length > 0) {
      setCurrentIndex(0)
    }
  }, [activeBanners.length, currentIndex])

  const handleNext = () => {
    if (activeBanners.length === 0) return
    setDirection(1)
    setCurrentIndex((prev) => (prev + 1) % activeBanners.length)
  }

  const handlePrev = () => {
    if (activeBanners.length === 0) return
    setDirection(-1)
    setCurrentIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
  }

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (isVisible && activeBanners.length > 1) {
      const durationMs = (slideDuration || 5) * 1000
      timerRef.current = setInterval(() => {
        setDirection(1)
        setCurrentIndex((prev) => (prev + 1) % activeBanners.length)
      }, durationMs)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [activeBanners.length, currentIndex, slideDuration, isVisible])

  if (!isVisible || activeBanners.length === 0) return null

  const currentBanner = activeBanners[currentIndex] || activeBanners[0]

  const fadeVariants = {
    enter: () => ({ opacity: 0 }),
    center: {
      opacity: 1,
      transition: { opacity: { duration: 0.6, ease: 'easeInOut' } },
    },
    exit: () => ({
      opacity: 0,
      transition: { opacity: { duration: 0.4, ease: 'easeInOut' } },
    }),
  }

  return (
    <div className="pt-16 sm:pt-18 md:pt-21 2xl:pt-24">
      <div className="w-full h-[30vh] min-h-[200px] md:h-[65vh] md:min-h-[460px] relative overflow-hidden select-none border-b border-slate-200/80 bg-slate-100 shadow-inner group/banner">
        {/* Background Dots Pattern Overlay */}
        <div className="absolute inset-0 pointer-events-none mix-blend-overlay z-10 opacity-[0.03]">
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="banner-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="black" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#banner-grid)" />
          </svg>
        </div>

        {/* Dismiss/Close Button */}
        <button
          type="button"
          onClick={() => setIsVisible(false)}
          className="absolute top-4 right-4 p-2 rounded-full border border-slate-200/80 bg-white/80 text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer z-30 shadow-md backdrop-blur-sm"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Sliding Banner Slides */}
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={currentBanner.id}
            custom={direction}
            variants={fadeVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={currentBanner.image_url}
              alt={currentBanner.title}
              className="w-full h-full object-fill select-none"
              loading="eager"
            />

            {/* Bottom Left "More" Action Button */}
            {currentBanner.redirect_path && (
              <div className="absolute bottom-3 left-3 sm:bottom-5 sm:left-12 z-20 flex items-center gap-4">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15, duration: 0.4 }}
                >
                  <Link
                    to={currentBanner.redirect_path}
                    className="inline-flex items-center gap-1.5 sm:gap-2.5 px-4 py-2 sm:px-9 sm:py-3.5 rounded-xl sm:rounded-2xl bg-slate-900/85 hover:bg-slate-900 text-white backdrop-blur-md font-black text-xs sm:text-base uppercase tracking-wider shadow-2xl transition-all duration-300 active:scale-95 border border-white/20"
                  >
                    <span>More</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-5 sm:h-5 transition-transform group-hover/banner:translate-x-1" />
                  </Link>
                </motion.div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Pagination Dot Controls (Bottom Center) */}
        {activeBanners.length > 1 && (
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/45 backdrop-blur-md px-3.5 py-2 rounded-full border border-white/15">
            <button
              type="button"
              onClick={handlePrev}
              className="text-white/75 hover:text-white transition-colors cursor-pointer mr-1"
              aria-label="Previous Slide"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex gap-1.5 items-center justify-center">
              {activeBanners.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setCurrentIndex(index)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    currentIndex === index ? 'w-4 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/60'
                  }`}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="text-white/75 hover:text-white transition-colors cursor-pointer ml-1"
              aria-label="Next Slide"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
