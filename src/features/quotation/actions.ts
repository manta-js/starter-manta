"use client"
import {toast} from "sonner"
import type {ClientActionContext} from "@/features/client-context"
export function createActions(context:ClientActionContext){
 const {mutate,getScope,go,href}=context
  const requestQuote = async (title: string, message: string) => {
    const requestedScope = getScope()
    await mutate("requestQuote", { title, message })
    if (requestedScope !== getScope()) return
    go(href("/quotes"))
    toast.success("Your quote request has been recorded by Medusa.")
  }
 return {requestQuote}
}
