"use client"
import {useEffect,useRef,useState} from "react"
import {useDemo} from "@/lib/demo-store"
import {documentPending,orderDocumentSourceLabel,type CompanyDocument,type CompanyDocumentPage} from "@/lib/company-documents"
import {date} from "@/lib/data"
import {Button} from "./ui/button"
import {Card,CardContent,CardHeader,CardTitle,CardDescription} from "./ui/card"
import {Table,TableBody,TableCell,TableHead,TableHeader,TableRow} from "./ui/table"
import {Progress} from "./ui/progress"
import {Notice,Status} from "./shared"
export function OrderDocumentsPanel({orderId}:{orderId:string}){
 const demo=useDemo(),enabled=demo.business&&demo.extensions.documents?.installed===true&&demo.extensions.documents.read
 const [offset,setOffset]=useState(0),[version,setVersion]=useState(0),[activeId,setActiveId]=useState("")
 const [listing,setListing]=useState<{key:string;page:CompanyDocumentPage}|null>(null),[failure,setFailure]=useState<{key:string;message:string}|null>(null)
 const [selected,setSelected]=useState<CompanyDocument|null>(null),[selectedError,setSelectedError]=useState("")
 const methods=useRef({list:demo.readOrderDocuments,read:demo.readOrderDocument})
 useEffect(()=>{methods.current={list:demo.readOrderDocuments,read:demo.readOrderDocument}},[demo.readOrderDocuments,demo.readOrderDocument])
 const key=`${demo.scope}:${orderId}:${offset}:${version}`,page=listing?.key===key?listing.page:null,error=failure?.key===key?failure.message:""
 const href=(documentId:string)=>`/api/company-documents/${encodeURIComponent(documentId)}/download?company_id=${encodeURIComponent(demo.scope)}&order_id=${encodeURIComponent(orderId)}`
 useEffect(()=>{
  if(!enabled)return
  let active=true,timer:ReturnType<typeof setTimeout>|undefined
  const read=async()=>{try{const result=await methods.current.list(orderId,offset);if(!active)return;setListing({key,page:result});setFailure(null);if(result.documents.some(document=>documentPending(document.status)))timer=setTimeout(()=>{void read()},2000)}catch(e){if(active)setFailure({key,message:e instanceof Error?e.message:"Order documents unavailable"})}}
  void read();return()=>{active=false;if(timer)clearTimeout(timer)}
 },[enabled,orderId,offset,key])
 useEffect(()=>{
  if(!enabled||!activeId)return
  let active=true,timer:ReturnType<typeof setTimeout>|undefined
  const read=async()=>{try{const document=await methods.current.read(orderId,activeId);if(!active)return;setSelected(document);setSelectedError("");if(documentPending(document.status))timer=setTimeout(()=>{void read()},2000)}catch(e){if(active)setSelectedError(e instanceof Error?e.message:"Document status unavailable")}}
  void read();return()=>{active=false;if(timer)clearTimeout(timer)}
 },[enabled,orderId,activeId,version])
 if(!enabled)return null
 const current=selected?.id===activeId?selected:null
 return <Card className="shadow-none" data-testid="order-documents">
  <CardHeader><CardTitle>Order documents</CardTitle><CardDescription>Packing slips shared by your account team for this order.</CardDescription></CardHeader>
  <CardContent className="space-y-4">
   <Button variant="outline" onClick={()=>setVersion(value=>value+1)}>Refresh order documents</Button>
   {error&&<Notice title="Order documents unavailable">{error}</Notice>}
   {!page&&!error&&<p role="status">Loading order documents…</p>}
   {page&&<>
    {page.documents.length?<Table><TableHeader><TableRow><TableHead>Document</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader><TableBody>{page.documents.map(document=><TableRow key={document.id}>
     <TableCell className="max-w-60 whitespace-normal"><p className="break-all font-medium">{document.filename}</p><p className="text-xs text-muted-foreground">{orderDocumentSourceLabel(document.source_status)}</p></TableCell>
     <TableCell><Status>{document.status}</Status></TableCell>
     <TableCell><Button variant="outline" size="sm" onClick={()=>{setActiveId(document.id);setSelected(document);setSelectedError("")}}>View document</Button></TableCell>
    </TableRow>)}</TableBody></Table>:<p className="text-sm text-muted-foreground">No documents shared for this order.</p>}
    <div className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-page.limit))}>Previous order documents</Button><span className="text-sm">{page.count} documents · Page {Math.floor(page.offset/page.limit)+1}</span><Button variant="outline" disabled={page.offset+page.limit>=page.count} onClick={()=>setOffset(page.offset+page.limit)}>More order documents</Button></div>
   </>}
   {activeId&&<div className="space-y-3 border-t pt-4">
    {current?<>
     <p className="break-all font-medium">{current.filename}</p><Status>{current.status}</Status>
     <p className="text-sm">{orderDocumentSourceLabel(current.source_status)}</p>
     {(current.requested_at||current.created_at)&&<p className="text-sm">Requested: {date((current.requested_at||current.created_at)!)}</p>}
     {current.progress&&<div className="space-y-2"><p className="text-sm">{current.progress.phase??"Generation"} · {current.progress.completed}{current.progress.total===undefined?" completed":` / ${current.progress.total}`}</p>{Number(current.progress.total)>0&&<Progress aria-label="Order document generation progress" value={Math.max(0,Math.min(100,current.progress.completed/Number(current.progress.total)*100))}/>}</div>}
     {current.status==="failed"&&<Notice title="Generation failed">{current.error_code??"Contact your account team about this document."}</Notice>}
     {current.status==="cancelled"&&<Notice>This document generation was cancelled.</Notice>}
     {current.status==="ready"&&<Button asChild><a href={href(current.id)} target="_blank" rel="noopener" download>Download PDF</a></Button>}
    </>:!selectedError&&<p role="status">Loading document status…</p>}
    {selectedError&&<Notice title="Document status unavailable">{selectedError}</Notice>}
   </div>}
  </CardContent>
 </Card>
}
