export type Company = { id: string; name: string; currency_code: string; buyer_id?:string; buyer_capabilities?:string[]; buyer_role?:"admin"|"employee" }
export type CompanyPage = { companies: Company[]; count: number }
export function workspaceRole(value:unknown):"admin"|"employee" {
  if(value===undefined||value===null)return "admin"
  if(value==="admin"||value==="employee")return value
  throw new Error("Unknown Company role")
}
export async function listCompanyPages(
  fetchPage: (offset: number, limit: number) => Promise<CompanyPage>,
  size = 100,
) {
  const result: Company[] = []
  for (let offset = 0; ; offset += size) {
    const response = await fetchPage(offset, size)
    result.push(...response.companies)
    if (offset + response.companies.length >= response.count) return result
    if (!response.companies.length)
      throw new Error("Impossible de charger toutes les entreprises")
  }
}

/** Read every company record; reject partial pages instead of silently hiding buyers. */
export async function listCompanyResourcePages<T>(fetchPage: (offset:number, limit:number)=>Promise<{rows:T[];count:number}>, size=100):Promise<T[]> {
  const rows:T[]=[]
  for(let offset=0;;offset+=size) {
    const response=await fetchPage(offset,size)
    if(!Number.isSafeInteger(response.count)||response.count<0) throw new Error("Incomplete company records")
    rows.push(...response.rows)
    if(offset+response.rows.length>=response.count)return rows
    if(!response.rows.length)throw new Error("Incomplete company records")
  }
}
