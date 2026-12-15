"use client"
import {useEffect,useRef,useState} from "react"
import Link from "next/link"
import {toast} from "sonner"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {Label} from "@/components/ui/label"
import {Checkbox} from "@/components/ui/checkbox"
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from "@/components/ui/card"
import {Table,TableHeader,TableBody,TableHead,TableRow,TableCell} from "@/components/ui/table"
import {Heart} from "lucide-react"
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from "@/components/ui/select"
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog"
import {EmptyPanel,PageHeader,Quantity} from "./shared"
import {PersonalWishlists} from "./personal-wishlists"

type Item={id:string;variant_id:string;quantity:number}
type SavedList={id:string;title:string;scope:"personal"|"company"|"template";items?:Item[];updated_at?:string}
function useListUsage(){
 const demo=useDemo(),settings=demo.extensions.listSettings
 const enabled=demo.signedIn&&demo.extensions.lists?.read===true&&settings?.enabled===true&&(demo.business||demo.mode!=="b2b")
 const owned=enabled&&(demo.business?settings?.company_enabled:settings?.personal_enabled)===true,templates=enabled&&demo.business&&settings?.templates_enabled===true
 return {enabled:owned||templates,owned,templates}
}
function problem(error:unknown){return error instanceof Error?error.message:"The list operation could not be confirmed. Refresh before trying again."}

