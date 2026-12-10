/** Authentication returns to the mounted invitation flow; credentials stay in memory. */
export function invitationLoginDestination(pathname:string, _search:string):string|undefined {
  void _search
  return pathname==="/business-invitation" ? "/business-invitation" : undefined
}
export function withoutPrivateToken(input:string):string {
  const url=new URL(input,"http://storefront.invalid")
  url.searchParams.delete("token")
  return url.pathname+url.search+url.hash
}
