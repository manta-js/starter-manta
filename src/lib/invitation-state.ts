/** Invitation links contain opaque Core tokens, never client-decodable claims. */
export const validInvitationToken = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token)
export type InvitationFailure = { title: string; message: string; terminal: boolean; switchAccount: boolean }
/** Core intentionally groups expiry, revocation and prior acceptance. Do not
 * invent a more specific state or imply that unavailable means accepted. */
export function invitationFailure(error: unknown): InvitationFailure {
  const failure=error as {status?:number;message?:string}|null
  const status=failure?.status
  if(status===400||status===404)return {title:"Invitation unavailable",message:"This invitation link is invalid or incomplete. Ask the person who invited you for a new link.",terminal:true,switchAccount:false}
  if(status===410)return {title:"Invitation no longer available",message:"This invitation has expired, been revoked, or already been accepted. Check your account for an existing workspace or ask the person who invited you for a new invitation.",terminal:true,switchAccount:false}
  if(status===403&&/invited email/i.test(failure?.message||""))return {title:"Use the invited account",message:"Sign in with the email address that received this invitation. Your current account cannot accept it.",terminal:false,switchAccount:true}
  if(status===401)return {title:"Sign in again",message:"Your session has ended. Sign in with the invited email address to continue.",terminal:false,switchAccount:true}
  if(status===403)return {title:"Company access unavailable",message:"This company cannot currently grant access. Contact the person who invited you.",terminal:true,switchAccount:false}
  return {title:"Invitation not confirmed",message:"Access could not be confirmed. Refresh your account before trying again.",terminal:false,switchAccount:false}
}
