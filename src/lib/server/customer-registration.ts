/** Claim only binds a native identity to Customer; accepting Buyer access is a separate command. */
export function customerRegistrationRequest(invitationToken:unknown,profile:Record<string,unknown>) {
  if(invitationToken!==undefined) {
    if(typeof invitationToken!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(invitationToken))throw new Error("This invitation link is incomplete. Ask for a new link.")
    return {path:"/store/b2b/invitations/claim",body:{token:invitationToken}}
  }
  return {path:"/store/customers",body:profile}
}
