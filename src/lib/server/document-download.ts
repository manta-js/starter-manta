/** Keep private downloads in the authenticated response stream, never a storage URL. */
export function documentDownloadResponse(response: Response): Response {
  const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"}
  if (!response.ok || !response.body) {
    const status = response.status >= 400 && response.status <= 599 ? response.status : 502
    return Response.json({error:"Document download was refused"},{status,headers})
  }
  const resultHeaders = new Headers(headers)
  resultHeaders.set("Content-Type",response.headers.get("Content-Type") ?? "application/octet-stream")
  const disposition = response.headers.get("Content-Disposition")
  resultHeaders.set("Content-Disposition",disposition?.toLowerCase().startsWith("attachment") ? disposition : "attachment")
  return new Response(response.body,{status:response.status,headers:resultHeaders})
}
