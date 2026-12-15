"use client"
import {Notice} from "@/components/shared"
import type {nativePlacementView} from "./placement-authority"
export function PlacementNotice({view}:{view:ReturnType<typeof nativePlacementView>}){
 const placement=view.placement
 if(!placement||["none","not_started"].includes(placement.state))return null
 const title=view.finalizing?"Order confirmation pending":view.reconciliation?"Payment needs review":placement.requiresAction?"Payment action required":"Purchase pending"
 return <Notice title={title}>{view.finalizing?"The native Order already exists. Resume only the server-authorized confirmation of its original purchase.":view.reconciliation?"A previous payment attempt requires reconciliation before this purchase can continue.":placement.requiresAction?"The payment provider requires an additional action. Complete it through your configured provider before resuming.":"Review the current native purchase status before resuming; the original authorization is retained."}</Notice>
}