export function ListsPage({id,templatesPage=false}:{id?:string;templatesPage?:boolean}){
 const demo=useDemo(),usage=useListUsage(),api=useRef(demo.listAction)
 useEffect(()=>{api.current=demo.listAction},[demo.listAction])
 const [offset,setOffset]=useState(0),[epoch,setEpoch]=useState(0)
 const [rows,setRows]=useState<SavedList[]>([]),[list,setList]=useState<SavedList|null>(null),[count,setCount]=useState(0)
 const [loading,setLoading]=useState(true),[pending,setPending]=useState(false),[error,setError]=useState("")
 const [title,setTitle]=useState(""),[copyTitle,setCopyTitle]=useState(""),[variantId,setVariantId]=useState(""),[quantity,setQuantity]=useState(1)
 const [selected,setSelected]=useState<string[]>([]),[deleting,setDeleting]=useState(false)
 const type=templatesPage?"templates":"owned"
 const base=templatesPage?"/product-lists":demo.business?"/lists":"/wishlist"
 const ownedBase=demo.business?"/lists":"/wishlist"
 const permitted=templatesPage?usage.templates:usage.owned
 const variants=demo.products.flatMap(product=>(product.variants??[]).map(variant=>({id:variant.id,title:`${product.name} · ${variant.size||variant.sku||variant.id}`,productId:product.id,multiple:variant.quantityMultiple??1})))
 useEffect(()=>{
  let canceled=false
  if(!permitted)return
  const frame=window.requestAnimationFrame(()=>{
  setLoading(true);setError("");setList(null);setRows([]);setSelected([])
  api.current(id?"detail":type==="templates"?"templates":"index",id?{listId:id}:{offset}).then(value=>{
   if(canceled)return
   if(id){const row=value.list as SavedList;if(!row?.id||!Array.isArray(row.items))throw new Error("Incomplete list response");setList(row);setTitle(row.title);setCopyTitle(`${row.title} copy`.slice(0,200))}
   else{if(!Array.isArray(value.lists)||!Number.isSafeInteger(value.count)||Number(value.count)<0)throw new Error("Incomplete list page");setRows(value.lists as SavedList[]);setCount(Number(value.count))}
  }).catch(failure=>{if(!canceled)setError(problem(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;window.cancelAnimationFrame(frame)}
 },[demo.scope,id,type,offset,epoch,permitted])
 const act=async(operation:()=>Promise<void>)=>{if(pending)return;setPending(true);setError("");try{await operation()}catch(failure){setError(problem(failure))}finally{setPending(false)}}
 const refresh=()=>setEpoch(value=>value+1)
 const pageClassName=demo.business?"space-y-6":"page-width space-y-6 py-10 sm:py-12"
 if(!permitted)return <div className={pageClassName}><EmptyPanel title="Saved lists are unavailable." description="Sign in to a workspace with Lists enabled." /></div>
 if(!demo.business&&!templatesPage)return <div className={pageClassName} data-testid="personal-wishlists"><PageHeader eyebrow="Your account" title={list?.title||"Wishlist"} description="Keep your favourites together. Choose a wishlist and pick up where you left off."/>{error&&<div role="alert" className="rounded-lg border p-4 text-sm">{error}<Button variant="link" onClick={refresh}>Try again</Button></div>}{loading?<p role="status" className="text-sm text-muted-foreground">Loading your wishlist…</p>:(id&&!list)||(error&&!list&&!rows.length)?null:<PersonalWishlists list={list} rows={rows} pending={pending} error={error} act={act} refresh={refresh}/>}{!id&&!loading&&!error&&count>20&&<div className="flex items-center justify-between gap-3 text-sm"><span>{count} wishlists</span><div className="flex gap-2"><Button variant="outline" disabled={offset===0||pending} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous</Button><Button variant="outline" disabled={offset+20>=count||pending} onClick={()=>setOffset(value=>value+20)}>Next</Button></div></div>}</div>
 const editable=!!list&&list.scope!=="template"&&usage.owned
 const add=async(itemIds?:string[])=>{if(!list)return;await demo.addListToCart(list.id,itemIds)}
 return <div className={pageClassName} data-testid="saved-lists">
  <PageHeader eyebrow={demo.business?"Company purchasing":"Your account"} title={list?.title||(templatesPage?"Product lists":demo.business?"Company lists":"Wishlist")} description="Save native product variants and quantities. Prices, stock and purchase rules are checked again when adding to your current cart." />
  {error&&<div role="alert" className="rounded-lg border p-4 text-sm">{error}<Button variant="link" onClick={refresh}>Refresh</Button></div>}
  {loading?<p role="status" className="text-sm text-muted-foreground">Loading lists…</p>:id&&!list?null:!id?<>
   <div className="flex flex-wrap items-center justify-between gap-4">
    <p className="text-sm text-muted-foreground">{templatesPage?"Ready-to-order selections prepared by the merchant.":demo.business?"Saved selections shared with your company.":"Your personal saved products."}</p>
    {usage.owned&&type!=="templates"&&<form className="flex gap-2" onSubmit={event=>{event.preventDefault();void act(async()=>{const value=await demo.listAction("create",{title});const created=value.list as SavedList;if(!created?.id)throw new Error("List creation could not be confirmed. Refresh before trying again.");demo.go(demo.href(`${ownedBase}/${created.id}`))})}}><Input aria-label="New list title" placeholder="New list title" value={title} onChange={event=>setTitle(event.target.value)} maxLength={200} required/><Button disabled={pending||!title.trim()}>Create list</Button></form>}
   </div>
   <Card><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead></TableRow></TableHeader><TableBody>{rows.map(row=><TableRow key={row.id}><TableCell><Link className="font-medium hover:underline" href={demo.href(`${base}/${row.id}`)}>{row.title}</Link></TableCell><TableCell>{row.scope==="template"?"Product list":row.scope==="company"?"Company list":"Wishlist"}</TableCell></TableRow>)}</TableBody></Table>{!rows.length&&<p className="p-6 text-sm text-muted-foreground">{type==="templates"?"No published product lists.":"No lists yet. Create your first reusable selection."}</p>}</CardContent></Card>
   <div className="flex items-center justify-between text-sm"><span>{count} lists</span><div className="flex gap-2"><Button variant="outline" disabled={offset===0||loading} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous</Button><Button variant="outline" disabled={offset+20>=count||loading} onClick={()=>setOffset(value=>value+20)}>Next</Button></div></div>
  </>:list&&<>
   <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>demo.go(demo.href(base))}>Back to lists</Button><Button disabled={pending||demo.busy||demo.cartLocked||!list.items?.length} onClick={()=>void act(()=>add())}>Add all to cart</Button><Button variant="outline" disabled={pending||demo.busy||demo.cartLocked||!selected.length} onClick={()=>void act(()=>add(selected))}>Add selected ({selected.length})</Button>{editable&&<Button variant="outline" onClick={()=>setDeleting(true)}>Delete list</Button>}</div>
   {editable&&<form className="flex max-w-xl gap-2" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.listAction("rename",{listId:list.id,title});refresh()})}}><Input aria-label="List title" required maxLength={200} value={title} onChange={event=>setTitle(event.target.value)}/><Button variant="outline" disabled={pending||!title.trim()}>Save name</Button></form>}
   <Card><CardHeader><CardTitle>Products</CardTitle><CardDescription>{list.scope==="template"?"This product list is read-only. Add it directly to your cart or save an independent copy.":"Each line records one variant and its requested quantity."}</CardDescription></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead className="w-12"><Checkbox aria-label="Select up to 100 lines" checked={!!list.items?.length&&selected.length===list.items.length} onCheckedChange={checked=>setSelected(checked?(list.items??[]).slice(0,100).map(item=>item.id):[])}/></TableHead><TableHead>Product variant</TableHead><TableHead>Quantity</TableHead>{editable&&<TableHead/>}</TableRow></TableHeader><TableBody>{list.items?.map(item=>{const variant=variants.find(row=>row.id===item.variant_id);return <TableRow key={item.id}><TableCell><Checkbox aria-label={`Select ${variant?.title||"unavailable variant"}`} checked={selected.includes(item.id)} disabled={pending||(!selected.includes(item.id)&&selected.length>=100)} onCheckedChange={checked=>setSelected(previous=>checked?[...previous,item.id]:previous.filter(value=>value!==item.id))}/></TableCell><TableCell>{variant?<Link className="hover:underline" href={demo.href(`/products/${variant.productId}`)}>{variant.title}</Link>:<span className="text-muted-foreground">Variant unavailable in this catalogue</span>}</TableCell><TableCell>{editable?<Quantity quantity={item.quantity} min={variant?.multiple??1} step={variant?.multiple??1} max={10000} label={variant?.title||"unavailable variant"} disabled={pending||!variant} onChange={value=>void act(async()=>{await demo.listAction("updateItem",{listId:list.id,itemId:item.id,quantity:value});refresh()})}/>
:item.quantity}</TableCell>{editable&&<TableCell><Button size="sm" variant="ghost" disabled={pending} onClick={()=>void act(async()=>{await demo.listAction("removeItem",{listId:list.id,itemId:item.id});refresh()})}>Remove</Button></TableCell>}</TableRow>})}</TableBody></Table>{!list.items?.length&&<p className="p-6 text-sm text-muted-foreground">No products in this list.</p>}</CardContent></Card>
   {editable&&<Card><CardHeader><CardTitle>Add a product variant</CardTitle></CardHeader><CardContent><form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.listAction("addItem",{listId:list.id,variantId,quantity});setVariantId("");refresh()})}}><div className="min-w-60 flex-1 space-y-2"><Label>Variant</Label><Select value={variantId} onValueChange={value=>{setVariantId(value);setQuantity(variants.find(variant=>variant.id===value)?.multiple??1)}}><SelectTrigger aria-label="Product variant"><SelectValue placeholder="Choose a product variant"/></SelectTrigger><SelectContent>{variants.filter(variant=>!list.items?.some(item=>item.variant_id===variant.id)).map(variant=><SelectItem key={variant.id} value={variant.id}>{variant.title}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="list-quantity">Quantity</Label><Quantity label="new list item" quantity={quantity} min={variants.find(v=>v.id===variantId)?.multiple??1} step={variants.find(v=>v.id===variantId)?.multiple??1} max={10000} disabled={pending||!variantId} onChange={setQuantity}/></div><Button disabled={pending||!variantId}>Add variant</Button></form></CardContent></Card>}
   {usage.owned&&<Card><CardHeader><CardTitle>Save an independent copy</CardTitle></CardHeader><CardContent><form className="flex max-w-xl gap-2" onSubmit={event=>{event.preventDefault();void act(async()=>{const value=await demo.listAction("copy",{listId:list.id,title:copyTitle});const copied=value.list as SavedList;if(!copied?.id)throw new Error("Copy could not be confirmed. Refresh before trying again.");demo.go(demo.href(`${ownedBase}/${copied.id}`))})}}><Input aria-label="Copy title" value={copyTitle} required maxLength={200} onChange={event=>setCopyTitle(event.target.value)}/><Button variant="outline" disabled={pending||!copyTitle.trim()}>Save copy</Button></form></CardContent></Card>}
   <Dialog open={deleting} onOpenChange={setDeleting}><DialogContent><DialogHeader><DialogTitle>Delete this list?</DialogTitle><DialogDescription>The saved selection will be removed. Products and existing carts remain available.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setDeleting(false)}>Cancel</Button><Button disabled={pending} onClick={()=>void act(async()=>{await demo.listAction("delete",{listId:list.id});demo.go(demo.href(base))})}>Delete list</Button></DialogFooter></DialogContent></Dialog>
  </>}
 </div>
}

