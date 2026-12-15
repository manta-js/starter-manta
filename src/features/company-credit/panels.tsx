"use client"
import {useState} from "react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Card, CardHeader, CardTitle, CardContent} from "@/components/ui/card"
import {Input} from "@/components/ui/input"
import {Label} from "@/components/ui/label"
import {Notice} from "@/components/shared"
export function CompanyCreditPanel() {
  const demo = useDemo(),
    credit = demo.extensions.credit
  const [error, setError] = useState("")
  const [history, setHistory] = useState<Record<string, unknown> | null>(null)
  const [historyAccount, setHistoryAccount] = useState("")
  const [amount, setAmount] = useState("")
  if (!demo.business || !credit) return null
  const cart = credit.cart
  const locked = demo.cartLocked
  const run = async (job: () => Promise<unknown>) => {
    setError("")
    try {
      await job()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Company credit could not be updated")
    }
  }
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Company credit</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {credit.accounts.length ? (
          credit.accounts.map((account) => (
            <div key={account.id} className="space-y-2">
              <p>
                Available: {Number(account.available).toFixed(2)}{" "}
                {account.currency_code.toUpperCase()} · Reserved:{" "}
                {Number(account.reserved).toFixed(2)}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={demo.busy || !credit.historyAvailable}
                onClick={() =>
                  void run(async () => {
                    setHistoryAccount(account.id)
                    setHistory((await demo.creditHistory(account.id)) ?? null)
                  })
                }
              >
                View credit movements
              </Button>
              {!credit.historyAvailable && (
                <p className="text-xs text-muted-foreground">
                  Movement history is not available on this backend yet.
                </p>
              )}
            </div>
          ))
        ) : (
          <p>No Company credit account is available.</p>
        )}
        {cart && (
          <p>
            Applied: {Number(cart.applied).toFixed(2)} {cart.currency_code.toUpperCase()} ·
            Remaining payment: {Number(cart.remaining_due).toFixed(2)}{" "}
            {cart.currency_code.toUpperCase()}
          </p>
        )}
        {credit.enabled && Number(cart?.applicable) > 0 && (
          <div className="space-y-2">
            <Label htmlFor="company-credit-amount">
              Credit amount ({cart?.currency_code.toUpperCase()}) · optional
            </Label>
            <Input
              id="company-credit-amount"
              type="number"
              min="0"
              max={Number(cart?.applicable)}
              step="any"
              value={amount}
              placeholder={`Use up to ${cart?.applicable}`}
              disabled={demo.busy || locked}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {credit.enabled && Number(cart?.applicable) > 0 && (
            <Button
              type="button"
              disabled={
                demo.busy ||
                locked ||
                (amount !== "" &&
                  (!Number.isFinite(Number(amount)) ||
                    Number(amount) <= 0 ||
                    Number(amount) > Number(cart?.applicable)))
              }
              onClick={() =>
                void run(() => demo.applyCredit(amount === "" ? undefined : Number(amount)))
              }
            >
              Apply Company credit
            </Button>
          )}
          {Number(cart?.applied) > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={demo.busy || locked}
              onClick={() => void run(() => demo.removeCredit())}
            >
              Remove Company credit
            </Button>
          )}
        </div>
        {locked && (
          <Notice title="Credit selection locked">
            A payment attempt is already prepared. Ask the merchant for a controlled cancellation
            before changing credit.
          </Notice>
        )}
        {!credit.enabled && (
          <p>
            New credit selection is disabled. Your balance and recorded movements remain available.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Selection is explicit. Credit is reserved only when your order is finalized. Change credit
          before preparing payment; an existing payment attempt may require merchant assistance.
        </p>
        {history && (
          <div className="space-y-2" role="status">
            {Array.isArray(history.company_credit_transactions) ? (
              history.company_credit_transactions.map((raw: unknown) => {
                const row = raw as Record<string, unknown>
                return (
                  <p key={String(row.id)}>
                    {String(row.type ?? row.action ?? "Movement")} · {String(row.amount)} ·{" "}
                    {String(row.created_at ?? "")}
                  </p>
                )
              })
            ) : (
              <p>Credit movement history could not be read.</p>
            )}
          </div>
        )}
        {history && (
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={demo.busy || Number(history.offset) <= 0}
              onClick={() =>
                void run(async () =>
                  setHistory(
                    (await demo.creditHistory(
                      historyAccount,
                      Math.max(0, Number(history.offset) - Number(history.limit))
                    )) ?? null
                  )
                )
              }
            >
              Previous movements
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={
                demo.busy || Number(history.offset) + Number(history.limit) >= Number(history.count)
              }
              onClick={() =>
                void run(async () =>
                  setHistory(
                    (await demo.creditHistory(
                      historyAccount,
                      Number(history.offset) + Number(history.limit)
                    )) ?? null
                  )
                )
              }
            >
              More movements
            </Button>
          </div>
        )}
        {error && <Notice title="Credit action refused">{error}</Notice>}
      </CardContent>
    </Card>
  )
}
