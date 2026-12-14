import { onMounted, onUnmounted, ref } from 'vue'

export function useMobileLayout() {
  const isMobile = ref(window.matchMedia('(max-width: 760px)').matches)
  const keyboardOpen = ref(false)
  const mobileTab = ref<'practice' | 'subtitles'>('practice')
  const media = window.matchMedia('(max-width: 760px)')
  let frame = 0, baseline = window.innerHeight
  function revealInput() {
    if (!isMobile.value) return
    const active = document.activeElement
    if (!(active instanceof HTMLElement) || !active.matches('input:not([type=checkbox]):not([type=range]),textarea,select')) return
    const viewport = window.visualViewport
    const top = viewport?.offsetTop || 0, bottom = top + (viewport?.height || window.innerHeight)
    const bounds = active.getBoundingClientRect()
    if (bounds.top < top + 12 || bounds.bottom > bottom - 20) active.scrollIntoView({ block: 'center', behavior: 'auto' })
  }
  function update() {
    isMobile.value = media.matches
    const height = window.visualViewport?.height || window.innerHeight
    const typing = document.activeElement?.matches('input:not([type=checkbox]):not([type=range]),textarea')
    if (!typing) baseline = window.innerHeight
    keyboardOpen.value = !!(isMobile.value && typing && baseline - height > 120)
    cancelAnimationFrame(frame); frame = requestAnimationFrame(revealInput)
  }
  onMounted(() => {
    media.addEventListener('change', update)
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
  })
  onUnmounted(() => {
    cancelAnimationFrame(frame)
    media.removeEventListener('change', update)
    window.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('resize', update)
    document.removeEventListener('focusin', update)
    document.removeEventListener('focusout', update)
  })
  return { isMobile, keyboardOpen, mobileTab }
}
