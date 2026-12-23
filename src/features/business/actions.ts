"use client"
import type {ClientActionContext} from "@/features/client-context"
import type {Snapshot} from "@/lib/connected-contract"
export function clientScope(pathname:string){const companyMatch=pathname.match(/^\/business\/([^/]+)/);return {companyMatch,scope:companyMatch?decodeURIComponent(companyMatch[1]):"personal"}}
export function workspaceHref(business:boolean,companyId:string|undefined,path:string){return business?`/business/${encodeURIComponent(companyId!)}${path}`:path}
export function loginDestination(snapshot:Snapshot){return snapshot.mode==="b2b"&&snapshot.companies.length?`/business/${encodeURIComponent(snapshot.companies[0].id)}/catalog`:"/account"}
export function createActions(context:ClientActionContext){
 const {mutate,getScope,setRecovery,recoveryKey,go,current}=context
 const mode=current?.mode
  const loadRecoveryCarts = async () => {
    const requestedScope=getScope()
    setRecovery(previous=>({...previous,pending:true,loading:true}))
    try {const reply=await mutate("loadRecoveryCarts");if(getScope()===requestedScope)setRecovery(reply.snapshot.recovery)}
    finally {if(getScope()===requestedScope)setRecovery(previous=>({...previous,loading:false}))}
  }
  const resolveRecovery = async (action:"selectRecoveryCart"|"discardRecovery",id?:string) => {
    const requestedScope=getScope()
    await mutate(action,{id})
    sessionStorage.removeItem(recoveryKey(requestedScope))
    if(getScope()===requestedScope)setRecovery({pending:false,carts:[],loading:false})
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
  const switchCompany = (id: string) => {
    if (!current?.companies.some((item) => item.id === id) || mode === "b2c") return
    go(`/business/${encodeURIComponent(id)}/catalog`)
  }
 return {loadRecoveryCarts,selectRecoveryCart,discardRecovery,acceptInvitation,switchCompany,
    updateCompany:async(input:{name?:string;billing_address?:Record<string,string|null>})=>{await mutate("updateCompany",input)},
    setMemberRole:async(customerId:string,role:"admin"|"member")=>{await mutate("setMemberRole",{customerId,role})},
    inviteMember: async (email:string) => (await mutate("inviteMember",{email})).result?.invitationUrl,
    retryInvitation: async (invitationId:string) => (await mutate("retryInvitation",{invitationId})).result?.invitationUrl,
    revokeInvitation: async (invitationId:string) => {await mutate("revokeInvitation",{invitationId})},
 }
}