export function SaveToList({variantId,quantity}:{variantId:string;quantity:number}){
 const demo=useDemo(),usage=useListUsage(),api=useRef(demo.listAction)
 useEffect(()=>{api.current=demo.listAction},[demo.listAction])
 const personal=!demo.business,actorId=demo.customer?.id??"",contextKey=`${actorId}:${demo.scope}`
 const product=demo.products.find(product=>product.variants?.some(variant=>variant.id===variantId))
 const variant=product?.variants?.find(variant=>variant.id===variantId)
 const [open,setOpen]=useState(false),[rows,setRows]=useState<SavedList[]>([]),[offset,setOffset]=useState(0),[count,setCount]=useState(0),[selected,setSelected]=useState("new"),[title,setTitle]=useState("")
 const [loadedContext,setLoadedContext]=useState("")
 const [selectedTitle,setSelectedTitle]=useState("")
 const lastContext=useRef("")
 const [confirmation,setConfirmation]=useState<{actor:string;scope:string;variant:string;title:string}|null>(null)
 const [loading,setLoading]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState("")
 const feedbackKey=personal&&actorId?`manta:wishlist-feedback:${actorId}:${variantId}`:""
 const preferredKey=personal&&actorId?`manta:wishlist-preference:${actorId}`:""
 const ready=loadedContext===contextKey&&!loading
 const visibleRows=loadedContext===contextKey?rows:[]
 const savedHere=confirmation?.actor===actorId&&confirmation.scope===demo.scope&&confirmation.variant===variantId
 useEffect(()=>{
  let canceled=false
  if(!feedbackKey||!usage.owned)return
  let previous:{listId?:string}|null=null
  try{previous=JSON.parse(sessionStorage.getItem(feedbackKey)||"null")}catch{/* Storage is only a display hint, never permission. */}
  if(!previous?.listId)return
  api.current("detail",{listId:previous.listId}).then(value=>{
   if(canceled)return
   const list=value.list as SavedList
   if(list?.scope==="personal"&&list.items?.some(item=>item.variant_id===variantId))setConfirmation({actor:actorId,scope:"personal",variant:variantId,title:list.title})
   else try{sessionStorage.removeItem(feedbackKey)}catch{/* Optional feedback. */}
  }).catch(()=>{if(!canceled){setConfirmation(null);try{sessionStorage.removeItem(feedbackKey)}catch{/* Optional feedback. */}}})
  return()=>{canceled=true}
 },[feedbackKey,usage.owned,actorId,variantId])
 useEffect(()=>{
  let canceled=false
  if(!open||!usage.owned)return
  const frame=window.requestAnimationFrame(()=>{
   setLoading(true);setError("");setLoadedContext("")
   if(lastContext.current!==contextKey){setSelected("new");setSelectedTitle("");lastContext.current=contextKey}
   api.current("index",{offset}).then(value=>{
    if(canceled)return
    if(!Array.isArray(value.lists)||!Number.isSafeInteger(value.count))throw new Error("Incomplete list page")
    const next=value.lists as SavedList[]
    setRows(next);setCount(Number(value.count));setLoadedContext(contextKey)
    if(personal&&offset===0){
     let preferred=""
     try{preferred=preferredKey?sessionStorage.getItem(preferredKey)||"":""}catch{/* Optional preference. */}
     const destination=next.find(row=>row.id===preferred)??next[0]
     if(destination){setSelected(destination.id);setSelectedTitle(destination.title)}
    }
   }).catch(failure=>{if(!canceled)setError(problem(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;window.cancelAnimationFrame(frame)}
 },[open,contextKey,offset,usage.owned,personal,preferredKey])
 if(!usage.owned||!variantId)return null
 return <Dialog open={open} onOpenChange={value=>{if(!pending)setOpen(value)}}>
  <Button variant="outline" size={demo.business?"default":"icon"} aria-label={demo.business?"Save to list":savedHere?`Saved to ${confirmation.title}`:"Add to wishlist"} title={personal&&savedHere?`Saved to ${confirmation.title}`:undefined} disabled={demo.busy} onClick={()=>{setOpen(true);setOffset(0);setSelected("new");setSelectedTitle("");setTitle("");setLoadedContext("");setError("")}}>{personal&&<Heart className={`size-4${savedHere?" fill-current":""}`}/>} {!personal?"Save to list":null}</Button>
  <DialogContent><DialogHeader><DialogTitle>{personal?"Save to wishlist":"Save this variant"}</DialogTitle><DialogDescription>{personal?`${product?.name??"Your selection"}${variant?.size?` · ${variant.size}`:""} · ${quantity} ${quantity===1?"item":"items"}`:`${quantity} units · ${demo.company?.name}. Lists do not reserve stock or freeze prices.`}</DialogDescription></DialogHeader>
   <form className="space-y-4" onSubmit={async event=>{
    event.preventDefault();if(pending||!ready)return
    setPending(true);setError("")
    try{
     let listId=selected,destination=visibleRows.find(row=>row.id===selected)?.title??selectedTitle
     if(selected==="new"){
      const value=await demo.listAction("create",{title});const created=value.list as SavedList
      if(!created?.id)throw new Error("Your saved selection could not be confirmed. Refresh before trying again.")
      listId=created.id;destination=created.title;setRows(previous=>[created,...previous]);setSelected(created.id);setSelectedTitle(created.title)
     }
     await demo.listAction("addItem",{listId,variantId,quantity})
     if(personal){
      setConfirmation({actor:actorId,scope:demo.scope,variant:variantId,title:destination})
      try{if(feedbackKey)sessionStorage.setItem(feedbackKey,JSON.stringify({listId}));if(preferredKey)sessionStorage.setItem(preferredKey,listId)}catch{/* Saving does not require browser storage. */}
     }
     setOpen(false);toast.success(`Saved to “${destination}”.`)
    }catch(failure){setError(problem(failure))}finally{setPending(false)}
   }}>
    {error&&<div role="alert" className="space-y-2 text-sm"><p>{error}</p>{personal&&selected!=="new"&&<Link className="underline" href={`/wishlist/${encodeURIComponent(selected)}`}>Open wishlist</Link>}</div>}
    <div className="space-y-2"><Label>{personal?"Wishlist":"Destination list"}</Label><Select value={selected} onValueChange={value=>{setSelected(value);setSelectedTitle(visibleRows.find(row=>row.id===value)?.title??"")}} disabled={pending||!ready}><SelectTrigger aria-label={personal?"Wishlist":"Destination list"}><SelectValue>{!ready?"Loading…":undefined}</SelectValue></SelectTrigger><SelectContent><SelectItem value="new">{personal?"Create a wishlist":"Create a new list"}</SelectItem>{ready&&selected!=="new"&&selectedTitle&&!visibleRows.some(row=>row.id===selected)&&<SelectItem value={selected}>{selectedTitle}</SelectItem>}{visibleRows.map(row=><SelectItem key={row.id} value={row.id}>{row.title}</SelectItem>)}</SelectContent></Select></div>
    {selected==="new"&&<div className="space-y-2"><Label htmlFor="saved-list-title">{personal?"Wishlist name":"List title"}</Label><Input id="saved-list-title" required value={title} maxLength={200} disabled={pending||!ready} onChange={event=>setTitle(event.target.value)}/></div>}
    {!ready&&!error&&<p role="status" className="text-sm text-muted-foreground">{personal?"Loading your wishlists…":"Loading company lists…"}</p>}
    {count>20&&<div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={pending||loading||!offset} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous lists</Button><Button type="button" size="sm" variant="outline" disabled={pending||loading||offset+20>=count} onClick={()=>setOffset(value=>value+20)}>Next lists</Button></div>}
    <DialogFooter><Button type="button" variant="outline" disabled={pending} onClick={()=>setOpen(false)}>Cancel</Button><Button disabled={pending||!ready||(selected==="new"&&!title.trim())}>{pending?"Saving…":personal?"Save to wishlist":"Save variant"}</Button></DialogFooter>
   </form>
  </DialogContent>
 </Dialog>
}
