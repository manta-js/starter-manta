import {cartLineIntentId,cartLineIntentRequest,cartLineIntentStatus} from "./cart-line-intent"
import {approvalRequest,readCartApproval,readDraftApproval} from "./approval-protocol"
import {listRequest} from "./lists-protocol"
import {purchaseIsLocked} from "../approvals"
import { workspaceRole } from "./company-protocol"
import type {ExtensionState,BankView,CreditView,PurchaseView} from "../extensions"
import {extensionRequest,paymentMethods,paymentChoice} from "./extension-protocol"
import { selectedProductVariant } from "../product"
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto"
import { cookies } from "next/headers"
import { buildAdmissionPayload } from "./admission-payload"
import { customerRegistrationRequest } from "./customer-registration"
import { effectiveCommerceMode, invitationActionAllowed } from "../commerce"
import type { Snapshot } from "../connected-contract"
import { completedGuestCartId } from "./guest-order-recovery"
import { checkoutFingerprint, checkoutCommercialFingerprint, checkoutDeliveryFingerprint, canReuseCheckoutReview, restoreFrozenCheckoutReview } from "./checkout-review"
import { getConfig } from "./config"
import { companyIndexResult, indexResult, rankedProducts, nextSearchOffset, searchInput, searchProductFields } from "./product-search"
import { companyRequest, listCompanyPages, listCompanyResourcePages } from "./company-protocol"
import { readCapabilities } from "./commercial"
import { documentRequest } from "./document-protocol"
import { object, array, text, mapProduct, mapCart, emptyCart, mapOrder, mapAddress, mapNegotiation, shippingAddressTarget, type Entity } from "./mapping"

