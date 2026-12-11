import type { Product } from "../data"
import { array, object, text, type Entity } from "./mapping.ts"

export const searchProductFields = "id,title,description,handle,thumbnail,metadata,*variants,*variants.calculated_price,*variants.options,*options,*images,*collection,*type"

export function searchInput(input: Entity) {
  if (typeof input.query !== "string" || input.query.length > 200) throw new Error("Use a search query of at most 200 characters.")
  const query = input.query.trim()
  const offset = input.offset ?? 0, limit = input.limit ?? 24
  if (!Number.isSafeInteger(offset) || Number(offset) < 0 || !Number.isSafeInteger(limit) || Number(limit) < 1 || Number(limit) > 100) throw new Error("Invalid search page.")
  return { query, offset: Number(offset), limit: Number(limit) }
}

/** Index hits identify products. Prices always come from the scoped native catalogue. */
export function indexResult(response: Entity) {
  const result = object(array(response.results)[0])
  const ids = [...new Set(array(result.hits).map(hit => text(object(hit.document).id) || text(hit.id)).filter(Boolean))]
  if (ids.some(id => !/^[a-zA-Z0-9_-]{1,100}$/.test(id))) throw new Error("Invalid search result.")
  const count = object(result.metadata).count
  if (!Array.isArray(result.hits) || (count !== null && (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0))) throw new Error("Search index is unavailable.")
  return { ids, count: count === null ? ids.length : count as number }
}

export function companyIndexResult(response: Entity) {
  if (!Array.isArray(response.ids) || response.ids.some(id => typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(id))) throw new Error("Invalid company search result.")
  const count = response.count
  if (count !== null && (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0)) throw new Error("Company search index is unavailable.")
  return { ids: [...new Set(response.ids as string[])], count: count === null ? response.ids.length : count as number }
}

export function rankedProducts(ids: string[], products: Product[]) {
  const byId = new Map(products.map(product => [product.id, product]))
  return ids.flatMap(id => { const product = byId.get(id); return product ? [product] : [] })
}

export function nextSearchOffset(response:Entity,offset:number,limit:number,company:boolean):number|null {
  const count=company?array(response.ids).length:array(object(array(response.results)[0]).hits).length
  return count===limit?offset+count:null
}
