"use client"
import {purchaseIsLocked} from "./approvals"
import type {BankView} from "./extensions"
import type {CompanyDocument,CompanyDocumentPage} from "./company-documents"

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"
import { clearPrivateTokenMemory } from "@/hooks/use-private-token"
import { invitationLoginDestination } from "./auth-navigation"
import type { Address, AccountState, CartLine, CommercialRecord, CommercialMessagePage } from "./data"
import type { PublicConfig as PublicCommerceConfig, Snapshot } from "./connected-contract"

type Reply = { snapshot: Snapshot; result?: { document?:CompanyDocument; documentPage?:CompanyDocumentPage; messages?: CommercialMessagePage["messages"]; count?: number; offset?: number; limit?: number; orderId?: string; pending?: boolean; placement?:{state:"requires_action"|"pending"|"reconciliation_required";resumeAvailable:boolean;requiresAction:boolean}; companyId?:string; invitationUrl?:string; bank?:BankView; creditHistory?:Record<string,unknown>; download?:{filename:string;mime_type:string;content_base64:string} } }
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

function useDemoValue(config: PublicCommerceConfig) {
  const router = useRouter()
  const pathname = usePathname()
  const companyMatch = pathname.match(/^\/business\/([^/]+)/)
  const scope = companyMatch ? decodeURIComponent(companyMatch[1]) : "personal"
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
  const mode=current?.mode ?? snapshot?.mode ?? config.mode
  const ready = !!current
  const company = current?.companies.find((item) => item.id === scope)
  const signedIn = !!current?.customer
  const business = !!company && signedIn && mode !== "b2c"
  const cartLocked=purchaseIsLocked({paymentPrepared:current?.extensions?.paymentPrepared,request:current?.extensions?.approvalCart?.request})

  const refresh = useCallback(async () => {
    const requestedScope = scopeRef.current
    const requestRevision = ++revision.current
    setError(null)
    try {
      const reply = await call("snapshot", requestedScope)
      if (requestRevision === revision.current && requestedScope === scopeRef.current) setSnapshot(reply.snapshot)
    } catch (failure) {
      if (requestRevision === revision.current && requestedScope === scopeRef.current) {
        setSnapshot(null)
        setError(failure instanceof Error ? failure.message : "Could not load Medusa.")
      }
    }
  }, [])
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      clearPrivateTokenMemory(pathname)
      setCartOpen(false)
      setSearchOpen(false)
      setWorkspaceOpen(false)
      setRecovery({pending:scope!=="personal"&&!!sessionStorage.getItem(recoveryKey(scope)),carts:[],loading:false})
      void refresh()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [scope, pathname, refresh])

  const go = (path: string) => {
    setCartOpen(false)
    setSearchOpen(false)
    setWorkspaceOpen(false)
    router.push(path)
  }
  const href = (path: string) => business ? `/business/${encodeURIComponent(company!.id)}${path}` : path
  const mutate = async (action: string, input: unknown = {}) => {
    if (inFlight.current) throw new Error("Wait for the current request to finish.")
    const requestedScope = scopeRef.current
    const requestRevision = ++revision.current
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      const reply = await call(action, requestedScope, input)
      if (requestRevision === revision.current && requestedScope === scopeRef.current) setSnapshot(reply.snapshot)
      else await refresh() // A read may have overtaken this write; reconcile without repeating it.
      return reply
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "The request could not be completed."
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
    go(reply.snapshot.mode === "b2b" && reply.snapshot.companies.length ? `/business/${encodeURIComponent(reply.snapshot.companies[0].id)}/catalog` : "/account")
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
    if(cartLocked)throw new Error("This cart is awaiting approval or payment. Open checkout to resolve it before editing.")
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
  const loadRecoveryCarts = async () => {
    const requestedScope=scopeRef.current
    setRecovery(previous=>({...previous,pending:true,loading:true}))
    try {const reply=await mutate("loadRecoveryCarts");if(scopeRef.current===requestedScope)setRecovery(reply.snapshot.recovery)}
    finally {if(scopeRef.current===requestedScope)setRecovery(previous=>({...previous,loading:false}))}
  }
  const resolveRecovery = async (action:"selectRecoveryCart"|"discardRecovery",id?:string) => {
    const requestedScope=scopeRef.current
    await mutate(action,{id})
    sessionStorage.removeItem(recoveryKey(requestedScope))
    if(scopeRef.current===requestedScope)setRecovery({pending:false,carts:[],loading:false})
  }
  const selectRecoveryCart=(id:string)=>resolveRecovery("selectRecoveryCart",id)
  const discardRecovery=()=>resolveRecovery("discardRecovery")
  const acceptInvitation=async(token:string)=> {
    const reply=await mutate("acceptInvitation",{token})
    const id=reply.result?.companyId
    if(id&&reply.snapshot.companies.some(c=>c.id===id))go(`/business/${encodeURIComponent(id)}/catalog`)
    else if(reply.snapshot.companies.length===1)go(`/business/${encodeURIComponent(reply.snapshot.companies[0].id)}/catalog`)
    else go("/account")
  }
  const prepareCheckout=async(input:Checkout)=>{
    try{return await mutate("prepareCheckout",input)}
    catch(failure){await refresh().catch(()=>{});throw failure}
  }
  const updateQuantity = async (index: number, quantity: number) => safe(async () => {
    if(cartLocked)throw new Error("This cart is awaiting approval or payment. Open checkout to resolve it before editing.")
    if(recovery.pending)throw new Error("Resolve the unconfirmed cart before editing it.")
    const lineId = current?.cart.lines[index]?.id
    if (!lineId) throw new Error("Refresh this cart before editing it.")
    await mutate("updateQuantity", { index, quantity, lineId })
  })
  const placeOrder = async (input: Checkout) => {
    const requestedScope = scopeRef.current
    let reply: Reply
    try { reply = await mutate("checkout", input) }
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
  const requestQuote = async (title: string, message: string, lines?: CartLine[]) => {
    const requestedScope = scopeRef.current
    await mutate("requestQuote", { title, message, ...(lines ? { lines } : {}) })
    if (requestedScope !== scopeRef.current) return
    go(href("/quotes"))
    toast.success("Your quote request has been recorded by Medusa.")
  }
  const updateRecord = async (id: string, status: "Accepted" | "Declined") => safe(async () => {
    const requestedScope = scopeRef.current
    const record = current?.commercial.find((item) => item.id === id)
    if (!record || !Number.isSafeInteger(record.revision)) throw new Error("Refresh this offer before responding.")
    await mutate("updateRecord", { id, status, revision: record.revision })
    if (requestedScope !== scopeRef.current) return
    toast.success(status === "Accepted" ? "Offer accepted. Order placement is a separate step." : "Offer declined.")
  })
  const prepareOffer = async (record: CommercialRecord) => safe(async () => {
    if (record.company !== company?.id || !record.orderId) throw new Error("No confirmed order is available for this agreement.")
    go(href(`/orders/${encodeURIComponent(record.orderId)}`))
  })
  const updateAddress = async (address: Address) => {
    await mutate("updateAddress", { address })
    toast.success("Address saved.")
  }
  const switchCompany = (id: string) => {
    if (!current?.companies.some((item) => item.id === id) || mode === "b2c") return
    go(`/business/${encodeURIComponent(id)}/catalog`)
  }
  const lines = current?.cart.lines ?? []
  return {
    connected: true,
    refreshCommercial: refresh,
    readOrderDocuments: async (orderId: string, offset = 0): Promise<CompanyDocumentPage> => {
      const requestedScope = scopeRef.current
      const result = (await call("orderDocuments",requestedScope,{orderId,offset})).result
      if (requestedScope !== scopeRef.current) throw new Error("The company workspace has changed")
      if (!result?.documentPage) throw new Error("Order documents unavailable")
      return result.documentPage
    },
    readOrderDocument: async (orderId: string, documentId: string): Promise<CompanyDocument> => {
      const requestedScope = scopeRef.current
      const result = (await call("orderDocument",requestedScope,{orderId,documentId})).result
      if (requestedScope !== scopeRef.current) throw new Error("The company workspace has changed")
      if (!result?.document) throw new Error("Order document unavailable")
      return result.document
    },
    readCompanyDocuments: async (offset = 0): Promise<CompanyDocumentPage> => {
      const requestedScope = scopeRef.current
      const result = (await call("documents",requestedScope,{offset})).result
      if (requestedScope !== scopeRef.current) throw new Error("The company workspace has changed")
      if (!result?.documentPage) throw new Error("Document history is unavailable")
      return result.documentPage
    },
    readCompanyDocument: async (documentId: string): Promise<CompanyDocument> => {
      const requestedScope = scopeRef.current
      const result = (await call("document",requestedScope,{documentId})).result
      if (requestedScope !== scopeRef.current) throw new Error("The company workspace has changed")
      if (!result?.document) throw new Error("Document status is unavailable")
      return result.document
    },
    generateLineSheet: async (format: "pdf" | "xlsx", idempotency_key: string): Promise<CompanyDocument> => {
      const requestedScope = scopeRef.current
      try {
        const result = (await mutate("generateLineSheet",{format,idempotency_key})).result
        if (requestedScope !== scopeRef.current) throw new Error("The company workspace has changed")
        if (!result?.document) throw new Error("The export request could not be confirmed. Retry with the same request key.")
        return result.document
      } catch (failure) {await refresh().catch(() => {});throw failure}
    },
    readNegotiationMessages: async (id: string, offset = 0): Promise<CommercialMessagePage> => {
      const requestedScope = scopeRef.current
      const page = (await call("negotiationMessages", requestedScope, {id,offset})).result
      if (requestedScope !== scopeRef.current) throw new Error("The company workspace has changed")
      if (!page?.messages || page.count === undefined || page.offset === undefined || page.limit === undefined) throw new Error("Message history is unavailable")
      return {messages:page.messages,count:page.count,offset:page.offset,limit:page.limit}
    },
    respondNegotiation: async (id: string, operation: "reviseNegotiation" | "sendNegotiationMessage" | "cancelNegotiation", observedRevision: number, message?: string) => {
      try { await mutate(operation, {id, revision: observedRevision, ...(message?.trim() ? {message:message.trim()} : {})}) }
      catch (failure) { await refresh().catch(() => {}); throw failure }
    },
    extensions:current?.extensions??{paymentMethods:[]},
    applyCredit:async(amount?:number)=>{try{await mutate("applyCredit",amount===undefined?{}:{amount})}catch(failure){await refresh().catch(()=>{});throw failure}},
    removeCredit:async()=>{try{await mutate("removeCredit")}catch(failure){await refresh().catch(()=>{});throw failure}},
    creditHistory:async(accountId:string,offset=0)=>(await mutate("creditHistory",{accountId,offset})).result?.creditHistory,
    readBankOrder:async(orderId:string)=>(await mutate("bankOrder",{orderId})).result?.bank,
    uploadBankProof:async(input:{orderId?:string;filename:string;content_base64:string})=>{await mutate("uploadBankProof",input)},
    downloadBankProof:async(input:{orderId?:string;proofId:string;filename:string})=>{
      const requestedScope=scopeRef.current
      const download=(await mutate("downloadBankProof",input)).result?.download
      if(scopeRef.current!==requestedScope)return
      if(!download)throw new Error("Proof download is unavailable")
      const bytes=Uint8Array.from(atob(download.content_base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:download.mime_type}))
      const link=document.createElement("a");link.href=url;link.download=download.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    },
    listAction:async(operation:string,values:Record<string,unknown>={})=>{
      const requestedScope=scopeRef.current
      const response=await fetch("/api/commerce",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"lists",scope:requestedScope,input:{operation,values}})})
      const body=await response.json().catch(()=>null)
      if(!response.ok)throw new Error(body?.error||"The list operation could not be confirmed. Refresh before trying again.")
      if(scopeRef.current!==requestedScope)throw new Error("Your workspace changed. Open the list in the current workspace.")
      if(!body?.result?.payload||typeof body.result.payload!=="object")throw new Error("Incomplete list response")
      return body.result.payload as Record<string,unknown>
    },
    addListToCart:async(listId:string,itemIds?:string[])=>{
      if(cartLocked)throw new Error("This cart is awaiting approval or payment. Open checkout to resolve it before editing.")
      const requestedScope=scopeRef.current
      if(requestedScope!=="personal"&&(recovery.pending||sessionStorage.getItem(recoveryKey(requestedScope))))throw new Error("Resolve the unconfirmed cart before adding a list.")
      const intentId=crypto.randomUUID()
      const creating=requestedScope!=="personal"&&!current?.cart.id
      if(creating){sessionStorage.setItem(recoveryKey(requestedScope),"pending");setRecovery({pending:true,carts:[],loading:false})}
      if(!current?.cart.id)await mutate("ensureCart")
      if(scopeRef.current!==requestedScope)throw new Error("Your workspace changed. Open the list in the current workspace.")
      await mutate("listCart",{listId,intentId,...(itemIds?{itemIds}:{})})
      if(scopeRef.current===requestedScope){if(creating){sessionStorage.removeItem(recoveryKey(requestedScope));setRecovery({pending:false,carts:[],loading:false})};setCartOpen(true)}
    },
    approvalAction:async(operation:string,values:Record<string,unknown>={},readContext?:{signal?:AbortSignal;expectedScope?:string})=>{
      const requestedScope=scopeRef.current
      if(operation==="draft"&&readContext?.expectedScope!==undefined&&requestedScope!==readContext.expectedScope)throw new Error("Your workspace changed. Open the approval in the current workspace.")
      const response=await fetch("/api/commerce",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"approval",scope:requestedScope,input:{operation,values}}),...(operation==="draft"&&readContext?.signal?{signal:readContext.signal}:{})})
      const body=await response.json().catch(()=>null)
      if(!response.ok)throw Object.assign(new Error(body?.error||"The approval operation could not be confirmed. Refresh before trying again."),{status:response.status})
      if(scopeRef.current!==requestedScope)throw new Error("Your workspace changed. Open the approval in the current workspace.")
      if(!body?.result?.payload||typeof body.result.payload!=="object")throw new Error("Incomplete approval response")
      return body.result.payload as Record<string,unknown>
    },
    requestApproval:async()=>{await mutate("requestApproval");toast.success("Approval request recorded.")},
    placeOffer:async(id:string,revision:number)=>{
      const requestedScope=scopeRef.current,reply=await mutate("placeOffer",{id,revision})
      if(scopeRef.current!==requestedScope)throw new Error("Your workspace changed. Open the purchase in the current Company.")
      if(reply.result?.orderId)go(href(`/orders/${encodeURIComponent(reply.result.orderId)}`))
      return reply.result
    },
    cartId:current?.cart.id,
    cartLocked,
    admissionSettings:current?.admissionSettings??{registrationMode:"review",invitationsEnabled:false},
    countries:current?.countries??[],
    checkout:current?.checkout??{reviewed:false,shippingOptions:[]},
    recovery, loadRecoveryCarts, selectRecoveryCart, discardRecovery, acceptInvitation, prepareCheckout,
    mode,
    guestOrderRecovery: current?.guestOrderRecovery ?? false,
    ready, busy, error, pathname, company, companyMatch, scope, business, signedIn,
    customer: current?.customer ?? null,
    companies: current?.companies ?? [],
    products: current?.products ?? [],
    orders: current?.orders ?? [],
    commercial: current?.commercial ?? [],
    addresses: current?.addresses ?? {},
    team: current?.team ?? [],
    invitations: current?.invitations ?? [],
    admissions: current?.admissions ?? [],
    inviteMember: async (email:string,role?:"admin"|"employee") => (await mutate("inviteMember",{email,...(role?{role}:{})})).result?.invitationUrl,
    setMemberRole:async(customerId:string,role:"admin"|"employee")=>{await mutate("setMemberRole",{customerId,role})},
    retryInvitation: async (invitationId:string) => (await mutate("retryInvitation",{invitationId})).result?.invitationUrl,
    revokeInvitation: async (invitationId:string) => {await mutate("revokeInvitation",{invitationId})},
    updateProfile: async (input:{firstName:string;lastName:string;phone:string}) => {await mutate("updateProfile",input)},
    quotation: current?.quotation ?? false,
    quoteRequests: current?.quoteRequests ?? false,
    salesProposals: current?.salesProposals ?? false,
    accountState: (error ? "error" : "ready") as AccountState,
    productById: (id: string) => current?.products.find((item) => item.id === id),
    companyById: (id: string) => current?.companies.find((item) => item.id === id),
    price: (id: string) => current?.products.find((item) => item.id === id)?.price ?? Number.NaN,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: current?.cart.subtotal ?? 0,
    tax: current?.cart.tax ?? 0,
    shipping: current?.cart.shipping ?? 0,
    total: current?.cart.total ?? 0,
    cartOpen, setCartOpen, searchOpen, setSearchOpen, workspaceOpen, setWorkspaceOpen,
    go, href, switchCompany, refresh, login, register, signOut,
    add, updateQuantity, placeOrder, recoverGuestOrder, requestQuote, updateRecord, prepareOffer, updateAddress,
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