export class CommerceError extends Error { constructor(message:string, public status=400) { super(message) } }
const identifier = (value:unknown) => { if(typeof value!=="string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) throw new CommerceError("Invalid identifier"); return value }
function publicDocument(value: unknown, orderId?: string) {
  const document = object(value)
  if (typeof document.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(document.id) || !text(document.filename) || !text(document.format) || !["queued","running","uploading","ready","failed","cancelled"].includes(text(document.status))) throw new CommerceError("Document status is unavailable",502)
  const metadata = object(document.metadata)
  if (orderId !== undefined && (metadata.order_id !== orderId || !text(metadata.fulfillment_id) || document.format !== "pdf" || !["active","cancelled","unavailable"].includes(text(document.source_status)))) throw new CommerceError("Order document source is unavailable",502)
  const progress = document.progress == null ? null : object(document.progress)
  if (progress && (typeof progress.completed !== "number" || !Number.isFinite(progress.completed) || (progress.total !== undefined && (typeof progress.total !== "number" || !Number.isFinite(progress.total))))) throw new CommerceError("Document progress is unavailable",502)
  return {...(orderId !== undefined ? {source_status:document.source_status} : {}),id:document.id,filename:text(document.filename),format:text(document.format),status:document.status,created_at:text(document.created_at)||undefined,requested_at:text(document.requested_at)||null,progress:progress ? {completed:progress.completed,total:progress.total,phase:text(progress.phase)||undefined} : null,error_code:text(document.error_code)||null,metadata:{company_id:text(metadata.company_id)||undefined,order_id:text(metadata.order_id)||undefined,fulfillment_id:text(metadata.fulfillment_id)||undefined}}
}
function publicDocumentPage(response: Entity, orderId?: string) {
  if (!Array.isArray(response.documents) || !Number.isSafeInteger(response.count) || Number(response.count) < 0 || !Number.isSafeInteger(response.offset) || Number(response.offset) < 0 || !Number.isSafeInteger(response.limit) || Number(response.limit) < 1) throw new CommerceError("Document history is unavailable",502)
  return {documents:response.documents.map(value=>publicDocument(value,orderId)),count:response.count,offset:response.offset,limit:response.limit}
}
const field = (value:unknown, label:string, max=200) => { const result=text(value).trim(); if(!result || result.length>max) throw new CommerceError(`Check ${label}`); return result }
const quantity = (value:unknown) => { if(!Number.isSafeInteger(value)||Number(value)<1||Number(value)>10000) throw new CommerceError("Quantity must be between 1 and 10,000"); return Number(value) }
const cartFields = "id,updated_at,*items,*items.variant,*items.product,*shipping_address,*billing_address,*shipping_methods,*payment_collection.payment_sessions,*credit_lines,*region,+total,+subtotal,+shipping_total,+tax_total"
type Session = { mode?:Snapshot["mode"]; owner:string|null; carts:Record<string,string>; guestOrder?:string; pendingGuestOrderCart?:string; reviews?:Record<string,{token:string; fingerprint:string; shippingOptions:Snapshot["checkout"]["shippingOptions"]; selectedShippingOptionId:string;providerId?:string;deliveryFingerprint?:string;commercialFingerprint?:string}> }
export async function commerce(action:string, requestedScope:string, input:Entity) {
  if(!["placeOffer","approval","requestApproval","lists","listCart","applyCredit","removeCredit","uploadBankProof","bankOrder","creditHistory","downloadBankProof","snapshot","search","ensureCart","login","register","logout","add","updateQuantity","checkout","prepareCheckout","acceptInvitation","loadRecoveryCarts","selectRecoveryCart","discardRecovery","recoverGuestOrder","requestQuote","updateRecord","updateAddress","updateProfile","inviteMember","setMemberRole","retryInvitation","revokeInvitation","orderDocuments","orderDocument","documents","document","generateLineSheet","negotiationMessages","reviseNegotiation","sendNegotiationMessage","cancelNegotiation"].includes(action))throw new CommerceError("Unsupported commerce action")
  const config=getConfig(), jar=await cookies(), prefix=`manta_${config.mode}_`
  const options={httpOnly:true,secure:config.secure,sameSite:"lax" as const,path:"/",maxAge:60*60*24*7}
  let token=jar.get(`${prefix}auth`)?.value || ""
  const sign=(payload:string)=>createHmac("sha256",config.secret).update(payload).digest("base64url")
  let session:Session={owner:null,carts:{}}
  const encoded=jar.get(`${prefix}commerce`)?.value
  if(encoded) { const [payload,mac]=encoded.split("."); const expected=sign(payload || ""); if(mac && mac.length===expected.length && timingSafeEqual(Buffer.from(mac),Buffer.from(expected))) { try { const parsed=JSON.parse(Buffer.from(payload,"base64url").toString()); if(parsed && typeof parsed.carts==="object" && !Array.isArray(parsed.carts)) session=parsed } catch {} } }
  const save=()=> { const payload=Buffer.from(JSON.stringify(session)).toString("base64url"); jar.set(`${prefix}commerce`,`${payload}.${sign(payload)}`,options) }
  const fetchMedusa=async(path:string, method="GET", body?:Entity, query?:Record<string,string|number|string[]>):Promise<Entity>=> {
    const url=new URL(path,config.backend)
    if(query) for(const [key,value] of Object.entries(query)) {
      if(Array.isArray(value))for(const item of value)url.searchParams.append(`${key}[]`,item)
      else url.searchParams.set(key,String(value))
    }
    let response:Response
    try { response=await fetch(url,{method,headers:{"x-publishable-api-key":config.key,...(token?{authorization:`Bearer ${token}`} : {}),...(body?{"content-type":"application/json"}: {})},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(30000)}) } catch { throw new CommerceError(method==="GET" ? "Medusa is unavailable. Try refreshing." : "The action could not be confirmed. Refresh your records before trying again.",502) }
    let value:Entity={}
    try { value=object(await response.json()) } catch { if(response.ok) throw new CommerceError("Invalid Medusa response",502) }
    if(!response.ok) throw new CommerceError(text(value.message)||"Medusa refused this operation",response.status)
    return value
  }
  const registrationRequest=(invitationToken:unknown,profile:Entity)=> {
    try{return customerRegistrationRequest(invitationToken,profile)}
    catch(error){throw new CommerceError(error instanceof Error?error.message:"Check your invitation link",400)}
  }
  const companyApi=async(scope:string, operation:string, values:Entity={})=> { const request=companyRequest(scope,operation,values); return fetchMedusa(request.path,request.method,request.body,request.query) }
  let mode=config.mode
  let scope=requestedScope || "personal"
  if(scope!=="personal") identifier(scope)
  if(action==="logout") {
    if(config.mode!=="b2c"&&(session.mode==="mixed"||session.mode==="b2b"))mode=session.mode
    jar.delete(`${prefix}auth`)
    session={owner:null,carts:{},mode}
    save()
    const snapshot:Snapshot={guestOrderRecovery:false,admissionSettings:{registrationMode:"review",invitationsEnabled:false},countries:[],checkout:{reviewed:false,shippingOptions:[]},recovery:{pending:false,carts:[],loading:false},mode:mode,scope:"personal",customer:null,companies:[],products:[],orders:[],commercial:[],addresses:{},team:[],invitations:[],admissions:[],cart:emptyCart(),quotation:false,quoteRequests:false,salesProposals:false}
    return {snapshot}
  }
  const capabilities=mode!=="b2c" ? readCapabilities(await fetchMedusa("/store/b2b/starter-capabilities")) : undefined
  mode=effectiveCommerceMode(mode,capabilities?.mode)
  if (action === "orderDocuments" || action === "orderDocument") {
    if (!token) throw new CommerceError("Sign in to read Order documents",401)
    if (scope === "personal" || !capabilities?.documents?.installed || !capabilities.documents.read) throw new CommerceError("Company Order documents are unavailable",403)
    const orderId = identifier(input.orderId)
    const scoped = await companyApi(scope,"order",{orderId})
    if (object(scoped.order).id !== orderId) throw new CommerceError("This order is not part of the current workspace",403)
    let request
    try { request = documentRequest(scope,action,config,input) }
    catch (failure) { throw new CommerceError(failure instanceof Error ? failure.message : "Invalid Order document request",400) }
    const response = await fetchMedusa(request.path,request.method,request.body,request.query)
    return {result:action === "orderDocuments" ? {documentPage:publicDocumentPage(response,orderId)} : {document:publicDocument(response.document,orderId)}}
  }
  let admissionSettings:Snapshot["admissionSettings"]={registrationMode:"review",invitationsEnabled:false}
  if(mode!=="b2c") { const settings=object((await fetchMedusa("/store/b2b/admission-settings")).admission_settings); if(!["review","immediate","invitation_only"].includes(text(settings.registration_mode)))throw new CommerceError("Business admission settings are unavailable",502); admissionSettings={registrationMode:settings.registration_mode as Snapshot["admissionSettings"]["registrationMode"],invitationsEnabled:settings.invitations_enabled===true} }
  const region=object((await fetchMedusa(`/store/regions/${identifier(config.region)}`)).region)
  const countries=array(region.countries).map(c=>({code:text(c.iso_2),name:text(c.display_name)||text(c.name)}))
  const defaults={admissionSettings,countries,checkout:{reviewed:false,shippingOptions:[]},recovery:{pending:false,carts:[],loading:false}}
  let result:Entity|undefined
  let admissionPayload:Entity|undefined
  let reuseCustomer=false
  if((action==="login"||action==="register")&&input.invitationToken!==undefined) {
    registrationRequest(input.invitationToken,{})
    if(mode==="b2c")throw new CommerceError("Business invitations are unavailable",403)
  }
  if(action==="register") {
    field(input.firstName,"first name");field(input.lastName,"last name")
    if(input.business) {
      if(mode==="b2c")throw new CommerceError("Business admission is unavailable in this storefront",403)
      if(admissionSettings.registrationMode==="invitation_only")throw new CommerceError("Company registration is by merchant invitation only",403)
      try{admissionPayload=buildAdmissionPayload(input,region)}
      catch(error){throw new CommerceError(error instanceof Error?error.message:"Check company details",400)}
      if(token) { const actor=object((await fetchMedusa("/store/customers/me")).customer); if(text(actor.email).toLowerCase()!==field(input.email,"email",254).toLowerCase())throw new CommerceError("Use the signed-in contact email",403);reuseCustomer=true }
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field(input.email,"email",254)))throw new CommerceError("Check email")
    }
  }
  if(action==="login" || (action==="register"&&!reuseCustomer)) {
    const email=field(input.email,"email",254), password=text(input.password)
    if(!password || password.length>256)throw new CommerceError("Check password")
    if(action==="register") {
      try {
        const registered=await fetchMedusa("/auth/customer/emailpass/register","POST",{email,password})
        token=field(registered.token,"authentication token",16000)
      } catch(error) {
        // An identity may exist after an interrupted Customer creation. Prove its
        // credentials again, then inspect its actor before any binding write.
        if(!(error instanceof CommerceError)||![401,409].includes(error.status))throw error
        token=field((await fetchMedusa("/auth/customer/emailpass","POST",{email,password})).token,"authentication token",16000)
      }
    } else token=field((await fetchMedusa("/auth/customer/emailpass","POST",{email,password})).token,"authentication token",16000)
    let boundCustomer:Entity|undefined
    try {
      boundCustomer=object((await fetchMedusa("/store/customers/me")).customer)
      if(!text(boundCustomer.id))throw new CommerceError("Customer identity could not be confirmed",502)
    } catch(error) {if(!(error instanceof CommerceError)||error.status!==401)throw error}
    if(boundCustomer && action==="register")throw new CommerceError("This account already exists. Sign in with your password to continue.",409)
    if(!boundCustomer) {
      const registration=registrationRequest(input.invitationToken,{email,...(action==="register"?{first_name:field(input.firstName,"first name",100),last_name:field(input.lastName,"last name",100),...(input.phone?{phone:input.phone}:{})}:{})})
      await fetchMedusa(registration.path,"POST",registration.body)
    }
    const anonymousCart=mode!=="b2b" && session.owner===null ? session.carts.personal : undefined
    // Claim and native creation return no usable actor JWT: always authenticate again.
    const authenticated=await fetchMedusa("/auth/customer/emailpass","POST",{email,password})
    token=field(authenticated.token,"authentication token",16000)
    if(action==="register"&&input.invitationToken!==undefined)await fetchMedusa("/store/customers/me","POST",{first_name:field(input.firstName,"first name",100),last_name:field(input.lastName,"last name",100),...(input.phone?{phone:input.phone}:{})})
    let cartOwner:string|null=null
    if(anonymousCart) {
      const identity=object((await fetchMedusa("/store/customers/me")).customer)
      cartOwner=identifier(identity.id)
      const cartId=identifier(anonymousCart)
      const original=object((await fetchMedusa(`/store/carts/${cartId}`,"GET",undefined,{fields:"id,customer_id,completed_at"})).cart)
      if(original.completed_at || (original.customer_id && original.customer_id!==cartOwner))throw new CommerceError("This cart can no longer be transferred. Refresh before signing in again.",409)
      // A previous response may have been lost after the native transfer committed.
      // Reading the same bound Customer confirms success without replaying the write.
      if(original.customer_id!==cartOwner) {
        const transferred=object((await fetchMedusa(`/store/carts/${cartId}/customer`,"POST")).cart)
        if(transferred.id!==cartId || transferred.customer_id!==cartOwner)throw new CommerceError("Cart transfer could not be confirmed. Refresh before trying again.",409)
      }
    }
    jar.set(`${prefix}auth`,token,options)
    session={owner:cartOwner,carts:anonymousCart?{personal:anonymousCart}:{}}
    save(); scope="personal"
  }
  if(action==="updateProfile") {
    if(!token)throw new CommerceError("Sign in to update your profile",401)
    await fetchMedusa("/store/customers/me","POST",{first_name:field(input.firstName,"first name",100),last_name:field(input.lastName,"last name",100),phone:input.phone ? field(input.phone,"phone",50) : ""})
  }
  let customer:Snapshot["customer"]=null, nativeCustomer:Entity={}
  if(token) {
    try { nativeCustomer=object((await fetchMedusa("/store/customers/me")).customer); customer={id:text(nativeCustomer.id),firstName:text(nativeCustomer.first_name),lastName:text(nativeCustomer.last_name),email:text(nativeCustomer.email),phone:text(nativeCustomer.phone)} }
    catch(error) { if(error instanceof CommerceError && error.status===401) {token="";jar.delete(`${prefix}auth`);session={owner:null,carts:{}};save()} else throw error }
  }
  if(session.owner && session.owner!==customer?.id) {session={owner:customer?.id || null,carts:{}};save()}
  if(customer && session.owner!==customer.id) {session.owner=customer.id;save()}
  let companies:Snapshot["companies"]=[], quotation=false,quoteRequests=false,salesProposals=false
  if(mode!=="b2c") {
    quotation=capabilities!.quotation.read;quoteRequests=capabilities!.quotation.canInitiate;salesProposals=capabilities!.salesProposals.read
    if(customer) companies=(await listCompanyPages(async(offset,limit)=> {const result=await fetchMedusa("/store/b2b/me/companies","GET",undefined,{offset,limit});return {companies:array(result.companies).map(c=>({id:text(c.id),name:text(c.name),currency_code:text(c.currency_code),buyer_id:text(c.buyer_id),buyer_role:workspaceRole(c.buyer_role)})),count:Number(result.count)}})).map(c=>({id:c.id,name:c.name,role:workspaceRole(c.buyer_role),buyerId:c.buyer_id,currencyCode:c.currency_code,initials:c.name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase()}))
  }
  if(admissionPayload) {
    const admission=await fetchMedusa("/store/b2b/admission-requests","POST",admissionPayload), status=object(admission.admission_request).status
    if(status!=="pending"&&!(status==="approved"&&object(admission.company).id))throw new CommerceError("Business admission could not be confirmed",502)
    result={pending:status==="pending",companyId:object(admission.company).id}
    if(customer&&status==="approved")companies=(await listCompanyPages(async(offset,limit)=>{const response=await fetchMedusa("/store/b2b/me/companies","GET",undefined,{offset,limit});return {companies:array(response.companies).map(c=>({id:text(c.id),name:text(c.name),currency_code:text(c.currency_code),buyer_id:text(c.buyer_id),buyer_role:workspaceRole(c.buyer_role)})),count:Number(response.count)}})).map(c=>({id:c.id,name:c.name,role:workspaceRole(c.buyer_role),buyerId:c.buyer_id,currencyCode:c.currency_code,initials:c.name.slice(0,2).toUpperCase()}))
  }
  if(action==="acceptInvitation") {
    if(!customer)throw new CommerceError("Sign in before accepting an invitation",401)
    if(typeof input.token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(input.token))throw new CommerceError("Invalid invitation token")
    const accepted=await fetchMedusa("/store/b2b/invitations/accept","POST",{token:input.token})
    companies=(await listCompanyPages(async(offset,limit)=>{const response=await fetchMedusa("/store/b2b/me/companies","GET",undefined,{offset,limit});return {companies:array(response.companies).map(c=>({id:text(c.id),name:text(c.name),currency_code:text(c.currency_code),buyer_id:text(c.buyer_id),buyer_role:workspaceRole(c.buyer_role)})),count:Number(response.count)}})).map(c=>({id:c.id,name:c.name,role:workspaceRole(c.buyer_role),buyerId:c.buyer_id,currencyCode:c.currency_code,initials:c.name.slice(0,2).toUpperCase()}))
    result={companyId:text(object(accepted.company).id)||text(object(accepted.invitation).company_id)||text(accepted.company_id)}
  }
  const business=scope!=="personal"
  if(business && (!customer || !companies.some(c=>c.id===scope))) throw new CommerceError("You do not have access to this workspace",customer?403:401)
  if(action==="setMemberRole"){if(!business)throw new CommerceError("Choose a company workspace",403);await companyApi(scope,"setMemberRole",input)}
  if(["inviteMember","retryInvitation","revokeInvitation"].includes(action)) {
    if(!business)throw new CommerceError("Choose a company workspace to manage invitations",403)
    if(!invitationActionAllowed(action,admissionSettings.invitationsEnabled))throw new CommerceError("Company invitations are disabled",403)
    const issued=await companyApi(scope,action,input)
    const invitationToken=text(issued.token)
    // Build the local acceptance URL from the Core token; never expose tokens in listing snapshots.
    result=invitationToken ? {invitationUrl:`/business-invitation?token=${encodeURIComponent(invitationToken)}`} : {}
  }
  const extensionApi=async(operation:string,values:Entity={})=>{let request;try{request=extensionRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Invalid extension request",400)};return fetchMedusa(request.path,request.method,request.body,request.query)}
  let bankFeature=capabilities?.bankTransfer
  if(customer&&!bankFeature){
    try{const response=await fetchMedusa("/store/bank-transfer-settings");const capability=object(response.bank_transfer_capability);bankFeature={installed:true,read:true,canInitiate:capability.available===true}}
    catch(error){if(!(error instanceof CommerceError)||error.status!==404)throw error}
  }
  const availableMethods=paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer)
  const extensions:ExtensionState={documents:capabilities?.documents,lists:capabilities?.lists,approvals:capabilities?.approvals,purchaseRules:capabilities?.purchaseRules,companyCredit:capabilities?.companyCredit,bankTransfer:bankFeature,paymentMethods:availableMethods}
  const shopping=business || mode!=="b2b"
  if(!shopping && !["snapshot","login","logout","register","acceptInvitation","updateAddress","updateProfile"].includes(action)) throw new CommerceError("Use an authorised company workspace to shop",403)
  const approvalApi=async(operation:string,values:Entity={})=>{let request;try{request=approvalRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check approval request")};return fetchMedusa(request.path,request.method,request.body,request.query)}
  if(action==="approval") {
    if(!business||!customer||!capabilities?.approvals?.read)throw new CommerceError("Company approvals are unavailable",customer?403:401)
    const operation=text(input.operation)
    if(operation==="request"||operation==="cart")throw new CommerceError("Use the current reviewed cart")
    const values=object(input.values),payload=await approvalApi(operation,values)
    if(operation==="draft")return{result:{payload:readDraftApproval(payload,{draftOrderId:identifier(values.draftOrderId),revision:typeof values.revision==="number"?values.revision:NaN,propositionId:identifier(values.propositionId),acceptanceId:identifier(values.acceptanceId)})}}
    return {result:{payload}}
  }
  const listsApi=async(operation:string,values:Entity={})=>{let request;try{request=listRequest(scope,operation,values)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check list request")};return fetchMedusa(request.path,request.method,request.body,request.query)}
  if(action==="lists") {
    if(!customer||!capabilities?.lists?.read)throw new CommerceError("Saved lists are unavailable",customer?403:401)
    const operation=text(input.operation)
    if(operation==="cart")throw new CommerceError("Use the current cart transfer action")
    return {result:{payload:await listsApi(operation,object(input.values))}}
  }
  if(capabilities?.lists?.installed){
    const settings=object((await fetchMedusa("/store/lists-settings")).settings)
    if(["enabled","personal_enabled","company_enabled","templates_enabled"].some(key=>typeof settings[key]!=="boolean"))throw new CommerceError("List settings are unavailable",502)
    extensions.listSettings=settings as NonNullable<ExtensionState["listSettings"]>
  }
  if(action==="search") {
    let query:ReturnType<typeof searchInput>
    try {query=searchInput(input)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check your search")}
    if(!query.query)return {result:{search:{products:[],count:0,nextOffset:null,...query}}}
    let indexed:Entity
    try {
      indexed=business
      ? await companyApi(scope,"search",{region_id:config.region,sales_channel_id:config.channel,q:query.query,offset:query.offset,limit:query.limit})
      : await fetchMedusa("/store/search","POST",{entity:"product",fields:["id"],filters:{q:query.query,sales_channel_ids:[config.channel]},pagination:{skip:query.offset,take:query.limit}})
    }catch(error){
      if(error instanceof CommerceError&&error.status===404)throw new CommerceError("Product search is not configured on this Medusa backend.",503)
      throw error
    }
    const found=business ? companyIndexResult(indexed) : indexResult(indexed)
    if(!Number.isSafeInteger(found.count)||found.count<0)throw new CommerceError("Search index is unavailable",503)
    const products:Snapshot["products"]=[]
    if(found.ids.length) {
      const filter={region_id:config.region,sales_channel_id:config.channel,ids:found.ids,id:found.ids,offset:0,limit:found.ids.length}
      const hydrated=business ? await companyApi(scope,"catalog",filter) : await fetchMedusa("/store/products","GET",undefined,{region_id:config.region,sales_channel_id:config.channel,id:found.ids,limit:found.ids.length,fields:searchProductFields})
      products.push(...array(hydrated.products).map(mapProduct))
    }
    return {result:{search:{products:rankedProducts(found.ids,products),count:found.count,nextOffset:nextSearchOffset(indexed,query.offset,query.limit,business),...query}}}
  }
  const products:Snapshot["products"]=[]
  if(shopping) {
    for(let offset=0;;offset+=100) {
      const result=business ? await companyApi(scope,"catalog",{region_id:config.region,sales_channel_id:config.channel,offset,limit:100}) : await fetchMedusa("/store/products","GET",undefined,{region_id:config.region,sales_channel_id:config.channel,offset,limit:100,fields:"id,title,description,handle,thumbnail,metadata,*variants,*variants.calculated_price,*variants.options,*options,*images,*collection,*type"})
      const page=array(result.products);products.push(...page.map(mapProduct)); if(offset+page.length>=Number(result.count??page.length)) break; if(!page.length) throw new CommerceError("Incomplete product catalogue",502)
    }
  }
  if(business&&capabilities?.purchaseRules?.read){
    const variants=products.flatMap(product=>(product.variants??[]).map(variant=>({product,variant})))
    try {
      const resolved=new Map<string,number>()
      for(let offset=0;offset<variants.length;offset+=100){
        const batch=variants.slice(offset,offset+100),requested=new Map(batch.map(item=>[item.variant.id,item.product.id]))
        const response=await extensionApi("productRules",{variantIds:[...requested.keys()]})
        const rules=array(response.variants)
        if(rules.length!==requested.size)throw new CommerceError("Incomplete variant quantity rules",502)
        for(const rule of rules){
          const variantId=text(rule.variant_id),multiple=Number(rule.quantity_multiple)
          if(!requested.has(variantId)||requested.get(variantId)!==rule.product_id||resolved.has(variantId)||!Number.isSafeInteger(multiple)||multiple<1)throw new CommerceError("Invalid variant quantity rules",502)
          resolved.set(variantId,multiple)
        }
      }
      for(const {variant} of variants)variant.quantityMultiple=resolved.get(variant.id)!
    } catch(error){
      extensions.productRuleError=error instanceof Error?error.message:"Variant lots are unavailable"
      if(["add","updateQuantity","checkout","requestQuote"].includes(action))throw new CommerceError(extensions.productRuleError,502)
    }
  }
  const getCart=async()=> {const id=session.carts[scope]; if(!id)return null; try { const response=business?await companyApi(scope,"cart",{cartId:id}):await fetchMedusa(`/store/carts/${identifier(id)}`,"GET",undefined,{fields:cartFields}); const cart=object(response.cart); if(cart.completed_at) {if(!business&&!customer)session.pendingGuestOrderCart=identifier(cart.id);delete session.carts[scope];save();return null} return cart } catch(error) {if(error instanceof CommerceError && error.status===404){delete session.carts[scope];save();return null}throw error} }
  const makeCart=async(persist=true)=> {const response=business?await companyApi(scope,"createCart",{region_id:config.region,sales_channel_id:config.channel,email:customer?.email}):await fetchMedusa("/store/carts","POST",{region_id:config.region,sales_channel_id:config.channel,...(customer?{email:customer.email}:{})}); const cart=object(response.cart);identifier(cart.id);if(persist){session.carts[scope]=text(cart.id);save()}return cart}
  const addLines=async(cart:Entity,lines:unknown,intentId?:string)=> {
    if(!Array.isArray(lines)||!lines.length||lines.length>100)throw new CommerceError("Choose between 1 and 100 lines")
    const additions=lines.map(entry=>{const line=object(entry),product=products.find(p=>p.id===line.productId),variant=selectedProductVariant(product,line);if(!variant)throw new CommerceError("This product variant is unavailable");return {variant_id:variant.id,quantity:quantity(line.quantity)}})
    if(intentId){
      const request=cartLineIntentRequest(identifier(cart.id),additions,intentId,business?scope:undefined)
      const response=await fetchMedusa(request.path,request.method,request.body)
      let status:"pending"|"completed"
      try{status=cartLineIntentStatus(response,intentId,identifier(cart.id))}
      catch{throw new CommerceError("Medusa returned an invalid cart update confirmation. Refresh before trying again.",502)}
      if(status==="pending")throw new CommerceError("Your cart update could not be confirmed. Refresh the cart before trying again.",409)
      return
    }
    if(business){if(additions.length===1)await companyApi(scope,"addLine",{cartId:cart.id,...additions[0]});else await companyApi(scope,"addLines",{cartId:cart.id,items:additions})}
    else for(const line of additions)await fetchMedusa(`/store/carts/${identifier(cart.id)}/line-items`,"POST",line)
  }
  if(action==="requestApproval") {
    if(!business||!customer||!capabilities?.approvals?.canInitiate)throw new CommerceError("New approval requests are unavailable",403)
    const cart=await getCart(),review=session.reviews?.[scope]
    if(!cart||!review?.deliveryFingerprint||review.fingerprint!==checkoutFingerprint(cart))throw new CommerceError("Review the current delivery and totals before requesting approval",409)
    const response=await approvalApi("request",{cartId:cart.id}),approval=object(response.approval)
    if(approval.status!=="pending")throw new CommerceError("This candidate already has a decision. Refresh its approval before trying again.",409)
    result={approval}
  }
  if(action==="listCart") {
    if(!customer||!capabilities?.lists?.read)throw new CommerceError("Saved lists are unavailable",customer?403:401)
    if(extensions.productRuleError)throw new CommerceError(extensions.productRuleError,502)
    let intentId:string
    try{intentId=cartLineIntentId(input.intentId)}catch{throw new CommerceError("Invalid list transfer intent",400)}
    const cart=await getCart()||await makeCart()
    const confirmation=await listsApi("cart",{listId:input.listId,itemIds:input.itemIds,cartId:cart.id,intentId})
    let status:"pending"|"completed"
    try{status=cartLineIntentStatus(confirmation,intentId,identifier(cart.id))}
    catch{throw new CommerceError("Medusa returned an invalid list transfer confirmation. Refresh before trying again.",502)}
    if(status==="pending")throw new CommerceError("Your list transfer could not be confirmed. Refresh the cart before trying again.",409)
    if(session.reviews)delete session.reviews[scope];save()
    result={listTransferred:true}
  }
  if(action==="ensureCart"&&!await getCart())await makeCart()
  if(action==="add") {
    let intentId:string
    try{intentId=cartLineIntentId(input.intentId)}catch{throw new CommerceError("Invalid cart update intent",400)}
    const cart=await getCart()||await makeCart();await addLines(cart,input.lines,intentId)
  }
  if(action==="updateQuantity") {
    const cart=await getCart();if(!cart)throw new CommerceError("Cart is unavailable",404)
    const items=array(cart.items), index=Number(input.index), line=input.lineId?items.find(i=>i.id===input.lineId):items[index];if(!line)throw new CommerceError("Cart line is unavailable",404)
    const remove=input.quantity===0;if(!remove)quantity(input.quantity)
    if(business)await companyApi(scope,remove?"removeLine":"updateLine",{cartId:cart.id,lineId:line.id,quantity:input.quantity});else await fetchMedusa(`/store/carts/${identifier(cart.id)}/line-items/${identifier(line.id)}`,remove?"DELETE":"POST",remove?undefined:{quantity:input.quantity})
  }
  if(["applyCredit","removeCredit"].includes(action)){
    if(!business||!capabilities?.companyCredit?.read)throw new CommerceError("Company credit is unavailable",403)
    if(action==="applyCredit"&&!capabilities.companyCredit.canInitiate)throw new CommerceError("New Company credit selection is disabled",403)
    const cart=await getCart();if(!cart)throw new CommerceError("Cart is unavailable",404)
    if(input.amount!==undefined&&(!Number.isFinite(Number(input.amount))||Number(input.amount)<=0))throw new CommerceError("Check credit amount")
    await extensionApi(action,{cartId:cart.id,...(input.amount===undefined?{}:{amount:Number(input.amount)})})
    if(session.reviews)delete session.reviews[scope];save()
  }
  if(["uploadBankProof","bankOrder","downloadBankProof"].includes(action)){
    if(!customer||!bankFeature?.read)throw new CommerceError("Authenticated Bank history is unavailable",403)
    const orderId=input.orderId===undefined?undefined:identifier(input.orderId)
    if(orderId){
      // Bind the generic Bank API to the UI workspace too. A Buyer may belong
      // to several Companies, but an action in A must not target an Order in B.
      const scoped=business?await companyApi(scope,"order",{orderId}):await fetchMedusa(`/store/orders/${orderId}`,"GET",undefined,{fields:"id"})
      if(object(scoped.order).id!==orderId)throw new CommerceError("This order is not part of the current workspace",403)
    }
    const cart=orderId?null:await getCart();if(!orderId&&!cart)throw new CommerceError("Cart is unavailable",404)
    if(action==="downloadBankProof"){
      const type=orderId?"orders":"carts",id=orderId??identifier(cart!.id),proofId=identifier(input.proofId)
      const response=await fetch(new URL(`/store/bank-transfers/${type}/${id}/proof/${proofId}/download`,config.backend),{headers:{"x-publishable-api-key":config.key,authorization:`Bearer ${token}`},cache:"no-store",signal:AbortSignal.timeout(30000)})
      if(!response.ok)throw new CommerceError("Proof download was refused",response.status)
      const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>5*1024*1024)throw new CommerceError("Proof download exceeds the allowed size",502)
      result={download:{content_base64:bytes.toString("base64"),mime_type:response.headers.get("content-type")||"application/octet-stream",filename:field(input.filename,"filename",180)}}
    }else if(action==="bankOrder")result={bank:await extensionApi("bankOrder",{orderId})}
    else{await extensionApi("uploadBankProof",{...input,orderId,cartId:cart?.id});result={proofSubmitted:true}}
  }
  if(action==="creditHistory"){
    if(!business||!capabilities?.companyCredit?.read)throw new CommerceError("Company credit history is unavailable",403)
    const accounts=await extensionApi("creditAccounts")
    if(accounts.history_available!==true)throw new CommerceError("Company credit movement history is not available on this backend yet",503)
    const history=await extensionApi("creditHistory",{accountId:identifier(input.accountId),offset:input.offset})
    if(!Array.isArray(history.company_credit_transactions))throw new CommerceError("Invalid Company credit history response",502)
    result={creditHistory:history}
  }
  const shippingAddress=(values:Entity)=> {const name=field(values.name,"full name").split(/\s+/);return {first_name:name.shift(),last_name:name.join(" ") || "",address_1:field(values.address||values.street,"street address"),postal_code:field(values.postal,"postal code",32),city:field(values.city,"city"),country_code:["fr","france"].includes(text(values.country).toLowerCase())?"fr":field(values.country,"country",2).toLowerCase(),...(values.phone?{phone:field(values.phone,"phone",50)}:{})} }
  const prepareCart=async(cart:Entity,values:Entity)=> {
    const email=field(values.email||customer?.email,"email",254),address=shippingAddress(values)
    if(business)await companyApi(scope,"updateCart",{cartId:cart.id,email,shipping_address:address});else await fetchMedusa(`/store/carts/${identifier(cart.id)}`,"POST",{email,shipping_address:address,billing_address:address})
    if(business)await companyApi(scope,"taxes",{cartId:cart.id})
    const delivery=business?await companyApi(scope,"shipping",{cartId:cart.id}):await fetchMedusa("/store/shipping-options","GET",undefined,{cart_id:text(cart.id)})
    const options=array(delivery.shipping_options),option=values.shippingOptionId?options.find(o=>o.id===values.shippingOptionId):options[0];if(!option)throw new CommerceError("No shipping method is available for this address")
    if(business)await companyApi(scope,"setShipping",{cartId:cart.id,option_id:option.id});else {
      if(option.price_type==="calculated")await fetchMedusa(`/store/shipping-options/${identifier(option.id)}/calculate`,"POST",{cart_id:cart.id,data:{}})
      await fetchMedusa(`/store/carts/${identifier(cart.id)}/shipping-methods`,"POST",{option_id:option.id})
    }
    if(business)await companyApi(scope,"taxes",{cartId:cart.id})
    return {options:options.map(o=>({id:text(o.id),name:text(o.name),...(typeof o.amount==="number"?{amount:o.amount}:{})})),selected:text(option.id)}
  }
  if(action==="prepareCheckout") {
    const cart=await getCart();if(!cart||!array(cart.items).length)throw new CommerceError("Your cart is empty")
    const prior=session.reviews?.[scope],reuse=canReuseCheckoutReview(prior,cart,input)
    // Approval locks the reviewed Cart. A matching signed review resumes without
    // rewriting delivery or taxes; any changed input requires a new native review.
    const approval=business&&capabilities?.approvals?.read?readCartApproval(await approvalApi("cart",{cartId:cart.id})):undefined
    const paymentPrepared=array(object(cart.payment_collection).payment_sessions).some(session=>["pending","requires_more","authorized","captured","pending_authorization"].includes(text(session.status)))
    const restored=restoreFrozenCheckoutReview(cart,input,purchaseIsLocked({paymentPrepared,request:approval?.request}))
    const shipping=reuse&&prior?{options:prior.shippingOptions,selected:prior.selectedShippingOptionId}:restored??await prepareCart(cart,input)
    const reviewed=await getCart();if(!reviewed)throw new CommerceError("Cart is unavailable",409)
    const providerId=input.providerId?identifier(input.providerId):undefined
    if(providerId){const available=paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer);if(!available.some(method=>method.id===providerId))throw new CommerceError("Choose an available payment method",409)}
    // Review has no external payment effect. Payment preparation starts only
    // when the buyer confirms this exact, server-signed purchase.
    session.reviews??={};session.reviews[scope]={token:randomUUID(),fingerprint:checkoutFingerprint(reviewed),commercialFingerprint:checkoutCommercialFingerprint(reviewed),deliveryFingerprint:checkoutDeliveryFingerprint(input,shipping.selected),shippingOptions:shipping.options,selectedShippingOptionId:shipping.selected,providerId};save()
  }
  if(action==="checkout") {
    const cart=await getCart();if(!cart||!array(cart.items).length)throw new CommerceError("Your cart is empty or already completed. Refresh your orders before trying again.",409)
    const review=session.reviews?.[scope]
    if(!review||input.reviewToken!==review.token||checkoutFingerprint(cart)!==review.fingerprint)throw new CommerceError("Your cart has changed. Review delivery and totals before placing your order.",409)
    if((review.providerId??"")!==(input.providerId??""))throw new CommerceError("Payment method changed. Review your order again.",409)
    if(review.providerId&&!paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer).some(p=>p.id===review.providerId))throw new CommerceError("The selected payment method is no longer available",409)
    const payable=await getCart();if(!payable||checkoutFingerprint(payable)!==review.fingerprint)throw new CommerceError("Your cart changed while preparing payment. Review totals again.",409)
    if(business&&companies.find(company=>company.id===scope)?.role==="employee"&&!capabilities?.approvals?.read)throw new CommerceError("A Company Admin must place this order",403)
    if(business&&capabilities?.approvals?.read&&!readCartApproval(await approvalApi("cart",{cartId:payable.id})).can_place)throw new CommerceError("This Company purchase requires approval before payment",403)
    if(Number(payable.total)>0){
      const available=paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer)
      let method;try{method=paymentChoice(review.providerId,payable.total,available)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Choose payment",409)}
      if(!method)throw new CommerceError("Review the current payment amount",409)
      const existingSession=array(object(payable.payment_collection).payment_sessions).some(session=>session.provider_id===method.id&&["pending","requires_more","authorized","captured","pending_authorization"].includes(text(session.status)))
      if(!existingSession){
        if(business){if(typeof payable.updated_at!=="string")throw new CommerceError("Cart revision is unavailable. Refresh before placing the order.",409);await companyApi(scope,"payment",{cartId:payable.id,provider_id:method.id,expectedCartUpdatedAt:payable.updated_at})}
        else if(method.kind==="bank")await extensionApi("bankSession",{cartId:payable.id,providerId:method.id})
        else{const current=object(payable.payment_collection);const collection=current.id?current:object((await fetchMedusa("/store/payment-collections","POST",{cart_id:payable.id})).payment_collection);await fetchMedusa(`/store/payment-collections/${identifier(collection.id)}/payment-sessions`,"POST",{provider_id:method.id})}
      }
      const prepared=await getCart()
      if(!prepared||checkoutCommercialFingerprint(prepared)!==checkoutCommercialFingerprint(payable))throw new CommerceError("The purchase changed during payment preparation. Refresh and review it again.",409)
      review.fingerprint=checkoutFingerprint(prepared);review.commercialFingerprint=checkoutCommercialFingerprint(prepared);save()
    }
    let completed:Entity
    try {completed=business?await companyApi(scope,"complete",{cartId:cart.id}):await fetchMedusa(`/store/carts/${identifier(cart.id)}/complete`,"POST",{})}
    catch(error) {
      if(error instanceof CommerceError&&error.status===400) {
        let native:Entity={}
        try {native=object((business?await companyApi(scope,"cart",{cartId:cart.id}):await fetchMedusa(`/store/carts/${identifier(cart.id)}`,"GET",undefined,{fields:"id,completed_at"})).cart)} catch { /* An unavailable read cannot establish a completion conflict. */ }
        if(completedGuestCartId(cart.id,native)) {
          if(!business&&!customer)session.pendingGuestOrderCart=identifier(cart.id)
          delete session.carts[scope];save()
          throw new CommerceError("This cart is already completed. Review your recent orders or recover the guest confirmation.",409)
        }
      }
      throw error
    }
    const order=object(completed.order);if(!order.id)throw new CommerceError(text(object(completed.error).message)||"Order confirmation is pending. Refresh your orders before trying again.",409)
    delete session.carts[scope];if(session.reviews)delete session.reviews[scope];if(!customer)session.guestOrder=text(order.id);save();result={orderId:order.id}
  }
  if(action==="requestQuote") {
    if(!business||!quoteRequests)throw new CommerceError("Quote requests are unavailable",403)
    const cart=Array.isArray(input.lines)&&input.lines.length?await makeCart(false):await getCart();if(!cart)throw new CommerceError("Add products before requesting a quote")
    if(Array.isArray(input.lines)&&input.lines.length)await addLines(cart,input.lines)
    const addresses=array((await companyApi(scope,"addresses",{limit:100})).addresses),address=addresses.find(a=>a.kind==="shipping")||addresses[0]
    if(!address)throw new CommerceError("Save a company delivery address before requesting a quote")
    const values={...mapAddress(address),address:address.address_1,email:customer?.email,name:[text(address.first_name),text(address.last_name)].join(" ").trim()||`${customer?.firstName} ${customer?.lastName}`,phone:text(address.phone)||customer?.phone}
    await prepareCart(cart,values)
    const quote=await companyApi(scope,"requestQuote",{cartId:cart.id,message:[text(input.title),text(input.message)].filter(Boolean).join("\n")});result={recordId:object(quote.proposition).id}
  }
  if (["documents", "document", "generateLineSheet"].includes(action)) {
    const feature = capabilities?.documents
    if (!business || !customer || !feature?.installed || !feature.read) throw new CommerceError("Company documents are unavailable",403)
    if (action === "generateLineSheet" && !feature.canInitiate) throw new CommerceError("New catalogue exports are disabled",403)
    let request
    try { request = documentRequest(scope,action,config,input) }
    catch (failure) { throw new CommerceError(failure instanceof Error ? failure.message : "Invalid document request",400) }
    const response = await fetchMedusa(request.path,request.method,request.body,request.query)
    if (action === "documents") result = {documentPage:publicDocumentPage(response)}
    else result = {document:publicDocument(response.document)}
  }
  if (action === "negotiationMessages") {
    if (!business) throw new CommerceError("Select a company workspace",403)
    const page = await companyApi(scope,"negotiationMessages",{negotiationId:identifier(input.id),offset:input.offset,limit:10})
    if (!Array.isArray(page.messages) || !Number.isSafeInteger(page.count) || !Number.isSafeInteger(page.offset) || !Number.isSafeInteger(page.limit)) throw new CommerceError("Message history is unavailable",502)
    result = {messages:page.messages,count:page.count,offset:page.offset,limit:page.limit}
  }
  if (["reviseNegotiation", "sendNegotiationMessage", "cancelNegotiation"].includes(action)) {
    if (!business) throw new CommerceError("Select a company workspace",403)
    const record = object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition)
    if (!Number.isSafeInteger(input.revision) || input.revision !== record.revision) throw new CommerceError("This offer has changed. Refresh and review the current revision before sending again.",409)
    await companyApi(scope,action,{negotiationId:record.id,revision:input.revision,message:input.message})
    result = {recordId:record.id}
  }
  if(action==="placeOffer") {
    if(!business)throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition)
    if(!Number.isSafeInteger(input.revision)||input.revision!==record.revision)throw new CommerceError("This offer has changed. Refresh and review it before placing an order.",409)
    // Legacy Company Payment Options has a separate provider UI contract. This
    // starter never guesses a payment choice or submits provider data for it.
    const draftId=identifier(record.draft_order_id||object(record.draft_order).id),nativePlacement=object(record.placement),finalizing=nativePlacement.finalization_available===true&&nativePlacement.resume_available===true&&nativePlacement.order_id===draftId&&["converted","committed"].includes(text(nativePlacement.state))
    if(!finalizing&&Array.isArray(record.payment_options)&&record.payment_options.length)throw new CommerceError("Open this offer in your configured Company payment flow to place it.",409)
    const response=await companyApi(scope,"placeNegotiation",{negotiationId:record.id,revision:record.revision})
    const proposition=object(response.proposition),placed=object(response.order)
    if(proposition.id!==record.id||proposition.draft_order_id!==draftId)throw new CommerceError("The purchase response does not match this offer. Refresh before trying again.",502)
    if(placed.id){
      if(placed.id!==draftId||proposition.id!==record.id||proposition.status!=="confirmed"||proposition.order_id!==placed.id)throw new CommerceError("Order placement could not be verified. Refresh before trying again.",502)
      result={orderId:placed.id}
    }else{
      const placement=object(response.placement)
      if(response.order!==null||!["requires_action","pending","reconciliation_required"].includes(text(placement.state))||typeof placement.resume_available!=="boolean"||typeof placement.requires_action!=="boolean")throw new CommerceError("Order placement could not be confirmed. Refresh before trying again.",502)
      result={pending:true,placement:{state:placement.state,resumeAvailable:placement.resume_available,requiresAction:placement.requires_action}}
    }
  }
  if(action==="updateRecord") {
    if(!business)throw new CommerceError("Select a company workspace",403)
    const record=object((await companyApi(scope,"negotiation",{negotiationId:identifier(input.id)})).proposition)
    if(record.status!=="published" || record.expired || record.order_id)throw new CommerceError("This offer is no longer available for acceptance",409)
    if(!Number.isSafeInteger(input.revision) || input.revision!==record.revision)throw new CommerceError("This offer has changed. Refresh and review it before deciding.",409)
    const accept=["accepted","Accepted"].includes(text(input.status))
    if(!accept&&!["declined","Declined"].includes(text(input.status)))throw new CommerceError("Unsupported commercial action")
    const response=await companyApi(scope,accept?"acceptNegotiation":"rejectNegotiation",{negotiationId:record.id,revision:record.revision,message:input.message});const proposition=object(response.proposition);result={recordId:record.id,orderId:proposition.order_id||object(response.order).id}
  }
  if(action==="updateAddress") {
    if(!shopping)throw new CommerceError("Manage delivery addresses from a company workspace",403)
    if(!customer)throw new CommerceError("Sign in to save an address",401)
    const address=object(input.address),native=shippingAddress({...address,address:address.street})
    if(business) {const entries=array((await companyApi(scope,"addresses",{limit:100})).addresses),existing=shippingAddressTarget(entries,address.id);if(address.id&&!existing)throw new CommerceError("Choose an authorised shipping address",403);await companyApi(scope,existing?"updateAddress":"createAddress",{addressId:existing?.id,address:{...native,label:address.name,kind:"shipping"}})}
    else {const entries=array((await fetchMedusa("/store/customers/me/addresses")).addresses),existing=address.id?entries.find(a=>a.id===address.id):undefined;if(address.id&&!existing)throw new CommerceError("Address is unavailable",403);await fetchMedusa(`/store/customers/me/addresses${existing?`/${identifier(existing.id)}`:""}`,"POST",native)}
  }
  if(action==="recoverGuestOrder") {
    if(customer||business||mode==="b2b")throw new CommerceError("Guest order recovery is unavailable in this workspace",403)
    if(!session.pendingGuestOrderCart)throw new CommerceError("No guest order is awaiting recovery. Review your recent orders.",409)
    const pending=identifier(session.pendingGuestOrderCart)
    const native=object((await fetchMedusa(`/store/carts/${pending}`,"GET",undefined,{fields:"id,completed_at"})).cart)
    if(!completedGuestCartId(pending,native))throw new CommerceError("Order completion is not confirmed. Refresh before trying again.",409)
    // Explicit recovery only: native complete returns the existing linked Order for
    // this already completed cart. Never prepare or repeat a payment here.
    const recovered=await fetchMedusa(`/store/carts/${pending}/complete`,"POST",{})
    const orderId=identifier(object(recovered.order).id)
    session.guestOrder=orderId;delete session.pendingGuestOrderCart;save();result={orderId}
  }
  let recovery:Snapshot["recovery"]={pending:false,carts:[],loading:false}
  if(["loadRecoveryCarts","selectRecoveryCart","discardRecovery"].includes(action)) {
    if(!business)throw new CommerceError("Select a company workspace",403)
    if(action==="selectRecoveryCart") {const selected=object((await companyApi(scope,"cart",{cartId:identifier(input.id)})).cart);if(selected.completed_at)throw new CommerceError("This cart is completed",409);session.carts[scope]=identifier(selected.id);if(session.reviews)delete session.reviews[scope];save()}
    if(action==="discardRecovery") {delete session.carts[scope];if(session.reviews)delete session.reviews[scope];save()}
    if(action==="loadRecoveryCarts") {
      const carts:Snapshot["recovery"]["carts"]=[]
      for(let offset=0;;offset+=100){const response=await companyApi(scope,"carts",{offset,limit:100}),page=array(response.carts);for(const candidate of page){const native=object((await companyApi(scope,"cart",{cartId:candidate.id})).cart);if(!native.completed_at)carts.push({id:text(native.id),date:text(native.created_at),itemCount:array(native.items).reduce((sum,i)=>sum+Number(i.quantity),0),total:mapCart(native).total})}if(offset+page.length>=Number(response.count??page.length))break;if(!page.length)throw new CommerceError("Incomplete carts",502)}
      recovery={pending:true,carts,loading:false}
    }
  }
  const cart=shopping?await getCart():null
  const orders:Snapshot["orders"]=[],commercialRecords:Snapshot["commercial"]=[],addresses:Snapshot["addresses"]={}
  if(customer && shopping) {
    for(let offset=0;;offset+=100) {const response=business?await companyApi(scope,"orders",{offset,limit:100}):await fetchMedusa("/store/orders","GET",undefined,{offset,limit:100,fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"});const page=array(response.orders);for(const order of page){let full=order;if(!Array.isArray(order.items)||typeof order.total!=="number")full=object((business?await companyApi(scope,"order",{orderId:order.id}):await fetchMedusa(`/store/orders/${identifier(order.id)}`,"GET",undefined,{fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"})).order);orders.push(mapOrder(full,scope,products))}if(offset+page.length>=Number(response.count??page.length))break;if(!page.length)throw new CommerceError("Incomplete orders",502)}
  }
  if(!customer&&session.guestOrder&&scope==="personal"&&shopping){const order=object((await fetchMedusa(`/store/orders/${identifier(session.guestOrder)}`,"GET",undefined,{fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"})).order);orders.push(mapOrder(order,scope,products))}
  if(customer && shopping) {
    const response=business?await companyApi(scope,"addresses",{limit:100}):await fetchMedusa("/store/customers/me/addresses")
    const entries=array(response.addresses),address=business?entries.find(a=>a.kind==="shipping"):entries[0];if(address)addresses[scope]=mapAddress(address)
    if(business&&(quotation||salesProposals)) {const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"negotiations",{offset,limit});return {rows:array(response.propositions),count:Number(response.count)}});commercialRecords.push(...records.map(r=>mapNegotiation(r,scope,products)))}
  }
  if(business&&capabilities?.companyCredit?.read){const accounts=await extensionApi("creditAccounts");if(!Array.isArray(accounts.company_credit_accounts))throw new CommerceError("Company credit accounts are unavailable",502);extensions.credit={historyAvailable:accounts.history_available===true,enabled:accounts.enabled===undefined?capabilities.companyCredit.canInitiate:accounts.enabled===true,accounts:array(accounts.company_credit_accounts) as CreditView["accounts"],...(cart?{cart:object(await extensionApi("creditCart",{cartId:cart.id})).company_credit as CreditView["cart"]}:{})}}
  if(cart&&business&&capabilities?.approvals?.read){
    try{extensions.approvalCart=readCartApproval(await approvalApi("cart",{cartId:cart.id}))}
    catch(error){extensions.approvalError=error instanceof Error?error.message:"Approval status is unavailable"}
  }
  if(cart&&business&&capabilities?.purchaseRules?.read)extensions.purchase=await extensionApi("cartRules",{cartId:cart.id}) as PurchaseView
  if(cart&&customer&&bankFeature?.read&&array(object(cart.payment_collection).payment_sessions).some(s=>text(s.provider_id).startsWith("pp_bank-transfer_")&&!["canceled","error"].includes(text(s.status))))extensions.bank=await extensionApi("bankCart",{cartId:cart.id}) as BankView
  extensions.paymentPrepared=!!(cart&&array(object(cart.payment_collection).payment_sessions).some(session=>["pending","requires_more","authorized","captured","pending_authorization"].includes(text(session.status))))
  extensions.selectedProviderId=session.reviews?.[scope]?.providerId
  const review=session.reviews?.[scope],reviewed=!!(cart&&review&&review.fingerprint===checkoutFingerprint(cart))
  const deliveryAddress=object(cart?.shipping_address)
  const delivery=deliveryAddress.address_1?{email:text(cart?.email),name:[text(deliveryAddress.first_name),text(deliveryAddress.last_name)].filter(Boolean).join(" "),address:text(deliveryAddress.address_1),postal:text(deliveryAddress.postal_code),city:text(deliveryAddress.city),country:text(deliveryAddress.country_code),phone:text(deliveryAddress.phone)}:undefined
  const checkout:Snapshot["checkout"]={reviewed,...(delivery?{delivery}:{}),...(reviewed?{reviewToken:review!.token}:{}),shippingOptions:review?.shippingOptions??[],selectedShippingOptionId:review?.selectedShippingOptionId}
  let team:Snapshot["team"]=[],invitations:Snapshot["invitations"]=[],admissions:Snapshot["admissions"]=[]
  if(business) {
    const members=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"members",{offset,limit});return {rows:array(response.members),count:Number(response.count)}})
    team=members.filter(member=>member.active===true&&!!object(member.customer).id).map(member=>{const actor=object(member.customer);return {id:text(member.id),customerId:text(member.customer_id),role:workspaceRole(member.role),name:[text(actor.first_name),text(actor.last_name)].filter(Boolean).join(" "),email:text(actor.email),active:member.active===true}})
    const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"invitations",{offset,limit});return {rows:array(response.invitations),count:Number(response.count)}})
    invitations=records.map(record=>({id:text(record.id),email:text(record.email),role:workspaceRole(record.role),status:text(record.status),expiresAt:text(record.expires_at),deliveryStatus:text(record.delivery_status)||"not_sent"}))
  }
  if(customer&&mode!=="b2c"&&scope==="personal") {
    const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await fetchMedusa("/store/b2b/admission-requests","GET",undefined,{offset,limit});return {rows:array(response.admission_requests),count:Number(response.count)}})
    admissions=records.map(record=>({id:text(record.id),name:text(object(record.payload).legal_name)||text(record.legal_name)||"Company access request",status:text(record.status),reason:text(record.rejection_reason)||text(record.reason)}))
  }
  if(session.mode!==mode){session.mode=mode;save()}
  const snapshot:Snapshot={...defaults,extensions,checkout,recovery,guestOrderRecovery:!customer&&!business&&!!session.pendingGuestOrderCart,mode:mode,scope,customer,companies,products,orders,commercial:commercialRecords,addresses,team,invitations,admissions,cart:cart?mapCart(cart,products):emptyCart(),quotation,quoteRequests,salesProposals}
  return {snapshot,...(result?{result}:{})}
}
