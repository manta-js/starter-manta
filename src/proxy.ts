import { NextResponse } from "next/server"

/** Apply before HTML parsing or subresource requests on private-link pages. */
export function proxy() {
  const response=NextResponse.next()
  response.headers.set("Referrer-Policy","no-referrer")
  return response
}
export const config={matcher:["/reset-password","/business-invitation"]}
