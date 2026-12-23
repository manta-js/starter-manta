"use client"
import {useClientActions, approvalLocksCart, clientScope, workspaceHref, loginDestination, cartLockMessage} from "@manta/features.client"
import type {BankView} from "./extensions"
import type {CompanyDocument, CompanyDocumentPage} from "./company-documents"
import {createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from "react"
import {usePathname, useRouter, useSearchParams} from "next/navigation"
import {toast} from "sonner"
import {clearPrivateTokenMemory} from "@/hooks/use-private-token"
import {invitationLoginDestination} from "./auth-navigation"
import type {Address, AccountState, CartLine, CommercialMessagePage} from "./data"
import type {PublicConfig as PublicCommerceConfig, Snapshot} from "./connected-contract"
export type Reply = { snapshot: Snapshot; result?: { approval?:{id:string}; stripeClientSecret?:string; offerDelivery?:import("@/features/negotiation/delivery").OfferDelivery; document?:CompanyDocument; documentPage?:CompanyDocumentPage; messages?: CommercialMessagePage["messages"]; count?: number; offset?: number; limit?: number; orderId?: string; pending?: boolean; placement?:{state:"requires_action"|"pending"|"reconciliation_required";resumeAvailable:boolean;requiresAction:boolean}; companyId?:string; invitationUrl?:string; bank?:BankView; creditHistory?:Record<string,unknown>; download?:{filename:string;mime_type:string;content_base64:string} } }
type Registration = { firstName: string; lastName: string; email: string; password: string; company?: string; taxId?: string; address?: string; postal?: string; city?: string; country?:string; phone?:string }
type Checkout = { email: string; name: string; address: string; postal: string; city: string; country: string; phone?: string; shippingOptionId?:string; reviewToken?:string; providerId?:string }

function call(action: "orderDocuments" | "orderDocument", scope: string, input?: unknown): Promise<Pick<Reply,"result">>
function call(action: string, scope: string, input?: unknown): Promise<Reply>
async function call(action: string, scope: string, input: unknown = {}): Promise<Reply | Pick<Reply,"result">> {
  const viewProductId=window.location.pathname.match(/\/products\/([^/]+)$/)?.[1]
  const contextualInput=typeof input==="object"&&input!==null?{...input,...(viewProductId?{viewProductId:decodeURIComponent(viewProductId)}:{})}:input
  const response = await fetch("/api/commerce", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify({ action, scope, input:contextualInput }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw Object.assign(new Error(body?.error || "Medusa could not complete this request. Refresh before trying again."),{status:response.status})
  if (action === "orderDocuments" || action === "orderDocument") {
    if (!body?.result || typeof body.result !== "object") throw new Error("The Order document response was incomplete.")
  } else if (!body?.snapshot || typeof body.snapshot.scope !== "string") throw new Error("The commerce response was incomplete.")
  return body as Reply
}

function useDemoValue(config: PublicCommerceConfig,purchase?:string) {
  const router = useRouter()
  const pathname = usePathname()
  const {companyMatch,scope}=clientScope(pathname)
  const scopeRef = useRef(scope)
  useLayoutEffect(() => { scopeRef.current = scope }, [scope])
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [recovery, setRecovery] = useState<Snapshot["recovery"]>({pending:false,carts:[],loading:false})
  const recoveryKey=(companyScope:string)=>`manta_cart_recovery_${companyScope}`
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const revision = useRef(0)
  const [cartOpen, setCartOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const current = snapshot?.scope === scope ? snapshot : null
  const mode=config.mode
  const ready = !!current
  const company = current?.companies.find((item) => item.id === scope)
  const signedIn = !!current?.customer
  const business = !!company && signedIn && mode !== "b2c"
  const cartLocked=current?.extensions?.paymentPrepared===true||approvalLocksCart(current?.extensions?.approvalCart?.request)

  const refresh = useCallback(async () => {
    const requestedScope = scopeRef.current
    const requestRevision = ++revision.current
    setError(null)
    try {
      const reply = await call("snapshot", requestedScope,purchase?{purchase}:{})
      if (requestRevision === revision.current && requestedScope === scopeRef.current) setSnapshot(reply.snapshot)
    } catch (failure) {
      if (requestRevision === revision.current && requestedScope === scopeRef.current) {
        setSnapshot(null)
        setError(failure instanceof Error ? failure.message : "Could not load Medusa.")
      }
    }
  }, [purchase])
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      clearPrivateTokenMemory(pathname)
      setCartOpen(false)
      setSearchOpen(false)
      setWorkspaceOpen(false)
      setRecovery({pending:!purchase&&scope!=="personal"&&!!sessionStorage.getItem(recoveryKey(scope)),carts:[],loading:false})
      void refresh()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [scope, pathname, refresh,purchase])

  const go = (path: string) => {
    setCartOpen(false)
    setSearchOpen(false)
    setWorkspaceOpen(false)
    router.push(path)
  }
  const href = (path: string) => workspaceHref(business,company?.id,path)
  const mutate = async (action: string, input: unknown = {}) => {
    if (inFlight.current) throw new Error("Wait for the current request to finish.")
    const requestedScope = scopeRef.current
    const requestRevision = ++revision.current
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      const reply = await call(action, requestedScope, purchase?{...input as Record<string,unknown>,purchase}:input)
      if (requestRevision === revision.current && requestedScope === scopeRef.current) setSnapshot(reply.snapshot)
      else await refresh() // A read may have overtaken this write; reconcile without repeating it.
      return reply
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "The request could not be completed."
      // Delivery conflicts belong to the checkout. Preserve the active account and its cart.
      if (action === "setOfferDelivery" && failure instanceof Error && "status" in failure && failure.status === 409) {
        throw new Error("This proposal may be changing. Refresh delivery and total before continuing. If the problem persists, contact your sales team.")
      }
      if (requestedScope === scopeRef.current) setError(message)
      // Do not retry writes: their result may already have persisted in Medusa.
      throw failure instanceof Error ? failure : new Error(message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  const safe = async (operation: () => Promise<void>) => {
    try { await operation() } catch (failure) { toast.error(failure instanceof Error ? failure.message : "Could not complete the request.") }
  }
  const login = async (email: string, password: string, invitationToken?:string) => {
    const invitationDestination=invitationLoginDestination(pathname,window.location.search)
    const reply = await mutate("login", { email, password,...(invitationToken?{invitationToken}:{}) })
    if(invitationDestination)return
    go(loginDestination(reply.snapshot))
  }
  const register = async (input: Registration, businessRegistration: boolean, invitationToken?:string) => {
    const reply=await mutate("register", { ...input, business: businessRegistration,...(invitationToken?{invitationToken}:{}) })
    if (!businessRegistration && !invitationToken) go("/account")
    return reply.result
  }
  const signOut = async () => safe(async () => {
    await mutate("logout")
    if(!["/business-invitation","/business-approvals"].includes(pathname))go("/login")
  })
  const add = async (lines: CartLine[], open = true) => safe(async () => {
    if(cartLocked)throw new Error(cartLockMessage)
    const initiatingScope=scopeRef.current
    if(initiatingScope!==scope)throw new Error("Your workspace changed. Choose the product in the current workspace.")
    if(scope!=="personal"&&(recovery.pending||sessionStorage.getItem(recoveryKey(scope))))throw new Error("Resolve the unconfirmed cart before adding products.")
    const intentId=crypto.randomUUID()
    const creating=scope!=="personal"&&!current?.cart.id
    if(creating){sessionStorage.setItem(recoveryKey(scope),"pending");setRecovery({pending:true,carts:[],loading:false});setCartOpen(true)}
    // Persist the signed cart reference before the line write in either workspace.
    // A transport retry then uses the same cart and the same business intent.
    if(!current?.cart.id)await mutate("ensureCart")
    if(scopeRef.current!==initiatingScope)throw new Error("Your workspace changed. Choose the product in the current workspace.")
    await mutate("add", { lines, intentId })
    if(creating&&scopeRef.current===scope){sessionStorage.removeItem(recoveryKey(scope));setRecovery({pending:false,carts:[],loading:false})}
    if (open && scopeRef.current === scope) setCartOpen(true)
    else toast.success("Selection added to your cart.")
  })
  const prepareCheckout=async(input:Checkout)=>{
    try{return await mutate("prepareCheckout",input)}
    catch(failure){await refresh().catch(()=>{});throw failure}
  }
  const updateQuantity = async (index: number, quantity: number) => safe(async () => {
    if(cartLocked)throw new Error(cartLockMessage)
    if(recovery.pending)throw new Error("Resolve the unconfirmed cart before editing it.")
    const lineId = current?.cart.lines[index]?.id
    if (!lineId) throw new Error("Refresh this cart before editing it.")
    await mutate("updateQuantity", { index, quantity, lineId })
  })
  const placeOrder = async (input: Checkout, confirmCard?:import("@/components/stripe-card").ConfirmCard) => {
    const requestedScope = scopeRef.current
    let reply: Reply
    try {
      reply = await mutate("checkout", input)
      if(reply.result?.stripeClientSecret){
        if(!confirmCard||input.providerId!=="pp_stripe_stripe"||requestedScope!==scopeRef.current)throw new Error("Review your payment again.")
        await confirmCard(reply.result.stripeClientSecret)
        if(requestedScope!==scopeRef.current)throw new Error("Workspace changed. Check your orders.")
        reply=await mutate("checkout",{...input,stripeConfirmed:true})
      }
    }
    catch (failure) {
      // Reconcile a possibly committed order by reading; preserve the original failure.
      if (requestedScope === scopeRef.current) await refresh().catch(() => {})
      throw failure
    }
    if (requestedScope !== scopeRef.current) return
    const orderId = reply.result?.orderId
    if (!orderId) throw new Error("Medusa did not confirm an order. Refresh before trying again.")
    go(href(`/orders/${encodeURIComponent(orderId)}`))
  }
  const recoverGuestOrder = async () => {
    const requestedScope = scopeRef.current
    const reply = await mutate("recoverGuestOrder")
    if (requestedScope !== scopeRef.current) return
    const orderId = reply.result?.orderId
    if (!orderId) throw new Error("The order confirmation is not available. Refresh before trying again.")
    go(`/orders/${encodeURIComponent(orderId)}`)
  }
  const updateAddress = async (address: Address) => {
    await mutate("updateAddress", { address })
    toast.success("Address saved.")
  }
  const lines = current?.cart.lines ?? []
  return {
    config, connected: true,
    refreshCommercial: refresh,
    extensions:current?.extensions??{paymentMethods:[]},
    cartId:current?.cart.id,
    cartLocked,
    admissionSettings:current?.admissionSettings??{registrationMode:"review",invitationsEnabled:false},
    countries:current?.countries??[],
    checkout:current?.checkout??{reviewed:false,shippingOptions:[]},
    recovery, prepareCheckout,
    mode,
    guestOrderRecovery: current?.guestOrderRecovery ?? false,
    ready, busy, error, pathname, company, companyMatch, scope, business, signedIn,
    customer: current?.customer ?? null,
    companies: current?.companies ?? [],
    products: current?.products ?? [],
    orders: current?.orders ?? [],
    commercial: current?.commercial ?? [],
    billingAddress: current?.billingAddress,
    addresses: current?.addresses ?? {},
    team: current?.team ?? [],
    invitations: current?.invitations ?? [],
    admissions: current?.admissions ?? [],
    updateProfile: async (input:{firstName:string;lastName:string;phone:string}) => {await mutate("updateProfile",input)},
    assistance: current?.assistance ?? false,
    quoteRequests: current?.quoteRequests ?? false,
    salesProposals: current?.salesProposals ?? false,
    accountState: (error ? "error" : "ready") as AccountState,
    productById: (id: string) => current?.products.find((item) => item.id === id),
    companyById: (id: string) => current?.companies.find((item) => item.id === id),
    price: (id: string) => current?.products.find((item) => item.id === id)?.price ?? Number.NaN,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    discount: current?.cart.discount,
    subtotal: current?.cart.subtotal ?? 0,
    tax: current?.cart.tax ?? 0,
    shipping: current?.cart.shipping ?? 0,
    total: current?.cart.total ?? 0,
    cartOpen, setCartOpen, searchOpen, setSearchOpen, workspaceOpen, setWorkspaceOpen,
    go, href, refresh, login, register, signOut,
    add, updateQuantity, placeOrder, recoverGuestOrder, updateAddress,
    ...useClientActions({call,mutate,getScope:()=>clientScope(window.location.pathname).scope,scope,current,company,go,href,refresh,safe,cartLocked,recovery,recoveryKey,setRecovery,setCartOpen}),
  }
}
type DemoValue = ReturnType<typeof useDemoValue>
const DemoContext = createContext<DemoValue | null>(null)
export function DemoProvider({ children, config }: { children: ReactNode; config: PublicCommerceConfig }) {
  const value = useDemoValue(config)
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}
export function useDemo() {
  const value = useContext(DemoContext)
  if (!value) throw new Error("Missing commerce provider")
  return value
}

export function PurchaseCheckoutBoundary({children}:{children:ReactNode}){
  const purchase=useSearchParams().get("purchase")
  const {config,scope}=useDemo()
  if(purchase===null)return children
  if(!purchase)return <p role="alert">Invalid purchase request.</p>
  return <PurchaseCheckout key={scope+":"+purchase} purchase={purchase} config={config}>{children}</PurchaseCheckout>
}
function PurchaseCheckout({children,config,purchase}:{children:ReactNode;config:PublicCommerceConfig;purchase:string}){
  const value=useDemoValue(config,purchase)
  if(!value.ready)return value.error?<p role="alert">{value.error}</p>:<p role="status">Loading purchase…</p>
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}
