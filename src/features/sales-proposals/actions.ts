"use client"
import {toast} from "sonner"
import type {ClientActionContext} from "@/features/client-context"
export function createActions(context:ClientActionContext){
 const {mutate,getScope,go,href}=context
  const requestQuote = async (title: string, message: string, intent: "quote"|"assistance", key: string) => {
    const requestedScope = getScope()
    await mutate("requestQuote", { title, message, intent, key })
    if (requestedScope !== getScope()) return
    go(href("/sales-proposals"))
    toast.success("Your request was submitted.")
  }
 return {requestQuote}
}
