"use client"
import { useEffect, useRef, useState } from "react"
import { useDemo } from "@/lib/demo-store"
import { bankProofUploadAllowed, bankReviewLabel, type BankView } from "@/lib/extensions"
import { Button } from "./ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Notice } from "./shared"

export function PurchaseNotice() {
  const demo = useDemo(),
    rules = demo.extensions.purchase
  if (!rules) return null
  const violations = rules.quantities.filter((q) => !q.allowed)
  return (
    <>
      {!rules.minimum.allowed && (
        <Notice title="Company order minimum">
          Merchandise {rules.minimum.merchandise_amount} {rules.minimum.currency_code.toUpperCase()}
          ; minimum {rules.minimum.minimum_amount}. Add {rules.minimum.missing_amount} before
          checkout. Tax, delivery and Company credit do not reduce this merchandise minimum.
        </Notice>
      )}
      {violations.map((q) => (
        <Notice key={q.variant_id??q.product_id} title="Variant lot">
          {demo.productById(q.product_id)?.name ?? q.product_id} · {demo.productById(q.product_id)?.variants?.find(variant=>variant.id===q.variant_id)?.size ?? "Variant unavailable"}: multiples of {q.quantity_multiple??q.minimum_quantity}; current quantity {q.quantity}.
        </Notice>
      ))}
    </>
  )
}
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
function ProofUpload({
  orderId,
  onComplete,
}: {
  orderId?: string
  onComplete?: () => Promise<void>
}) {
  const demo = useDemo(),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("")
  return (
    <div className="space-y-2">
      <Label htmlFor={`bank-proof-${orderId ?? "cart"}`}>
        Private proof of transfer (PDF, PNG or JPEG, max 5 MiB)
      </Label>
      <Input
        id={`bank-proof-${orderId ?? "cart"}`}
        type="file"
        accept="application/pdf,image/png,image/jpeg"
        disabled={demo.busy || !demo.extensions.bankTransfer?.canInitiate}
        onChange={async (event) => {
          const file = event.target.files?.[0]
          if (!file) return
          setError("")
          setNotice("")
          try {
            if (file.size > 5 * 1024 * 1024 || !file.size)
              throw new Error("Choose a proof up to 5 MiB")
            const content = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
              reader.onerror = () => reject(new Error("The proof could not be read"))
              reader.readAsDataURL(file)
            })
            await demo.uploadBankProof({ orderId, filename: file.name, content_base64: content })
            if (onComplete) await onComplete()
            setNotice("Proof submitted privately. Funds have not been marked as received.")
          } catch (e) {
            setError(e instanceof Error ? e.message : "Proof upload failed")
          }
        }}
      />
      {notice && <p role="status">{notice}</p>}
      {error && <Notice title="Proof not submitted">{error}</Notice>}
    </div>
  )
}
function BankDetails({
  view,
  orderId,
  refresh,
}: {
  view: BankView
  orderId?: string
  refresh?: () => Promise<void>
}) {
  const demo = useDemo(),
    [error, setError] = useState("")
  const state = view.bank_transfer,
    settings = view.bank_transfer_settings
  return (
    <div className="space-y-4">
      <p className="whitespace-pre-wrap">{state?.instructions ?? settings?.instructions}</p>
      <p>Transfer reference: {state?.reference ?? settings?.reference ?? "Preparing reference"}</p>
      {state && (
        <>
          <p>{state.message}</p>
          <p>Proof review: {state.proof ? bankReviewLabel(state.status) : "Awaiting submission"}</p>
          {state.review_reason && <Notice title="Merchant review reason">{state.review_reason}</Notice>}
          <p>Order acceptance: {state.accepted === undefined ? "Unavailable" : state.accepted ? "Accepted" : "Awaiting acceptance"}</p>
          <p>Preparation: {state.preparation_allowed === undefined ? "Unavailable" : state.preparation_allowed ? "Allowed" : "On hold"}</p>
          <p>
            Received: {Number(state.totals.paid).toFixed(2)}{" "}
            {state.totals.currency_code.toUpperCase()} · Remaining:{" "}
            {Number(state.totals.remaining).toFixed(2)}
          </p>
        </>
      )}
      {!state && !!view.proofs?.length && <p>Proof submitted privately — merchant review follows order confirmation.</p>}
      {(view.proofs ?? []).map((proof) => (
        <div key={proof.id} className="flex flex-wrap items-center gap-3">
          <span>{proof.filename}</span>
          <Button
            type="button"
            variant="outline"
            disabled={demo.busy}
            onClick={async () => {
              setError("")
              try {
                await demo.downloadBankProof({
                  orderId,
                  proofId: proof.id,
                  filename: proof.filename,
                })
              } catch (e) {
                setError(e instanceof Error ? e.message : "Download refused")
              }
            }}
          >
            Download private proof
          </Button>
        </div>
      ))}
      <Notice title="Proof is not payment">
        Uploading or accepting evidence does not mean funds have been received. The merchant records
        actual funds separately.
      </Notice>
      {bankProofUploadAllowed(view, demo.extensions.bankTransfer?.canInitiate === true && demo.extensions.bankTransfer.enabled !== false && demo.extensions.bankTransfer.available !== false) && (
        <ProofUpload orderId={orderId} onComplete={refresh} />
      )}
      {state?.committed && state.proof && state.status !== "rejected" && <p className="text-sm text-muted-foreground">This proof is frozen after order confirmation. Ask the merchant to reject it before submitting a replacement.</p>}
      {error && <Notice title="Proof unavailable">{error}</Notice>}
    </div>
  )
}
export function BankCartPanel() {
  const demo = useDemo(),
    bank = demo.extensions.bank
  if (!bank || !demo.signedIn) return null
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Bank transfer instructions</CardTitle>
      </CardHeader>
      <CardContent>
        <BankDetails view={bank} />
      </CardContent>
    </Card>
  )
}
export function BankOrderPanel({ orderId }: { orderId: string }) {
  const demo = useDemo(),
    [view, setView] = useState<BankView | null>(null),
    [error, setError] = useState("")
  const read = useRef(demo.readBankOrder)
  useEffect(() => {
    read.current = demo.readBankOrder
  }, [demo.readBankOrder])
  const installed = demo.extensions.bankTransfer?.read === true
  useEffect(() => {
    let active = true
    if (installed)
      void read
        .current(orderId)
        .then((value) => {
          if (active) setView(value ?? null)
        })
        .catch((e) => {
          if (active) setError(e.message)
        })
    return () => {
      active = false
    }
  }, [orderId, demo.scope, installed])
  if (!installed || (!view?.bank_transfer && !error)) return null
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Bank transfer history</CardTitle>
      </CardHeader>
      <CardContent>
        {view && (
          <BankDetails
            orderId={orderId}
            view={view}
            refresh={async () => setView((await read.current(orderId)) ?? null)}
          />
        )}{" "}
        {error && <Notice title="Bank history unavailable">{error}</Notice>}
      </CardContent>
    </Card>
  )
}
