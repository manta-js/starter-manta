"use client"
import { useEffect, useRef, useState } from "react"
import { useDemo } from "@/lib/demo-store"
import { documentPending, type CompanyDocument, type CompanyDocumentPage, type LineSheetAttempt } from "@/lib/company-documents"
import { date } from "@/lib/data"
import { Button } from "./ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table"
import { Progress } from "./ui/progress"
import { Notice, Status } from "./shared"

export function CompanyDocuments() {
  const demo = useDemo()
  const capability = demo.extensions.documents
  const canRead = demo.business && capability?.installed === true && capability.read
  const canGenerate = canRead && capability?.canInitiate === true
  const [open, setOpen] = useState(false)
  const [offset, setOffset] = useState(0)
  const [listVersion, setListVersion] = useState(0)
  const [listing, setListing] = useState<{key:string; page:CompanyDocumentPage} | null>(null)
  const [listingFailure, setListingFailure] = useState<{key:string; message:string} | null>(null)
  const [attempt, setAttempt] = useState<LineSheetAttempt | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState("")
  const [activeId, setActiveId] = useState("")
  const [activeDocument, setActiveDocument] = useState<CompanyDocument | null>(null)
  const [documentError, setDocumentError] = useState("")
  const [selectionVersion, setSelectionVersion] = useState(0)
  const methods = useRef({list:demo.readCompanyDocuments,read:demo.readCompanyDocument,generate:demo.generateLineSheet})
  useEffect(() => {methods.current = {list:demo.readCompanyDocuments,read:demo.readCompanyDocument,generate:demo.generateLineSheet}}, [demo.readCompanyDocuments,demo.readCompanyDocument,demo.generateLineSheet])
  const listKey = `${demo.scope}:${offset}:${listVersion}`
  const page = listing?.key === listKey ? listing.page : null
  const listError = listingFailure?.key === listKey ? listingFailure.message : ""
  const storageKey = `manta_company_documents_${demo.scope}`
  const selected = activeDocument?.id === activeId ? activeDocument : null
  const downloadHref = (id: string) => `/api/company-documents/${encodeURIComponent(id)}/download`
  const saveAttempt = (value: LineSheetAttempt | null) => {
    try { if (value) sessionStorage.setItem(storageKey,JSON.stringify(value)); else sessionStorage.removeItem(storageKey) } catch { /* The in-memory key still protects retries in this view. */ }
  }
  const restoreAttempt = (): LineSheetAttempt | null => {
    try {
      const value = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as LineSheetAttempt | null
      if (!value || !["pdf","xlsx"].includes(value.format) || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value.key)) return null
      setAttempt(value)
      if (value.documentId) setActiveId(value.documentId)
      else setRequestError("A previous export request has no confirmed response. Retry that request to retrieve its result.")
      return value
    } catch { return null }
  }
  useEffect(() => {
    if (!open || !canRead) return
    let active = true
    void methods.current.list(offset).then(result => {if (active) setListing({key:listKey,page:result})}).catch(failure => {if (active) setListingFailure({key:listKey,message:failure instanceof Error ? failure.message : "Document history is unavailable"})})
    return () => {active = false}
  }, [open,canRead,offset,listKey])
  useEffect(() => {
    if (!open || !canRead || !activeId) return
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async () => {
      try {
        const document = await methods.current.read(activeId)
        if (!active) return
        setActiveDocument(document); setDocumentError("")
        if (documentPending(document.status)) timer = setTimeout(() => {void read()},2000)
        else {
          setListVersion(value => value + 1)
          try {
            const previous = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as LineSheetAttempt | null
            if (previous?.documentId === document.id) sessionStorage.removeItem(storageKey)
          } catch { /* Only the persisted retry pointer is being cleaned. */ }
          setAttempt(previous => previous?.documentId === document.id ? null : previous)
        }
      } catch (failure) { if (active) setDocumentError(failure instanceof Error ? failure.message : "Document status is unavailable") }
    }
    void read()
    return () => {active = false; if (timer) clearTimeout(timer)}
  }, [open,canRead,activeId,selectionVersion,storageKey])
  const generate = async (value: LineSheetAttempt) => {
    setOpen(true); setSubmitting(true); setRequestError(""); setAttempt(value); saveAttempt(value)
    try {
      const document = await methods.current.generate(value.format,value.key)
      const confirmed = {...value,documentId:document.id}
      setAttempt(confirmed); saveAttempt(confirmed)
      setActiveDocument(document); setActiveId(document.id); setDocumentError("")
      setSelectionVersion(version => version + 1); setListVersion(version => version + 1); setOffset(0)
    } catch (failure) { setRequestError(failure instanceof Error ? failure.message : "The export request could not be confirmed. Retry with the same request key.") }
    finally { setSubmitting(false) }
  }
  const start = (format: "pdf" | "xlsx") => {
    const pending = attempt ?? restoreAttempt()
    setOpen(true)
    if (pending && !pending.documentId) {
      setAttempt(pending)
      setRequestError("Resolve the previous request with Retry request before creating another export.")
      return
    }
    void generate({format,key:crypto.randomUUID()})
  }
  if (!canRead) return null
  return <>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => {restoreAttempt();setOpen(true);setListVersion(value => value + 1)}}>Company documents</Button>
      {canGenerate && <>
        <Button variant="outline" disabled={demo.busy || submitting} onClick={() => start("pdf")}>Export PDF</Button>
        <Button variant="outline" disabled={demo.busy || submitting} onClick={() => start("xlsx")}>Export Excel</Button>
      </>}
    </div>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Company documents</DialogTitle>
          <DialogDescription>{demo.company?.name} · Catalogue exports use your Company prices and catalogue context.</DialogDescription>
        </DialogHeader>
        {!canGenerate && <Notice>New catalogue exports are disabled. Existing documents remain available.</Notice>}
        {canGenerate && <div className="flex flex-wrap gap-2">
          <Button disabled={demo.busy || submitting} onClick={() => start("pdf")}>Export catalogue PDF</Button>
          <Button variant="outline" disabled={demo.busy || submitting} onClick={() => start("xlsx")}>Export catalogue Excel</Button>
        </div>}
        {submitting && <p role="status">Submitting catalogue export…</p>}
        {requestError && <Notice title="Export request not confirmed">{requestError}</Notice>}
        {canGenerate && attempt && !attempt.documentId && !submitting && <Button variant="outline" disabled={demo.busy} onClick={() => void generate(attempt)}>Retry request ({attempt.format.toUpperCase()})</Button>}
        {activeId && <Card className="shadow-none">
          <CardHeader><CardTitle className="break-all text-base">{selected?.filename ?? activeId}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {!selected && !documentError && <p role="status">Loading document status…</p>}
            {selected && <>
              <Status>{selected.status}</Status>
              {(selected.requested_at || selected.created_at) && <p className="text-sm">Requested: {date((selected.requested_at || selected.created_at)!)}</p>}
              {selected.progress && <div className="space-y-2">
                <p className="text-sm">{selected.progress.phase ?? "Generation"} · {selected.progress.completed}{selected.progress.total === undefined ? " completed" : ` / ${selected.progress.total}`}</p>
                {Number(selected.progress.total) > 0 && <Progress aria-label="Document generation progress" value={Math.max(0,Math.min(100,selected.progress.completed / Number(selected.progress.total) * 100))} />}
              </div>}
              {selected.status === "failed" && <Notice title="Generation failed">{selected.error_code ?? "The generation failed. Contact your account team or create a new catalogue export."}</Notice>}
              {selected.status === "cancelled" && <Notice>This generation was cancelled.</Notice>}
              {selected.status === "ready" && <form method="post" action={downloadHref(selected.id)}><input type="hidden" name="scope" value={demo.scope}/><Button type="submit">Download {selected.format.toUpperCase()}</Button></form>}
              {documentPending(selected.status) && <p className="text-sm text-muted-foreground">Generation is in progress. This view checks the recorded status automatically.</p>}
            </>}
            {documentError && <Notice title="Status unavailable">{documentError}</Notice>}
            <Button variant="outline" disabled={submitting} onClick={() => setSelectionVersion(value => value + 1)}>Refresh document status</Button>
          </CardContent>
        </Card>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-medium">Document history</p>
          <Button variant="outline" onClick={() => setListVersion(value => value + 1)}>Refresh documents</Button>
        </div>
        {!page && !listError && <p role="status">Loading documents…</p>}
        {listError && <Notice title="Document history unavailable">{listError}</Notice>}
        {page && <>
          {page.documents.length ? <Table>
            <TableHeader><TableRow><TableHead>Document</TableHead><TableHead>Status</TableHead><TableHead className="hidden sm:table-cell">Requested</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>{page.documents.map(document => <TableRow key={document.id}>
              <TableCell className="max-w-60 whitespace-normal"><p className="break-all font-medium">{document.filename}</p><p className="text-xs text-muted-foreground">{document.format.toUpperCase()}</p></TableCell>
              <TableCell><Status>{document.status}</Status></TableCell>
              <TableCell className="hidden sm:table-cell">{document.requested_at || document.created_at ? date((document.requested_at || document.created_at)!) : "Unavailable"}</TableCell>
              <TableCell><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => {setActiveId(document.id);setActiveDocument(document);setDocumentError("");setSelectionVersion(value => value + 1)}}>View status</Button>{document.status === "ready" && <form method="post" action={downloadHref(document.id)}><input type="hidden" name="scope" value={demo.scope}/><Button type="submit" variant="outline" size="sm">Download</Button></form>}</div></TableCell>
            </TableRow>)}</TableBody>
          </Table> : <p className="text-sm text-muted-foreground">No documents on this page.</p>}
          <div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0,offset - page.limit))}>Previous documents</Button><span className="text-sm">{page.count} documents · Page {Math.floor(page.offset / page.limit) + 1}</span><Button variant="outline" disabled={page.offset + page.limit >= page.count} onClick={() => setOffset(page.offset + page.limit)}>More documents</Button></div>
        </>}
      </DialogContent>
    </Dialog>
  </>
}
