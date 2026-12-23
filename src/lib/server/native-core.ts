import type {CoreCommerce} from "@/features/business/contract"
import {CommerceError} from "@/lib/server/commerce-guards"
const absent=()=>{throw new CommerceError("This route is absent from the native storefront",404)}
export const coreCommerce:CoreCommerce={
 request:absent,
 admissionSettings:async()=>({registrationMode:"review",invitationsEnabled:false}),
 registrationRequest:(token,profile)=>{if(token!==undefined)return absent();return {path:"/store/customers",body:profile}},
 prepareRegistration:absent,
 listCompanies:async()=>[],
 resolveActor:async({action,admissionPayload})=>{if(action==="acceptInvitation"||admissionPayload)return absent();return {companies:[]}},
 actorAction:async({action})=>{if(["inviteMember","updateCompany","setMemberRole","retryInvitation","revokeInvitation"].includes(action))return absent()},
 recovery:async({action})=>{if(["loadRecoveryCarts","selectRecoveryCart","discardRecovery"].includes(action))return absent();return {pending:false,carts:[],loading:false}},
 snapshot:async()=>({team:[],invitations:[],admissions:[]}),
}
