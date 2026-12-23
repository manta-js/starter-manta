import {CommerceError, identifier, field, quantity} from "./commerce-guards"
export {CommerceError} from "./commerce-guards"
import {featurePreflight, featureEarlyAction, featureReadAction, featureActions, featureProducts, featureSnapshot, featureCartLocked, featureCheckout, featureResource, paymentMethods, featurePayment, coreCommerce} from "@manta/features.server"
import type {FeatureContext} from "@/features/server-context"
import {cartLineIntentId, cartLineIntentRequest, cartLineIntentStatus} from "./cart-intent-native"
import type {ExtensionState} from "../extensions"
import {cartStripeSecret, recoverStripeCheckout} from "./stripe-session"
import {paymentChoice} from "./native-payment"
import {selectedProductVariant} from "../product"
import {createHmac, timingSafeEqual, randomUUID} from "node:crypto"
import {cookies} from "next/headers"
import type {Snapshot} from "../connected-contract"
import {completedGuestCartId} from "./guest-order-recovery"
import {stripeFingerprint, checkoutFingerprint, checkoutCommercialFingerprint, checkoutDeliveryFingerprint, canReuseCheckoutReview, restoreFrozenCheckoutReview} from "./checkout-review"
import {getConfig} from "./config"
import {companyIndexResult, indexResult, rankedProducts, nextSearchOffset, searchInput, searchProductFields} from "./product-search"
import {readCapabilities} from "./commercial"
import {staticCapabilities, assertStaticAction} from "./static-composition"
import {composition} from "@manta/manifest"
import {object, array, text, mapProduct, mapCart, emptyCart, mapOrder, mapAddress, shippingAddressTarget, type Entity} from "./mapping"
const cartFields = "id,completed_at,updated_at,*items,*items.variant,*items.product,*shipping_address,*billing_address,*shipping_methods,*payment_collection.payment_sessions,*credit_lines,*region,+total,+subtotal,+item_subtotal,+shipping_subtotal,+shipping_total,+tax_total"
export type Session = { mode?:Snapshot["mode"]; owner:string|null; carts:Record<string,string>; guestOrder?:string; pendingGuestOrderCart?:string; reviews?:Record<string,{compositionHash?:string;token:string; stripeFingerprint?:string; stripeCartId?:string; fingerprint:string; shippingOptions:Snapshot["checkout"]["shippingOptions"]; selectedShippingOptionId:string;providerId?:string;deliveryFingerprint?:string;commercialFingerprint?:string}> }
export async function commerce(action:string, requestedScope:string, input:Entity) {
  if(!["readOfferDelivery","setOfferDelivery","placeOffer","approval","requestApproval","lists","listCart","applyCredit","removeCredit","uploadBankProof","bankOrder","creditHistory","downloadBankProof","snapshot","search","ensureCart","login","register","logout","add","updateQuantity","checkout","prepareCheckout","acceptInvitation","loadRecoveryCarts","selectRecoveryCart","discardRecovery","recoverGuestOrder","requestQuote","updateRecord","updateAddress","updateProfile","inviteMember","updateCompany","setMemberRole","retryInvitation","revokeInvitation","orderDocuments","orderDocument","documents","document","generateLineSheet","negotiationMessages","reviseNegotiation","cancelNegotiation"].includes(action))throw new CommerceError("Unsupported commerce action")
  assertStaticAction(action)
  const purchase=input.purchase===undefined?undefined:identifier(input.purchase)
  if(purchase){
    assertStaticAction("approval")
    if(!["snapshot","add","updateQuantity","prepareCheckout","requestApproval","checkout"].includes(action))throw new CommerceError("Invalid purchase action",400)
  }
  featurePreflight(action,requestedScope||"personal",input)
  const config=getConfig(), jar=await cookies(), prefix=`manta_${config.mode}_`
  const options={httpOnly:true,secure:config.secure,sameSite:"lax" as const,path:"/",maxAge:60*60*24*7}
  let token=jar.get(`${prefix}auth`)?.value || ""
  // Keep the catalogue pointer intact even when checkout and shopping overlap.
  const slot=prefix+(purchase?"purchase":"commerce")
  const sign=(payload:string)=>createHmac("sha256",config.secret).update(purchase?JSON.stringify([requestedScope,purchase,payload]):payload).digest("base64url")
  let session:Session={owner:null,carts:{}}
  const encoded=jar.get(slot)?.value
  if(encoded) { const [payload,mac]=encoded.split("."); const expected=sign(payload || ""); if(mac && mac.length===expected.length && timingSafeEqual(Buffer.from(mac),Buffer.from(expected))) { try { const parsed=JSON.parse(Buffer.from(payload,"base64url").toString()); if(parsed && typeof parsed.carts==="object" && !Array.isArray(parsed.carts)) session=parsed } catch {} } }
  if(session.reviews)for(const key of Object.keys(session.reviews))if(session.reviews[key].compositionHash!==composition.compositionHash)delete session.reviews[key]
  const save=()=> { const payload=Buffer.from(JSON.stringify(session)).toString("base64url"); jar.set(slot,`${payload}.${sign(payload)}`,options) }
  const fetchMedusa=async(path:string, method="GET", body?:Entity, query?:Record<string,string|number|string[]>, {scope:workspace,idempotencyKey}:{scope?:string;idempotencyKey?:string}={}):Promise<Entity>=> {
    const company = workspace !== undefined && workspace !== "personal" && path.startsWith("/store/b2b/") ? identifier(workspace) : undefined
    const url=new URL(path,config.backend)
    if(query) for(const [key,value] of Object.entries(query)) {
      if(Array.isArray(value))for(const item of value)url.searchParams.append(`${key}[]`,item)
      else url.searchParams.set(key,String(value))
    }
    let response:Response
    try { response=await fetch(url,{method,headers:{...(company?{"X-Manta-Company-Id":company}:{}),...(idempotencyKey?{"Idempotency-Key":idempotencyKey}:{}),"x-publishable-api-key":config.key,...(token?{authorization:`Bearer ${token}`} : {}),...(body?{"content-type":"application/json"}: {})},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(30000)}) } catch { throw new CommerceError(method==="GET" ? "Medusa is unavailable. Try refreshing." : "The action could not be confirmed. Refresh your records before trying again.",502) }
    let value:Entity={}
    try { value=object(await response.json()) } catch { if(response.ok) throw new CommerceError("Invalid Medusa response",502) }
    if(!response.ok) throw new CommerceError(text(value.message)||"Medusa refused this operation",response.status)
    return value
  }
  const registrationRequest=(invitationToken:unknown,profile:Entity)=> {
    try{return coreCommerce.registrationRequest(invitationToken,profile)}
    catch(error){throw new CommerceError(error instanceof Error?error.message:"Check your invitation link",400)}
  }
  const companyApi=async(scope:string, operation:string, values:Entity={})=> { const request=featureResource(scope,operation,values)??coreCommerce.request(scope,operation,values); if(!request)throw new CommerceError("This route is absent from the storefront composition",404);return fetchMedusa(request.path,request.method,request.body,request.query,{scope,idempotencyKey:"idempotencyKey" in request?String(request.idempotencyKey):undefined}) }
  const mode=config.mode
  let scope=requestedScope || "personal"
  if(scope!=="personal") identifier(scope)
  if(action==="logout") {
    jar.delete(`${prefix}auth`)
    session={owner:null,carts:{},mode}
    save()
    const snapshot:Snapshot={guestOrderRecovery:false,admissionSettings:{registrationMode:"review",invitationsEnabled:false},countries:[],checkout:{reviewed:false,shippingOptions:[]},recovery:{pending:false,carts:[],loading:false},mode:mode,scope:"personal",customer:null,companies:[],products:[],orders:[],commercial:[],addresses:{},team:[],invitations:[],admissions:[],cart:emptyCart(),assistance:false,quoteRequests:false,salesProposals:false}
    return {snapshot}
  }
  const capabilities=staticCapabilities()
  const earlyResponse=await featureEarlyAction({action,input,scope,token,config,capabilities,fetchMedusa,companyApi})
  if(earlyResponse)return earlyResponse
  let admissionSettings:Snapshot["admissionSettings"]={registrationMode:"review",invitationsEnabled:false}
  admissionSettings=await coreCommerce.admissionSettings(fetchMedusa)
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
    if(input.business) {const prepared=await coreCommerce.prepareRegistration({input,region,admissionSettings,fetchMedusa,token});admissionPayload=prepared.payload;reuseCustomer=prepared.reuseCustomer}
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
  let companies:Snapshot["companies"]=[], assistance=false,quoteRequests=false,salesProposals=false
  if(mode!=="b2c") {
    if(capabilities && composition.plugins.includes("sales-proposals" as never) && customer){
      const live=readCapabilities(await fetchMedusa("/store/b2b/starter-capabilities"))
      capabilities.extensions=live.extensions
      const feature=live.extensions?.sales_proposals
      salesProposals=feature?.installed===true && feature.read
      quoteRequests=salesProposals && feature?.canInitiate===true
      assistance=salesProposals && feature?.assistance===true
    }
    if(customer)companies=await coreCommerce.listCompanies(fetchMedusa)
  }
  const actorResolution=await coreCommerce.resolveActor({action,input,customer,companies,admissionPayload,fetchMedusa})
  companies=actorResolution.companies;result=actorResolution.result??result
  const business=scope!=="personal"
  if(business && (!customer || !companies.some(c=>c.id===scope))) throw new CommerceError("You do not have access to this workspace",customer?403:401)
  const buyerCapabilities=companies.find(company=>company.id===scope)?.buyerCapabilities??[]
  result=await coreCommerce.actorAction({buyerCapabilities,action,input,business,scope,admissionSettings,companyApi})??result
  if(action==="updateCompany")companies=await coreCommerce.listCompanies(fetchMedusa)
  const availableMethods=paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer)
  const extensions:ExtensionState={documents:capabilities?.documents,lists:capabilities?.lists,approvals:capabilities?.approvals,purchaseRules:capabilities?.purchaseRules,companyCredit:capabilities?.companyCredit,bankTransfer:capabilities?.bankTransfer,paymentMethods:availableMethods}
  const shopping=business || mode!=="b2b"
  if(!shopping && !["snapshot","login","logout","register","acceptInvitation","updateAddress","updateProfile"].includes(action)) throw new CommerceError("Use an authorised company workspace to shop",403)
  if(purchase){
    if(!business||!customer||!capabilities?.approvals?.read)throw new CommerceError("Purchase unavailable",403)
    const detail=await featureReadAction({action:"approval",input:{operation:"detail",values:{approvalId:purchase}},scope,business,customer,capabilities,fetchMedusa})
    const request=object(object(object(object(detail).result).payload).approval)
    const requester=request.customer_id===customer.id
    const approved=request.status==="approved"&&(requester||companies.some(c=>c.id===scope&&c.role==="admin"))
    const editable=requester&&request.can_edit===true&&["rejected","invalidated"].includes(text(request.status))
    const resume=action==="checkout"&&input.stripeConfirmed===true&&session.reviews?.[scope]?.stripeCartId===request.cart_id
    if(request.id!==purchase||request.company_id!==scope||!request.cart_id||(!approved&&!editable&&!resume)||
       (request.consumed_order_id&&!resume)||(!editable&&["add","updateQuantity","requestApproval"].includes(action)))
      throw new CommerceError("This purchase is no longer available for this action. Reopen the request.",409)
    session.carts[scope]=identifier(request.cart_id)
  }
  const featureReadResponse=await featureReadAction({action,input,scope,business,customer,capabilities,fetchMedusa})
  if(featureReadResponse)return featureReadResponse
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
    await featureProducts(products,{business,scope,fetchMedusa,extensions,strict:true})
    return {result:{search:{products:rankedProducts(found.ids,products),count:found.count,nextOffset:nextSearchOffset(indexed,query.offset,query.limit,business),...query}}}
  }
  const products:Snapshot["products"]=[]
  if(shopping) {
    for(let offset=0;;offset+=100) {
      const result=business ? await companyApi(scope,"catalog",{region_id:config.region,sales_channel_id:config.channel,offset,limit:100}) : await fetchMedusa("/store/products","GET",undefined,{region_id:config.region,sales_channel_id:config.channel,offset,limit:100,fields:"id,title,description,handle,thumbnail,metadata,*variants,*variants.calculated_price,*variants.options,*options,*images,*collection,*type"})
      const page=array(result.products);products.push(...page.map(mapProduct)); if(offset+page.length>=Number(result.count??page.length)) break; if(!page.length) throw new CommerceError("Incomplete product catalogue",502)
    }
  }
  await featureProducts(products,{business,scope,fetchMedusa,extensions,strict:["add","updateQuantity","checkout","requestQuote"].includes(action)})
  const getCart=async()=> {const id=session.carts[scope]; if(!id)return null; try { const response=business?await companyApi(scope,"cart",{cartId:id}):await fetchMedusa(`/store/carts/${identifier(id)}`,"GET",undefined,{fields:cartFields}); const cart=object(response.cart); if(cart.completed_at) {if(!business&&!customer)session.pendingGuestOrderCart=identifier(cart.id);delete session.carts[scope];save();return null} return cart } catch(error) {if(error instanceof CommerceError && error.status===404){delete session.carts[scope];save();return null}throw error} }
  const makeCart=async(persist=true)=> {if(purchase)throw new CommerceError("Reopen the purchase request",409);const response=business?await companyApi(scope,"createCart",{region_id:config.region,sales_channel_id:config.channel,email:customer?.email}):await fetchMedusa("/store/carts","POST",{region_id:config.region,sales_channel_id:config.channel,...(customer?{email:customer.email}:{})}); const cart=object(response.cart);identifier(cart.id);if(persist){session.carts[scope]=text(cart.id);save()}return cart}
  const addLines=async(cart:Entity,lines:unknown,intentId?:string)=> {
    if(!Array.isArray(lines)||!lines.length||lines.length>100)throw new CommerceError("Choose between 1 and 100 lines")
    const additions=lines.map(entry=>{const line=object(entry),product=products.find(p=>p.id===line.productId),variant=selectedProductVariant(product,line);if(!variant)throw new CommerceError("This product variant is unavailable");return {variant_id:variant.id,quantity:quantity(line.quantity)}})
    if(intentId){
      const request=business?coreCommerce.request(scope,"cartLineIntent",{cartId:identifier(cart.id),items:additions,intentId}):cartLineIntentRequest(identifier(cart.id),additions,intentId)
      if(!request)throw new CommerceError("This route is absent from the storefront composition",404)
      const response=await fetchMedusa(request.path,request.method,request.body,undefined,{scope})
      let status:"pending"|"completed"
      try{status=cartLineIntentStatus(response,intentId,identifier(cart.id))}
      catch{throw new CommerceError("Medusa returned an invalid cart update confirmation. Refresh before trying again.",502)}
      if(status==="pending")throw new CommerceError("Your cart update could not be confirmed. Refresh the cart before trying again.",409)
      return
    }
    if(business){if(additions.length===1)await companyApi(scope,"addLine",{cartId:cart.id,...additions[0]});else await companyApi(scope,"addLines",{cartId:cart.id,items:additions})}
    else for(const line of additions)await fetchMedusa(`/store/carts/${identifier(cart.id)}/line-items`,"POST",line)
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
  const featureContext:FeatureContext={action,input,scope,business,customer,capabilities,extensions,config,token,session,save,fetchMedusa,companyApi,getCart,makeCart,prepareCart,products,quoteRequests,assistance,salesProposals,result}
  const featureResponse=await featureActions(featureContext)
  if(featureResponse)return featureResponse
  result=featureContext.result
  if(action==="prepareCheckout") {
    const cart=await getCart();if(!cart||!array(cart.items).length)throw new CommerceError("Your cart is empty")
    const prior=session.reviews?.[scope],reuse=canReuseCheckoutReview(prior,cart,input)
    // Approval locks the reviewed Cart. A matching signed review resumes without
    // rewriting delivery or taxes; any changed input requires a new native review.
    const approvalLocked=await featureCartLocked(featureContext,cart)
    const paymentPrepared=array(object(cart.payment_collection).payment_sessions).some(session=>["pending","requires_more","authorized","captured","pending_authorization"].includes(text(session.status)))
    const restored=restoreFrozenCheckoutReview(cart,input,paymentPrepared||approvalLocked)
    const shipping=reuse&&prior?{options:prior.shippingOptions,selected:prior.selectedShippingOptionId}:restored??await prepareCart(cart,input)
    const reviewed=await getCart();if(!reviewed)throw new CommerceError("Cart is unavailable",409)
    const providerId=input.providerId?identifier(input.providerId):undefined
    if(providerId){const available=paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer);if(!available.some(method=>method.id===providerId))throw new CommerceError("Choose an available payment method",409)}
    // Review has no external payment effect. Payment preparation starts only
    // when the buyer confirms this exact, server-signed purchase.
    session.reviews??={};session.reviews[scope]={compositionHash:composition.compositionHash,token:randomUUID(),fingerprint:checkoutFingerprint(reviewed),commercialFingerprint:checkoutCommercialFingerprint(reviewed),deliveryFingerprint:checkoutDeliveryFingerprint(input,shipping.selected),shippingOptions:shipping.options,selectedShippingOptionId:shipping.selected,providerId};save()
  }
  if(action==="checkout") {
    const review=session.reviews?.[scope]
    const continuingStripe=review?.providerId==="pp_stripe_stripe"&&input.stripeConfirmed===true
    const activeCartId=session.carts[scope]
    const completeCart=(cartId:string)=>business?companyApi(scope,"complete",{cartId}):fetchMedusa(`/store/carts/${identifier(cartId)}/complete`,"POST",{})
    try {
      const cart=await getCart();if(!cart||!array(cart.items).length)throw new CommerceError("Your cart is empty or already completed. Refresh your orders before trying again.",409)
      if(!review||input.reviewToken!==review.token||(continuingStripe?stripeFingerprint(cart)!==review.stripeFingerprint:checkoutFingerprint(cart)!==review.fingerprint))throw new CommerceError("Your cart has changed. Review delivery and totals before placing your order.",409)
      if((review.providerId??"")!==(input.providerId??""))throw new CommerceError("Payment method changed. Review your order again.",409)
      if(review.providerId&&!paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer).some(p=>p.id===review.providerId))throw new CommerceError("The selected payment method is no longer available",409)
      const payable=await getCart();if(!payable||(continuingStripe?stripeFingerprint(payable)!==review.stripeFingerprint:checkoutFingerprint(payable)!==review.fingerprint))throw new CommerceError("Your cart changed while preparing payment. Review totals again.",409)
      await featureCheckout(featureContext,payable)
      if(Number(payable.total)>0){
        const available=paymentMethods(await fetchMedusa("/store/payment-providers","GET",undefined,{region_id:config.region}),!!customer)
        let method;try{method=paymentChoice(review.providerId,payable.total,available)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Choose payment",409)}
        if(!method)throw new CommerceError("Review the current payment amount",409)
        const sessions=array(object(payable.payment_collection).payment_sessions)
        const existingSession=sessions.some(session=>session.provider_id===method.id&&["pending","requires_more","authorized","captured","pending_authorization"].includes(text(session.status)))
        const stripe=method.id==="pp_stripe_stripe"
        let collectionReply:Entity|undefined
        if(stripe&&!continuingStripe&&sessions.some(s=>s.provider_id===method.id&&["authorized","captured","pending_authorization","processing"].includes(text(s.status))))
          throw new CommerceError("A card payment is in progress. Check your orders before trying again.",409)
        if(continuingStripe&&!existingSession)throw new CommerceError("The payment session has changed. Check your orders.",409)
        if(!existingSession||(stripe&&business&&!continuingStripe)){
          if(business){if(typeof payable.updated_at!=="string")throw new CommerceError("Cart revision is unavailable. Refresh before placing the order.",409);collectionReply=await companyApi(scope,"payment",{cartId:payable.id,provider_id:method.id,expectedCartUpdatedAt:payable.updated_at})}
          else if(await featurePayment(featureContext,payable,method)){ /* The selected provider owns native preparation. */ }
          else{const current=object(payable.payment_collection);const collection=current.id?current:object((await fetchMedusa("/store/payment-collections","POST",{cart_id:payable.id})).payment_collection);collectionReply=await fetchMedusa(`/store/payment-collections/${identifier(collection.id)}/payment-sessions`,"POST",{provider_id:method.id})}
        }
        const prepared=await getCart()
        if(!prepared||checkoutCommercialFingerprint(prepared)!==checkoutCommercialFingerprint(payable))throw new CommerceError("The purchase changed during payment preparation. Refresh and review it again.",409)
        review.fingerprint=checkoutFingerprint(prepared);review.commercialFingerprint=checkoutCommercialFingerprint(prepared);save()
        if(stripe&&!continuingStripe){
          // Only the authenticated POST can disclose an enterprise payment secret.
          const secret=cartStripeSecret(collectionReply?.payment_collection??(business?undefined:prepared.payment_collection))
          if(!secret)throw new CommerceError("The card payment is unavailable. Check your orders before trying again.",409)
          review.stripeFingerprint=stripeFingerprint(prepared)
          review.stripeCartId=identifier(prepared.id)
          save()
          result={pending:true,stripeClientSecret:secret}
        }
      }
      if(!result?.stripeClientSecret){
        let completed:Entity
        try {completed=await completeCart(identifier(cart.id))}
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
    } catch (error) {
      // A webhook may finish the cart between any two checkout reads.
      if (!(error instanceof CommerceError) || ![400,409].includes(error.status)) throw error
      const recovered=await recoverStripeCheckout(review,input,activeCartId,async cartId=>{
        const reply=business?await companyApi(scope,"cart",{cartId}):await fetchMedusa(`/store/carts/${identifier(cartId)}`,"GET",undefined,{fields:"id,completed_at"})
        return object(reply.cart)
      },completeCart)
      if(!recovered)throw error
      const orderId=identifier(object(recovered.order).id)
      delete session.carts[scope]
      if(session.pendingGuestOrderCart===review?.stripeCartId)delete session.pendingGuestOrderCart
      if(session.reviews)delete session.reviews[scope]
      if(!customer)session.guestOrder=orderId
      save()
      result={orderId}
    }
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
  recovery=await coreCommerce.recovery({action,input,business,scope,session,save,companyApi})
  const cart=shopping?await getCart():null
  let billingAddress:Snapshot["billingAddress"]
  const orders:Snapshot["orders"]=[],commercialRecords:Snapshot["commercial"]=[],addresses:Snapshot["addresses"]={}
  if(customer && shopping) {
    for(let offset=0;;offset+=100) {const response=business?await companyApi(scope,"orders",{offset,limit:100}):await fetchMedusa("/store/orders","GET",undefined,{offset,limit:100,fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"});const page=array(response.orders);for(const order of page){let full=order;if(!Array.isArray(order.items)||typeof order.total!=="number")full=object((business?await companyApi(scope,"order",{orderId:order.id}):await fetchMedusa(`/store/orders/${identifier(order.id)}`,"GET",undefined,{fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"})).order);orders.push(mapOrder(full,scope,products))}if(offset+page.length>=Number(response.count??page.length))break;if(!page.length)throw new CommerceError("Incomplete orders",502)}
  }
  if(!customer&&session.guestOrder&&scope==="personal"&&shopping){const order=object((await fetchMedusa(`/store/orders/${identifier(session.guestOrder)}`,"GET",undefined,{fields:"*items,*items.variant,+total,+payment_status,+fulfillment_status"})).order);orders.push(mapOrder(order,scope,products))}
  if(customer && shopping) {
    const response=business?await companyApi(scope,"addresses",{limit:100}):await fetchMedusa("/store/customers/me/addresses")
    const entries=array(response.addresses),address=business?entries.find(a=>a.kind==="shipping"):entries[0];if(address)addresses[scope]=mapAddress(address)
    if(business){
      let bill=entries.find(a=>a.kind==="billing")
      if(!bill&&Number(response.count)>entries.length)bill=array((await companyApi(scope,"billingAddress",{})).addresses).find(a=>a.kind==="billing")
      if(bill)billingAddress={
        address_1:text(bill.address_1),address_2:text(bill.address_2),city:text(bill.city),
        postal_code:text(bill.postal_code),province:text(bill.province),country_code:text(bill.country_code),phone:text(bill.phone)
      }
    }

  }
  await featureSnapshot({...featureContext,cart,commercialRecords})
  extensions.paymentPrepared=!!(cart&&array(object(cart.payment_collection).payment_sessions).some(session=>["pending","requires_more","authorized","captured","pending_authorization"].includes(text(session.status))))
  extensions.selectedProviderId=session.reviews?.[scope]?.providerId
  const review=session.reviews?.[scope],reviewed=!!(cart&&review&&review.fingerprint===checkoutFingerprint(cart))
  const deliveryAddress=object(cart?.shipping_address)
  const delivery=deliveryAddress.address_1?{email:text(cart?.email),name:[text(deliveryAddress.first_name),text(deliveryAddress.last_name)].filter(Boolean).join(" "),address:text(deliveryAddress.address_1),postal:text(deliveryAddress.postal_code),city:text(deliveryAddress.city),country:text(deliveryAddress.country_code),phone:text(deliveryAddress.phone)}:undefined
  const checkout:Snapshot["checkout"]={reviewed,...(delivery?{delivery}:{}),...(reviewed?{reviewToken:review!.token}:{}),shippingOptions:review?.shippingOptions??[],selectedShippingOptionId:review?.selectedShippingOptionId}
  const {team,invitations,admissions}=await coreCommerce.snapshot({buyerCapabilities,business,scope,customer,mode,companyApi,fetchMedusa})
  if(session.mode!==mode){session.mode=mode;save()}
  const snapshot:Snapshot={...defaults,extensions,checkout,recovery,guestOrderRecovery:!customer&&!business&&!!session.pendingGuestOrderCart,mode:mode,scope,customer,companies,products,orders,commercial:commercialRecords,addresses,billingAddress,team,invitations,admissions,cart:cart?mapCart(cart,products):emptyCart(),assistance,quoteRequests,salesProposals}
  return {snapshot,...(result?{result}:{})}
}
