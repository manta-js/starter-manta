"use client"
import type {ClientActionContext} from "@/features/client-context"
export function createActions(context:ClientActionContext){
 const {mutate,getScope}=context
 return {
    readBankOrder:async(orderId:string)=>(await mutate("bankOrder",{orderId})).result?.bank,
    uploadBankProof:async(input:{orderId?:string;filename:string;content_base64:string})=>{await mutate("uploadBankProof",input)},
    downloadBankProof:async(input:{orderId?:string;proofId:string;filename:string})=>{
      const requestedScope=getScope()
      const download=(await mutate("downloadBankProof",input)).result?.download
      if(getScope()!==requestedScope)return
      if(!download)throw new Error("Proof download is unavailable")
      const bytes=Uint8Array.from(atob(download.content_base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:download.mime_type}))
      const link=document.createElement("a");link.href=url;link.download=download.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    },
 }
}
