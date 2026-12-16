import {cartLineIntentRequest} from "@/lib/server/cart-line-intent"
import type {CartIntentItem} from "@/lib/server/cart-intent-native"
import type {CoreCommerce} from "./contract"
import type {Snapshot} from "@/lib/connected-contract"
import type {FetchMedusa} from "@/features/server-context"
import {companyRequest} from "@/lib/server/company-native-protocol"
import {workspaceRole, listCompanyPages, listCompanyResourcePages} from "@/lib/server/company-resources"
import {buildAdmissionPayload} from "@/lib/server/admission-payload"
import {customerRegistrationRequest} from "@/lib/server/customer-registration"
import {invitationActionAllowed} from "@/lib/commerce"
import {CommerceError, identifier, field} from "@/lib/server/commerce-guards"
import {object, array, text, mapCart} from "@/lib/server/mapping"
async function listCompanies(fetchMedusa:FetchMedusa):Promise<Snapshot["companies"]>{
return (await listCompanyPages(async(offset,limit)=> {const result=await fetchMedusa("/store/b2b/me/companies","GET",undefined,{offset,limit});return {companies:array(result.companies).map(c=>({id:text(c.id),name:text(c.name),currency_code:text(c.currency_code),buyer_id:text(c.buyer_id),buyer_role:workspaceRole(c.buyer_role??"employee")})),count:Number(result.count)}})).map(c=>({id:c.id,name:c.name,role:workspaceRole(c.buyer_role),buyerId:c.buyer_id,currencyCode:c.currency_code,initials:c.name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase()}))
}
export const coreCommerce:CoreCommerce={
 request:(scope,operation,input)=>operation==="cartLineIntent"?cartLineIntentRequest(identifier(input.cartId),input.items as CartIntentItem[],input.intentId,scope):companyRequest(scope,operation,input),registrationRequest:customerRegistrationRequest,listCompanies,
 async admissionSettings(fetchMedusa){const settings=object((await fetchMedusa("/store/b2b/admission-settings")).admission_settings);if(!["review","immediate","invitation_only"].includes(text(settings.registration_mode)))throw new CommerceError("Business admission settings are unavailable",502);return {registrationMode:settings.registration_mode as Snapshot["admissionSettings"]["registrationMode"],invitationsEnabled:settings.invitations_enabled===true}},
 async prepareRegistration({input,region,admissionSettings,fetchMedusa,token}){
 if(admissionSettings.registrationMode==="invitation_only")throw new CommerceError("Company registration is by merchant invitation only",403)
 let payload;try{payload=buildAdmissionPayload(input,region)}catch(error){throw new CommerceError(error instanceof Error?error.message:"Check company details",400)}
 let reuseCustomer=false
 if(token){const actor=object((await fetchMedusa("/store/customers/me")).customer);if(text(actor.email).toLowerCase()!==field(input.email,"email",254).toLowerCase())throw new CommerceError("Use the signed-in contact email",403);reuseCustomer=true}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field(input.email,"email",254)))throw new CommerceError("Check email")
 return {payload,reuseCustomer}
 },
 async resolveActor({action,input,customer,companies,admissionPayload,fetchMedusa}){
 let result:Record<string,unknown>|undefined
  if(admissionPayload) {
    const admission=await fetchMedusa("/store/b2b/admission-requests","POST",admissionPayload), status=object(admission.admission_request).status
    if(status!=="pending"&&!(status==="approved"&&object(admission.company).id))throw new CommerceError("Business admission could not be confirmed",502)
    result={pending:status==="pending",companyId:object(admission.company).id}
    if(customer&&status==="approved")companies=(await listCompanyPages(async(offset,limit)=>{const response=await fetchMedusa("/store/b2b/me/companies","GET",undefined,{offset,limit});return {companies:array(response.companies).map(c=>({id:text(c.id),name:text(c.name),currency_code:text(c.currency_code),buyer_id:text(c.buyer_id),buyer_role:workspaceRole(c.buyer_role??"employee")})),count:Number(response.count)}})).map(c=>({id:c.id,name:c.name,role:workspaceRole(c.buyer_role),buyerId:c.buyer_id,currencyCode:c.currency_code,initials:c.name.slice(0,2).toUpperCase()}))
  }
  if(action==="acceptInvitation") {
    if(!customer)throw new CommerceError("Sign in before accepting an invitation",401)
    if(typeof input.token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(input.token))throw new CommerceError("Invalid invitation token")
    const accepted=await fetchMedusa("/store/b2b/invitations/accept","POST",{token:input.token})
    companies=(await listCompanyPages(async(offset,limit)=>{const response=await fetchMedusa("/store/b2b/me/companies","GET",undefined,{offset,limit});return {companies:array(response.companies).map(c=>({id:text(c.id),name:text(c.name),currency_code:text(c.currency_code),buyer_id:text(c.buyer_id),buyer_role:workspaceRole(c.buyer_role??"employee")})),count:Number(response.count)}})).map(c=>({id:c.id,name:c.name,role:workspaceRole(c.buyer_role),buyerId:c.buyer_id,currencyCode:c.currency_code,initials:c.name.slice(0,2).toUpperCase()}))
    result={companyId:text(object(accepted.company).id)||text(object(accepted.invitation).company_id)||text(accepted.company_id)}
  }
 return {companies,result}
 },
 async actorAction({companyAdmin,action,input,business,scope,admissionSettings,companyApi}){
 let result:Record<string,unknown>|undefined
  if(action==="setMemberRole"){
    if(!business||!companyAdmin)throw new CommerceError("Company Admin access required",403)
    await companyApi(scope,action,input)
  }
  if(["inviteMember","retryInvitation","revokeInvitation"].includes(action)) {
    if(!business||!companyAdmin)throw new CommerceError("Company Admin access required",403)
    if(!invitationActionAllowed(action,admissionSettings.invitationsEnabled))throw new CommerceError("Company invitations are disabled",403)
    const issued=await companyApi(scope,action,input)
    const invitationToken=text(issued.token)
    // Build the local acceptance URL from the Core token; never expose tokens in listing snapshots.
    result=invitationToken ? {invitationUrl:`/business-invitation?token=${encodeURIComponent(invitationToken)}`} : {}
  }
 return result
 },
 async recovery({action,input,business,scope,session,save,companyApi}){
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
 return recovery
 },
 async snapshot({companyAdmin,business,scope,customer,mode,companyApi,fetchMedusa}){
  let team:Snapshot["team"]=[],invitations:Snapshot["invitations"]=[],admissions:Snapshot["admissions"]=[]
  if(business) {
    const members=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"members",{offset,limit});return {rows:array(response.members),count:Number(response.count)}})
    team=members.filter(member=>member.active===true&&!!object(member.customer).id).map(member=>{const actor=object(member.customer);return {id:text(member.id),customerId:text(member.customer_id),role:workspaceRole(member.role),name:[text(actor.first_name),text(actor.last_name)].filter(Boolean).join(" "),email:text(actor.email),active:member.active===true}})
    if(companyAdmin){
      const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await companyApi(scope,"invitations",{offset,limit});return {rows:array(response.invitations),count:Number(response.count)}})
      invitations=records.map(record=>({id:text(record.id),email:text(record.email),role:workspaceRole(record.role),status:text(record.status),expiresAt:text(record.expires_at),deliveryStatus:text(record.delivery_status)||"not_sent"}))
    }
  }
  if(customer&&mode!=="b2c"&&scope==="personal") {
    const records=await listCompanyResourcePages(async(offset,limit)=>{const response=await fetchMedusa("/store/b2b/admission-requests","GET",undefined,{offset,limit});return {rows:array(response.admission_requests),count:Number(response.count)}})
    admissions=records.map(record=>({id:text(record.id),name:text(object(record.payload).legal_name)||text(record.legal_name)||"Company access request",status:text(record.status),reason:text(record.rejection_reason)||text(record.reason)}))
  }
 return {team,invitations,admissions}
 },
}
