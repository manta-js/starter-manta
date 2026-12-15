"use client"
import {toast} from "sonner"
import type {ClientActionContext} from "@/features/client-context"
export function createActions(context:ClientActionContext){
 const {mutate,getScope}=context
 return {
    approvalAction:async(operation:string,values:Record<string,unknown>={},readContext?:{signal?:AbortSignal;expectedScope?:string})=>{
      const requestedScope=getScope()
      if(operation==="draft"&&readContext?.expectedScope!==undefined&&requestedScope!==readContext.expectedScope)throw new Error("Your workspace changed. Open the approval in the current workspace.")
      const response=await fetch("/api/commerce",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"approval",scope:requestedScope,input:{operation,values}}),...(operation==="draft"&&readContext?.signal?{signal:readContext.signal}:{})})
      const body=await response.json().catch(()=>null)
      if(!response.ok)throw Object.assign(new Error(body?.error||"The approval operation could not be confirmed. Refresh before trying again."),{status:response.status})
      if(getScope()!==requestedScope)throw new Error("Your workspace changed. Open the approval in the current workspace.")
      if(!body?.result?.payload||typeof body.result.payload!=="object")throw new Error("Incomplete approval response")
      return body.result.payload as Record<string,unknown>
    },
    requestApproval:async()=>{await mutate("requestApproval");toast.success("Approval request recorded.")},
 }
}
export function approvalLocksCart(request?:{status?:string}|null){return request?.status==="pending"||request?.status==="approved"}
