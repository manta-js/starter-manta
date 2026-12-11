"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { withoutPrivateToken } from "@/lib/auth-navigation"

// Browser memory only: query replacement may remount the page's RSC subtree.
// Writes happen in effects, never during server rendering or in persistent storage.
const flowTokens=new Map<string,string>()
export function clearPrivateTokenMemory(activePath:string) {
  for(const path of flowTokens.keys())if(path!==activePath)flowTokens.delete(path)
}
export function usePrivateToken() {
  const params=useSearchParams(),pathname=usePathname(),router=useRouter()
  const incoming=params.get("token")?.trim() ?? ""
  const [token,setToken]=useState(()=>incoming||flowTokens.get(pathname)||"")
  if(incoming && incoming!==token)setToken(incoming)
  const hasToken=params.has("token")
  useEffect(()=>{
    if(hasToken) {
      if(incoming)flowTokens.set(pathname,incoming)
      // Let Next replace both its URL and its internal history tree. The memory
      // entry survives a same-path remount and is cleared when the flow is left.
      router.replace(withoutPrivateToken(window.location.href),{scroll:false})
    }
  },[hasToken,incoming,pathname,router])
  return token
}

/** Scrub private-link queries even while commerce bootstrap is loading or down. */
export function PrivateTokenCapture() { usePrivateToken(); return null }
