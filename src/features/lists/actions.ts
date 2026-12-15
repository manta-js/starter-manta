"use client"
import type {ClientActionContext} from "@/features/client-context"
export function createActions(context:ClientActionContext){
 const {mutate,getScope,current,cartLocked,recovery,recoveryKey,setRecovery,setCartOpen}=context
 return {
    listAction:async(operation:string,values:Record<string,unknown>={})=>{
      const requestedScope=getScope()
      const response=await fetch("/api/commerce",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({action:"lists",scope:requestedScope,input:{operation,values}})})
      const body=await response.json().catch(()=>null)
      if(!response.ok)throw new Error(body?.error||"The list operation could not be confirmed. Refresh before trying again.")
      if(getScope()!==requestedScope)throw new Error("Your workspace changed. Open the list in the current workspace.")
      if(!body?.result?.payload||typeof body.result.payload!=="object")throw new Error("Incomplete list response")
      return body.result.payload as Record<string,unknown>
    },
    addListToCart:async(listId:string,itemIds?:string[])=>{
      if(cartLocked)throw new Error("This cart is awaiting approval or payment. Open checkout to resolve it before editing.")
      const requestedScope=getScope()
      if(requestedScope!=="personal"&&(recovery.pending||sessionStorage.getItem(recoveryKey(requestedScope))))throw new Error("Resolve the unconfirmed cart before adding a list.")
      const intentId=crypto.randomUUID()
      const creating=requestedScope!=="personal"&&!current?.cart.id
      if(creating){sessionStorage.setItem(recoveryKey(requestedScope),"pending");setRecovery({pending:true,carts:[],loading:false})}
      if(!current?.cart.id)await mutate("ensureCart")
      if(getScope()!==requestedScope)throw new Error("Your workspace changed. Open the list in the current workspace.")
      await mutate("listCart",{listId,intentId,...(itemIds?{itemIds}:{})})
      if(getScope()===requestedScope){if(creating){sessionStorage.removeItem(recoveryKey(requestedScope));setRecovery({pending:false,carts:[],loading:false})};setCartOpen(true)}
    },
 }
}
