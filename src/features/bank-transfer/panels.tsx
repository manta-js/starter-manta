"use client"
import {useEffect, useRef, useState} from "react"
import {useDemo} from "@/lib/demo-store"
import {bankProofUploadAllowed, bankReviewLabel, type BankView} from "@/lib/extensions"
import {Button} from "@/components/ui/button"
import {Card, CardHeader, CardTitle, CardContent} from "@/components/ui/card"
import {Input} from "@/components/ui/input"
import {Label} from "@/components/ui/label"
import {Notice} from "@/components/shared"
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
