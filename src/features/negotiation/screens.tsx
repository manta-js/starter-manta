"use client"
import {OfferDeliveryCheckout} from "./delivery-checkout"
import {offerDeliveryReady,type OfferDelivery} from "./delivery"
import {useSearchParams} from "next/navigation"
import {DraftPlacementPanel} from "@manta/features.client"
import {useEffect, useRef, useState} from "react"
import {ArrowRight} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {date, money, type CommercialRecord, type CommercialMessagePage} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table"
import {Label} from "@/components/ui/label"
import {Textarea} from "@/components/ui/textarea"
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from "@/components/ui/dialog"
import {Separator} from "@/components/ui/separator"
import {AccountTemplateState, EmptyPanel, Notice, PageHeader, ProductPhoto, Status} from "@/components/shared"
type CommercialCopy={title:string;description:string;tableTitle:string;emptyTitle:string;emptyDescription:string}
export function CommercialPage({ kind,copy,action,notice }: { kind: "quote" | "proposal";copy:CommercialCopy;action?:import("react").ReactNode;notice?:import("react").ReactNode }) {
  const demo = useDemo(),params=useSearchParams(),offerId=params.get("offer")
  const [selectedId, setSelectedId] = useState<string | null>(offerId)
  useEffect(()=>{const frame=window.requestAnimationFrame(()=>setSelectedId(offerId));return()=>window.cancelAnimationFrame(frame)},[offerId])
  const selected = demo.commercial.find(
    (r) => r.id === selectedId && r.company === demo.company?.id
  )
  const records = demo.commercial.filter((r) => r.company === demo.company?.id && r.kind === kind)
  return (
    <>
      <PageHeader
        compact
        title={copy.title}
        description={copy.description}
        action={action}
      />
      <AccountTemplateState>
        <div className="grid gap-5">
          {notice}
          {records.length ? (
            <Card className="overflow-hidden shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  {copy.tableTitle}
                </CardTitle>
                <CardDescription>{demo.company?.name}</CardDescription>
              </CardHeader>
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-6">Reference</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Total</TableHead>
                      <TableHead className="w-12 pr-6">
                        <span className="sr-only">Details</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => (
                      <TableRow key={record.id} data-testid={`commercial-record-${record.id}`}>
                        <TableCell className="py-4 pl-4 whitespace-normal sm:pl-6">
                          <p className="max-w-40 break-all font-medium sm:max-w-none">{record.displayId?`#${record.displayId}`:record.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{record.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground sm:hidden">
                            {money(record.total)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Status>{record.status}</Status>
                        </TableCell>
                        <TableCell className="hidden text-right font-medium sm:table-cell">
                          {money(record.total)}
                        </TableCell>
                        <TableCell className="pr-4">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid={`view-commercial-${record.id}`}
                            aria-label={`View ${record.kind} ${record.displayId?`#${record.displayId}`:record.title}`}
                            onClick={() => setSelectedId(record.id)}
                          >
                            <ArrowRight />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <EmptyPanel
              title={copy.emptyTitle}
              description={copy.emptyDescription}
              href={demo.href("/catalog")}
            />
          )}
        </div>
      </AccountTemplateState>
      <CommercialDetail key={`${demo.scope}:${selected?.id ?? "closed"}`} record={selected} onClose={() => setSelectedId(null)} />
    </>
  )
}
function CommercialDetail({ record, onClose }: { record?: CommercialRecord; onClose: () => void }) {
  const demo = useDemo()
  const [message, setMessage] = useState("")
  const [delivery,setDelivery]=useState<OfferDelivery|null>(null)
  const deliveryReady=record?offerDeliveryReady(record,delivery):false
  const [observedRevision, setObservedRevision] = useState(record?.revision)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [historyPage, setHistoryPage] = useState(0)
  const [messagePage, setMessagePage] = useState(0)
  const [loadedMessages, setMessages] = useState<{key: string; page: CommercialMessagePage} | null>(null)
  const [messageFailure, setMessageFailure] = useState<{key: string; message: string} | null>(null)
  const [conversationVersion, setConversationVersion] = useState(0)
  const recordId = record?.id
  const messageKey = `${recordId}:${record?.revision}:${messagePage}:${conversationVersion}`
  const messages = loadedMessages?.key === messageKey ? loadedMessages.page : null
  const messageError = messageFailure?.key === messageKey ? messageFailure.message : ""
  const messagesLoading = !!recordId && !messages && !messageError
  const readMessages = useRef(demo.readNegotiationMessages)
  useEffect(() => { readMessages.current = demo.readNegotiationMessages }, [demo.readNegotiationMessages])
  useEffect(() => {
    if (!recordId) return
    let active = true
    void readMessages.current(recordId,messagePage * 10).then(page => {if (active) setMessages({key:messageKey,page})}).catch(failure => {if (active) setMessageFailure({key:messageKey,message:failure instanceof Error ? failure.message : "Message history unavailable"})})
    return () => {active = false}
  }, [recordId, messagePage, messageKey])
  const stale = observedRevision !== record?.revision
  const respond = async (operation: "reviseNegotiation" | "sendNegotiationMessage" | "cancelNegotiation") => {
    if (!record || !Number.isSafeInteger(observedRevision)) return
    setError(""); setNotice("")
    try {
      await demo.respondNegotiation(record.id, operation, observedRevision!, message)
      setMessage(""); setObservedRevision(undefined); setConversationVersion(value => value + 1)
      setNotice("Response recorded. Review the current revision before responding again.")
    } catch (failure) { setObservedRevision(undefined); setError(failure instanceof Error ? failure.message : "Response could not be confirmed. Refresh and review before trying again.") }
  }
  return (
    <Dialog
      open={!!record}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        {record && (
          <>
            <DialogHeader>
              <p className="eyebrow break-all">
                {record.displayId?`#${record.displayId}`:record.title} · {demo.company?.name}
              </p>
              <DialogTitle className="text-xl">{record.title}</DialogTitle>
              <DialogDescription>Your account team</DialogDescription>
            </DialogHeader>
            <div className="space-y-5">
              <Status>{record.status}</Status>
              {record.lines.map((line) => {
                const p = demo.productById(line.productId)
                return (
                  (
                    <div key={line.id ?? `${line.productId}-${line.variantId ?? line.size}`} className="flex items-center gap-4">
                      <div className="h-20 w-16 shrink-0 overflow-hidden bg-muted">
                        {p && <ProductPhoto product={p} variantId={line.variantId} />}
                      </div>
                      <div>
                        <p className="font-medium">{p?.name ?? line.productId}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {line.size} · {line.quantity} items
                        </p>
                      </div>
                    </div>
                  )
                )
              })}
              <Separator />
              <div className="flex justify-between font-medium">
                <span>Offer total</span>
                <span>{money(record.total)}</span>
              </div>
              {record.deliveryDeferred&&!record.orderId&&!record.placement?.finalizationAvailable&&["Ready to accept","Accepted"].includes(record.status)&&<OfferDeliveryCheckout record={record} onObserve={setDelivery}/>}
              <p className="text-sm">Current revision: {record.revision}</p>
              <div className="space-y-3">
                <p className="font-medium">Conversation</p>
                {messagesLoading && <p role="status">Loading conversation…</p>}
                {messageError && <Notice title="Conversation unavailable">{messageError}</Notice>}
                {!messagesLoading && !messageError && messages?.count === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
                {!messagesLoading && !messageError && (messages?.messages ?? []).map(item => <Card key={item.id} className="gap-0 bg-muted/50 py-0 shadow-none"><CardContent className="space-y-2 p-4 text-sm"><p>{item.author_type}{item.created_at ? ` · ${date(item.created_at)}` : ""}</p><p className="whitespace-pre-wrap break-words">{item.text}</p></CardContent></Card>)}
                {messages && <div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={demo.busy || messagesLoading || !messagePage} onClick={() => setMessagePage(page => page - 1)}>Previous messages</Button><span className="text-sm">{messages.count} messages · Page {messagePage + 1}</span><Button variant="outline" disabled={demo.busy || messagesLoading || messages.offset + messages.limit >= messages.count} onClick={() => setMessagePage(page => page + 1)}>More messages</Button></div>}
                <p className="font-medium">Revision history</p>
                {!record.history?.length && <p className="text-sm text-muted-foreground">No history available.</p>}
                {(record.history ?? []).slice(historyPage * 10, (historyPage + 1) * 10).map((entry, index) => <p key={`${historyPage}-${index}`} className="text-sm whitespace-pre-wrap break-words">{entry.action}{entry.revision ? ` · Revision ${entry.revision}` : ""}{entry.created_at ? ` · ${date(entry.created_at)}` : ""}{entry.message ? ` — ${entry.message}` : ""}</p>)}
                {!!record.history?.length && <div className="flex gap-2"><Button variant="outline" disabled={!historyPage} onClick={() => setHistoryPage(page => page - 1)}>Previous events</Button><Button variant="outline" disabled={(historyPage + 1) * 10 >= record.history.length} onClick={() => setHistoryPage(page => page + 1)}>More events</Button></div>}
              </div>
              {!!record.conversationActions?.length && <div className="space-y-3">
                <Label htmlFor={`negotiation-message-${record.id}`}>Message to your account team</Label>
                <Textarea id={`negotiation-message-${record.id}`} value={message} maxLength={4000} disabled={demo.busy} onChange={event => setMessage(event.target.value)} />
                {stale && <Notice title="Review the current revision">Your response has not been sent against this revision. Read the current terms and conversation, then acknowledge revision {record.revision}.</Notice>}
                <Button variant="outline" disabled={demo.busy} onClick={() => {setObservedRevision(record.revision); setError("")}}>I have reviewed revision {record.revision}</Button>
                <div className="flex flex-wrap gap-2">
                  {record.conversationActions.includes("sendNegotiationMessage") && <Button disabled={demo.busy || stale || !message.trim()} onClick={() => void respond("sendNegotiationMessage")}>Send message</Button>}
                  {record.conversationActions.includes("reviseNegotiation") && <Button variant="outline" disabled={demo.busy || stale || !message.trim()} onClick={() => void respond("reviseNegotiation")}>Request changes</Button>}
                  {record.conversationActions.includes("cancelNegotiation") && <Button variant="outline" disabled={demo.busy || stale} onClick={() => void respond("cancelNegotiation")}>Cancel request</Button>}
                </div>
              </div>}
              {notice && <p role="status">{notice}</p>}
              {error && <Notice title="Response not confirmed">{error}</Notice>}
              <Button variant="outline" disabled={demo.busy} onClick={() => {void demo.refreshCommercial().then(() => setConversationVersion(value => value + 1)).catch(failure => setError(failure instanceof Error ? failure.message : "Refresh failed"))}}>Refresh conversation</Button>
              {record.status === "Accepted"&&!record.orderId&&record.acceptance&&(deliveryReady||record.placement?.finalizationAvailable)&&<DraftPlacementPanel key={record.acceptance.id} record={record}/>}
              {record.status === "In review" ? (
                <Notice>
                  {record.negotiationStatus === "changes_requested" ? "Your requested changes are awaiting a revised offer from the merchant. You can continue the conversation. A new change request becomes available when the merchant publishes revised terms." : "This purchase is being reviewed. Its proposed terms will appear here."}
                </Notice>
              ) : record.status === "Accepted" ? (
                <Notice title={record.orderId ? "Order confirmed" : "Offer accepted"}>{record.orderId ? "Your order has been created. Payment collection is a separate step." : "The commercial terms have been accepted. No order has been placed yet."}</Notice>
              ) : record.status === "Declined" ? (
                <Notice>
                  This offer has been declined.
                </Notice>
              ) : record.status === "Withdrawn" ? (
                <Notice>This offer has been withdrawn by your account team. It is no longer available for acceptance.</Notice>
              ) : record.status === "Expired" ? (
                <Notice>This offer has expired. Contact your account team if you need a new offer.</Notice>
              ) : record.status === "Cancelled" ? (
                <Notice>This request or offer has been cancelled.</Notice>
              ) : (
                <Notice>
                  Accepting records your agreement to these terms. Order placement and any required approval are separate steps.
                </Notice>
              )}
            </div>
            <DialogFooter className="flex-wrap gap-2">
              {record.status === "Ready to accept" ? (
                <>
                  <Button
                    variant="outline"
                    disabled={demo.busy || stale || !record.allowedActions?.includes("decline")}
                    onClick={() => {
                      demo.updateRecord(record.id, "Declined")
                    }}
                  >
                    Decline offer
                  </Button>
                  <Button
                    disabled={demo.busy || stale || !deliveryReady || !record.allowedActions?.includes("accept")}
                    onClick={() => {
                      demo.updateRecord(record.id, "Accepted",delivery)
                    }}
                  >
                    Accept offer
                    <ArrowRight />
                  </Button>
                </>
              ) : record.status === "Accepted" ? (
                <>
                  <Button variant="outline" onClick={onClose}>
                    Close
                  </Button>
                  {record.orderId&&<Button
                    disabled={demo.busy}
                    onClick={() => {
                      demo.prepareOffer(record)
                      onClose()
                    }}
                  >
                    View order
                    <ArrowRight />
                  </Button>}
                </>
              ) : (
                <Button variant="outline" onClick={onClose}>
                  Close
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
