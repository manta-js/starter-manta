"use client"

import { useEffect, useState } from "react"
import { useDemo } from "@/lib/demo-store"
import type { Product } from "@/lib/data"

type SearchState = { key: string; products: Product[]; count: number; error: string | null }

export function useProductSearch(query: string, enabled = true) {
  const { scope, ready, products, customer } = useDemo()
  const term = query.trim(), key = `${scope}\n${customer?.id ?? "guest"}\n${term}`
  const [state, setState] = useState<SearchState | null>(null)
  useEffect(() => {
    if (!enabled || !ready || !term) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const matches = new Map<string, Product>()
        let offset = 0
        for (;;) {
          const response = await fetch("/api/commerce", {
            method: "POST", credentials: "same-origin", cache: "no-store", signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "search", scope, input: { query: term, offset, limit: 100 } }),
          })
          const body = await response.json()
          if (!response.ok) throw new Error(body.error || "Product search is unavailable.")
          const result = body.result?.search
          if (!Array.isArray(result?.products) || typeof result.count !== "number") throw new Error("Product search returned an incomplete response.")
          const previousSize=matches.size
          for(const product of result.products)matches.set(product.id,product)
          if(result.nextOffset===null)break
          if(!Number.isSafeInteger(result.nextOffset)||result.nextOffset<=offset||matches.size===previousSize)throw new Error("Product search pagination did not advance.")
          offset=result.nextOffset
        }
        if (!controller.signal.aborted) setState({ key, products: [...matches.values()], count: matches.size, error: null })
      } catch (error) {
        if (!controller.signal.aborted) setState({ key, products: [], count: 0, error: error instanceof Error ? error.message : "Product search is unavailable." })
      }
    }, 180)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [scope, ready, term, key, enabled])
  const current = state?.key === key ? state : null
  return {
    products: term ? current?.products ?? [] : products,
    count: term ? current?.count ?? 0 : products.length,
    loading: Boolean(enabled && term && (!ready || !current)),
    error: term ? current?.error ?? null : null,
  }
}
