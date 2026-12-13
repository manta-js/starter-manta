/** Authentication returns to the mounted invitation flow; credentials stay in memory. */
export function invitationLoginDestination(pathname:string, _search:string):string|undefined {
  void _search
  return ["/business-invitation","/business-approvals"].includes(pathname) ? pathname : undefined
}
export function withoutPrivateToken(input:string):string {
  const url=new URL(input,"http://storefront.invalid")
  url.searchParams.delete("token")
  return url.pathname+url.search+url.hash
}

/** Email identifiers are navigation only; current server membership remains required. */
export function approvalLandingDestination(search:string,companyIds:readonly string[]):string|null {
 const params=new URLSearchParams(search)
 if(params.getAll("company_id").length!==1||params.getAll("approval_id").length!==1)return null
 const company=params.get("company_id")||"",approval=params.get("approval_id")||""
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(company)||!/^[a-zA-Z0-9_-]{1,100}$/.test(approval)||!companyIds.includes(company))return null
 return `/business/${encodeURIComponent(company)}/approvals?approval_id=${encodeURIComponent(approval)}`
}
