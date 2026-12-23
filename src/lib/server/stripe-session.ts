type Row=Record<string,unknown>
export function stripeSecret(source:unknown):string|undefined {
  const row=source as Row|undefined
  const secret=(row?.data as Row|undefined)?.client_secret
  if(typeof row?.id!=="string"||!row.id||typeof secret!=="string"||!/^pi_[a-zA-Z0-9]+_secret_[a-zA-Z0-9]+$/.test(secret))return
  return secret
}
export function cartStripeSecret(collection:unknown):string|undefined {
  const sessions=(collection as Row|undefined)?.payment_sessions
  if(!Array.isArray(sessions))return
  const active=sessions.filter(row=>row?.provider_id==="pp_stripe_stripe"&&["pending","requires_more","error"].includes(row.status))
  return active.length===1?stripeSecret(active[0]):undefined
}

// The review belongs to the signed, workspace-scoped browser session. Only
// replay Medusa completion for the original cart after observing completion.
export async function recoverStripeCheckout(
  review: { token: string; providerId?: string; stripeCartId?: string; stripeFingerprint?: string } | undefined,
  input: Row,
  activeCartId: string | undefined,
  read: (id: string) => Promise<Row>,
  replay: (id: string) => Promise<Row>,
): Promise<Row | undefined> {
  const id = review?.stripeCartId
  if (!review || !id || !review.stripeFingerprint || review.providerId !== "pp_stripe_stripe" ||
      input.providerId !== review.providerId || input.stripeConfirmed !== true ||
      !review.token || input.reviewToken !== review.token || (activeCartId && activeCartId !== id)) return
  const cart = await read(id)
  if (cart.id !== id || typeof cart.completed_at !== "string" || !cart.completed_at) return
  return replay(id)
}
