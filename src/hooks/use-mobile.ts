import * as React from "react"

const query = "(max-width: 767px)"
function subscribe(callback: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener("change", callback)
  return () => media.removeEventListener("change", callback)
}
const snapshot = () => window.matchMedia(query).matches
const serverSnapshot = () => false
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}
