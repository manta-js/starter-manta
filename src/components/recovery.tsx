"use client"

import { useState } from "react"
import { useDemo } from "@/lib/demo-store"
import { money } from "@/lib/data"
import { Button } from "./ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select"
import { Notice } from "./shared"

export function CartRecoveryWidget() {
  const demo = useDemo()
  const [selected, setSelected] = useState("")
  const [error, setError] = useState("")
  if (!demo.recovery.pending) return null
  const run = async (operation: () => Promise<unknown>) => {
    setError("")
    try { await operation() } catch (failure) { setError(failure instanceof Error ? failure.message : "Unable to recover your cart.") }
  }
  return <div className="mb-6 grid gap-4">
    <Notice title="Check your cart before continuing">The last cart response was interrupted. Your selection may have been saved. Load your available carts and choose one to continue. Items will not be added again automatically.</Notice>
    <Button variant="outline" disabled={demo.busy || demo.recovery.loading} onClick={() => void run(demo.loadRecoveryCarts)}>Load available carts</Button>
    {!!demo.recovery.carts.length && <>
      <Select value={selected} onValueChange={setSelected} disabled={demo.busy || demo.recovery.loading}>
        <SelectTrigger aria-label="Cart to recover" className="w-full"><SelectValue placeholder="Choose a saved cart" /></SelectTrigger>
        <SelectContent>{demo.recovery.carts.map((cart) => <SelectItem key={cart.id} value={cart.id}>{cart.date} · {cart.itemCount} items · {money(cart.total)} · {cart.id}</SelectItem>)}</SelectContent>
      </Select>
      <Button disabled={!selected || demo.busy || demo.recovery.loading} onClick={() => void run(() => demo.selectRecoveryCart(selected))}>Use selected cart</Button>
    </>}
    <Button variant="outline" disabled={demo.busy || demo.recovery.loading} onClick={() => void run(demo.discardRecovery)}>Start a new cart</Button>
    {error && <Notice title="Cart recovery failed">{error}</Notice>}
  </div>
}
