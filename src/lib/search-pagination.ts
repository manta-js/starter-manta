export type SearchPage<T> = { products: T[]; nextOffset: number | null }
/** Collect bounded native pages; hydrated results may legitimately be empty. */
export async function collectSearchPages<T extends { id: string }>(fetchPage: (offset: number) => Promise<SearchPage<T>>, signal: AbortSignal): Promise<T[]> {
  const matches = new Map<string,T>()
  let offset=0
  for(let page=0;page<100;page++) {
    const result=await fetchPage(offset)
    if(signal.aborted)throw new DOMException("Aborted","AbortError")
    for(const product of result.products)matches.set(product.id,product)
    if(result.nextOffset===null)return [...matches.values()]
    if(!Number.isSafeInteger(result.nextOffset)||result.nextOffset<=offset)throw new Error("Product search pagination did not advance.")
    offset=result.nextOffset
  }
  throw new Error("Too many search pages. Refine your search.")
}
