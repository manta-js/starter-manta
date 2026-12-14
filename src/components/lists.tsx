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
import {Tabs,TabsList,TabsTrigger} from "@/components/ui/tabs"
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from "@/components/ui/select"
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog"
import {EmptyPanel,PageHeader} from "./shared"

type Item={id:string;variant_id:string;quantity:number}
type SavedList={id:string;title:string;scope:"personal"|"company"|"template";items?:Item[];updated_at?:string}
function useListUsage(){
 const demo=useDemo(),settings=demo.extensions.listSettings
 const enabled=demo.signedIn&&demo.extensions.lists?.read===true&&settings?.enabled===true&&(demo.business||demo.mode!=="b2b")
 const owned=enabled&&(demo.business?settings?.company_enabled:settings?.personal_enabled)===true,templates=enabled&&settings?.templates_enabled===true
 return {enabled:owned||templates,owned,templates}
}
function problem(error:unknown){return error instanceof Error?error.message:"The list operation could not be confirmed. Refresh before trying again."}

export function ListsPage({id}:{id?:string}){
 const demo=useDemo(),usage=useListUsage(),api=useRef(demo.listAction)
 useEffect(()=>{api.current=demo.listAction},[demo.listAction])
 const [kind,setKind]=useState("owned"),[offset,setOffset]=useState(0),[epoch,setEpoch]=useState(0)
 const [rows,setRows]=useState<SavedList[]>([]),[list,setList]=useState<SavedList|null>(null),[count,setCount]=useState(0)
 const [loading,setLoading]=useState(true),[pending,setPending]=useState(false),[error,setError]=useState("")
 const [title,setTitle]=useState(""),[copyTitle,setCopyTitle]=useState(""),[variantId,setVariantId]=useState(""),[quantity,setQuantity]=useState(1)
 const [selected,setSelected]=useState<string[]>([]),[deleting,setDeleting]=useState(false)
 const type=usage.owned&&(kind!=="templates"||!usage.templates)?"owned":"templates"
 const variants=demo.products.flatMap(product=>(product.variants??[]).map(variant=>({id:variant.id,title:`${product.name} · ${variant.size||variant.sku||variant.id}`,productId:product.id,multiple:variant.quantityMultiple??1})))
 useEffect(()=>{
  let canceled=false
  if(!usage.enabled)return
  const frame=window.requestAnimationFrame(()=>{
  setLoading(true);setError("");setList(null);setRows([]);setSelected([])
  api.current(id?"detail":type==="templates"?"templates":"index",id?{listId:id}:{offset}).then(value=>{
   if(canceled)return
   if(id){const row=value.list as SavedList;if(!row?.id||!Array.isArray(row.items))throw new Error("Incomplete list response");setList(row);setTitle(row.title);setCopyTitle(`${row.title} copy`.slice(0,200))}
   else{if(!Array.isArray(value.lists)||!Number.isSafeInteger(value.count)||Number(value.count)<0)throw new Error("Incomplete list page");setRows(value.lists as SavedList[]);setCount(Number(value.count))}
  }).catch(failure=>{if(!canceled)setError(problem(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;window.cancelAnimationFrame(frame)}
 },[demo.scope,id,type,offset,epoch,usage.enabled])
 const act=async(operation:()=>Promise<void>)=>{if(pending)return;setPending(true);setError("");try{await operation()}catch(failure){setError(problem(failure))}finally{setPending(false)}}
 const refresh=()=>setEpoch(value=>value+1)
 const pageClassName=demo.business?"space-y-6":"page-width space-y-6 py-10 sm:py-12"
 if(!usage.enabled)return <div className={pageClassName}><EmptyPanel title="Saved lists are unavailable." description="Sign in to a workspace with Lists enabled." /></div>
 const editable=!!list&&list.scope!=="template"&&usage.owned
 const add=async(itemIds?:string[])=>{if(!list)return;await demo.addListToCart(list.id,itemIds)}
 return <div className={pageClassName} data-testid="saved-lists">
  <PageHeader eyebrow={demo.business?"Company purchasing":"Your account"} title={list?.title||(id?"List":"Lists")} description="Save native product variants and quantities. Prices, stock and purchase rules are checked again when adding to your current cart." />
  {error&&<div role="alert" className="rounded-lg border p-4 text-sm">{error}<Button variant="link" onClick={refresh}>Refresh</Button></div>}
  {loading?<p role="status" className="text-sm text-muted-foreground">Loading lists…</p>:id&&!list?null:!id?<>
   <div className="flex flex-wrap items-center justify-between gap-4">
    <Tabs value={type} onValueChange={value=>{setKind(value);setOffset(0)}}><TabsList>{usage.owned&&<TabsTrigger value="owned">{demo.business?"Company lists":"Personal lists"}</TabsTrigger>}{usage.templates&&<TabsTrigger value="templates">Merchant templates</TabsTrigger>}</TabsList></Tabs>
    {usage.owned&&type!=="templates"&&<form className="flex gap-2" onSubmit={event=>{event.preventDefault();void act(async()=>{const value=await demo.listAction("create",{title});const created=value.list as SavedList;if(!created?.id)throw new Error("List creation could not be confirmed. Refresh before trying again.");demo.go(demo.href(`/lists/${created.id}`))})}}><Input aria-label="New list title" placeholder="New list title" value={title} onChange={event=>setTitle(event.target.value)} maxLength={200} required/><Button disabled={pending||!title.trim()}>Create list</Button></form>}
   </div>
   <Card><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead></TableRow></TableHeader><TableBody>{rows.map(row=><TableRow key={row.id}><TableCell><Link className="font-medium hover:underline" href={demo.href(`/lists/${row.id}`)}>{row.title}</Link></TableCell><TableCell>{row.scope==="template"?"Merchant template":row.scope==="company"?"Company list":"Personal list"}</TableCell></TableRow>)}</TableBody></Table>{!rows.length&&<p className="p-6 text-sm text-muted-foreground">{type==="templates"?"No published merchant templates.":"No lists yet. Create your first reusable selection."}</p>}</CardContent></Card>
   <div className="flex items-center justify-between text-sm"><span>{count} lists</span><div className="flex gap-2"><Button variant="outline" disabled={offset===0||loading} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous</Button><Button variant="outline" disabled={offset+20>=count||loading} onClick={()=>setOffset(value=>value+20)}>Next</Button></div></div>
  </>:list&&<>
   <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>demo.go(demo.href("/lists"))}>Back to lists</Button><Button disabled={pending||demo.busy||demo.cartLocked||!list.items?.length} onClick={()=>void act(()=>add())}>Add all to cart</Button><Button variant="outline" disabled={pending||demo.busy||demo.cartLocked||!selected.length} onClick={()=>void act(()=>add(selected))}>Add selected ({selected.length})</Button>{editable&&<Button variant="outline" onClick={()=>setDeleting(true)}>Delete list</Button>}</div>
   {editable&&<form className="flex max-w-xl gap-2" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.listAction("rename",{listId:list.id,title});refresh()})}}><Input aria-label="List title" required maxLength={200} value={title} onChange={event=>setTitle(event.target.value)}/><Button variant="outline" disabled={pending||!title.trim()}>Save name</Button></form>}
   <Card><CardHeader><CardTitle>Products</CardTitle><CardDescription>{list.scope==="template"?"This merchant template is read-only. Add it directly to your cart or save an independent copy.":"Each line records one variant and its requested quantity."}</CardDescription></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead className="w-12"><Checkbox aria-label="Select up to 100 lines" checked={!!list.items?.length&&selected.length===list.items.length} onCheckedChange={checked=>setSelected(checked?(list.items??[]).slice(0,100).map(item=>item.id):[])}/></TableHead><TableHead>Product variant</TableHead><TableHead>Quantity</TableHead>{editable&&<TableHead/>}</TableRow></TableHeader><TableBody>{list.items?.map(item=>{const variant=variants.find(row=>row.id===item.variant_id);return <TableRow key={item.id}><TableCell><Checkbox aria-label={`Select ${variant?.title||"unavailable variant"}`} checked={selected.includes(item.id)} disabled={pending||(!selected.includes(item.id)&&selected.length>=100)} onCheckedChange={checked=>setSelected(previous=>checked?[...previous,item.id]:previous.filter(value=>value!==item.id))}/></TableCell><TableCell>{variant?<Link className="hover:underline" href={demo.href(`/products/${variant.productId}`)}>{variant.title}</Link>:<span className="text-muted-foreground">Variant unavailable in this catalogue</span>}</TableCell><TableCell>{editable?<Input key={`${item.id}-${item.quantity}-${epoch}`} aria-label={`Quantity for ${variant?.title||item.variant_id}`} type="number" min={1} max={10000} step={1} defaultValue={item.quantity} disabled={pending} className="w-24" onBlur={event=>{const value=Number(event.target.value);if(value===item.quantity)return;if(!Number.isSafeInteger(value)||value<1||value>10000){event.target.value=String(item.quantity);setError("Quantity must be an integer from 1 to 10,000");return}void act(async()=>{await demo.listAction("updateItem",{listId:list.id,itemId:item.id,quantity:value});refresh()})}}/>:item.quantity}</TableCell>{editable&&<TableCell><Button size="sm" variant="ghost" disabled={pending} onClick={()=>void act(async()=>{await demo.listAction("removeItem",{listId:list.id,itemId:item.id});refresh()})}>Remove</Button></TableCell>}</TableRow>})}</TableBody></Table>{!list.items?.length&&<p className="p-6 text-sm text-muted-foreground">No products in this list.</p>}</CardContent></Card>
   {editable&&<Card><CardHeader><CardTitle>Add a product variant</CardTitle></CardHeader><CardContent><form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.listAction("addItem",{listId:list.id,variantId,quantity});setVariantId("");refresh()})}}><div className="min-w-60 flex-1 space-y-2"><Label>Variant</Label><Select value={variantId} onValueChange={value=>{setVariantId(value);setQuantity(variants.find(variant=>variant.id===value)?.multiple??1)}}><SelectTrigger aria-label="Product variant"><SelectValue placeholder="Choose a product variant"/></SelectTrigger><SelectContent>{variants.filter(variant=>!list.items?.some(item=>item.variant_id===variant.id)).map(variant=><SelectItem key={variant.id} value={variant.id}>{variant.title}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="list-quantity">Quantity</Label><Input id="list-quantity" className="w-28" type="number" min={1} max={10000} step={1} value={quantity} onChange={event=>setQuantity(Number(event.target.value))} required/></div><Button disabled={pending||!variantId}>Add variant</Button></form></CardContent></Card>}
   {usage.owned&&<Card><CardHeader><CardTitle>Save an independent copy</CardTitle></CardHeader><CardContent><form className="flex max-w-xl gap-2" onSubmit={event=>{event.preventDefault();void act(async()=>{const value=await demo.listAction("copy",{listId:list.id,title:copyTitle});const copied=value.list as SavedList;if(!copied?.id)throw new Error("Copy could not be confirmed. Refresh before trying again.");demo.go(demo.href(`/lists/${copied.id}`))})}}><Input aria-label="Copy title" value={copyTitle} required maxLength={200} onChange={event=>setCopyTitle(event.target.value)}/><Button variant="outline" disabled={pending||!copyTitle.trim()}>Save copy</Button></form></CardContent></Card>}
   <Dialog open={deleting} onOpenChange={setDeleting}><DialogContent><DialogHeader><DialogTitle>Delete this list?</DialogTitle><DialogDescription>The saved selection will be removed. Products and existing carts remain available.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setDeleting(false)}>Cancel</Button><Button disabled={pending} onClick={()=>void act(async()=>{await demo.listAction("delete",{listId:list.id});demo.go(demo.href("/lists"))})}>Delete list</Button></DialogFooter></DialogContent></Dialog>
  </>}
 </div>
}

export function SaveToList({variantId,quantity}:{variantId:string;quantity:number}){
 const demo=useDemo(),usage=useListUsage(),api=useRef(demo.listAction)
 useEffect(()=>{api.current=demo.listAction},[demo.listAction])
 const [open,setOpen]=useState(false),[rows,setRows]=useState<SavedList[]>([]),[offset,setOffset]=useState(0),[count,setCount]=useState(0),[selected,setSelected]=useState("new"),[title,setTitle]=useState("")
 const [loading,setLoading]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState("")
 useEffect(()=>{
  let canceled=false
  if(!open||!usage.owned)return
  const frame=window.requestAnimationFrame(()=>{
  setLoading(true);setError("")
  api.current("index",{offset}).then(value=>{if(canceled)return;if(!Array.isArray(value.lists)||!Number.isSafeInteger(value.count))throw new Error("Incomplete list page");setRows(value.lists as SavedList[]);setCount(Number(value.count))}).catch(failure=>{if(!canceled)setError(problem(failure))}).finally(()=>{if(!canceled)setLoading(false)})
  })
  return()=>{canceled=true;window.cancelAnimationFrame(frame)}
 },[open,demo.scope,offset,usage.owned])
 if(!usage.owned||!variantId)return null
 return <Dialog open={open} onOpenChange={value=>{if(!pending)setOpen(value)}}><Button variant="outline" disabled={demo.busy} onClick={()=>{setOpen(true);setOffset(0);setSelected("new");setError("")}}>Save to list</Button><DialogContent><DialogHeader><DialogTitle>Save this variant</DialogTitle><DialogDescription>{quantity} units · {demo.business?demo.company?.name:"Personal account"}. Lists do not reserve stock or freeze prices.</DialogDescription></DialogHeader>
  <form className="space-y-4" onSubmit={async event=>{event.preventDefault();if(pending)return;setPending(true);setError("");try{
   let listId=selected
   if(selected==="new"){const value=await demo.listAction("create",{title});const created=value.list as SavedList;if(!created?.id)throw new Error("List creation could not be confirmed. Refresh before trying again.");listId=created.id;setRows(previous=>[created,...previous]);setSelected(created.id)}
   await demo.listAction("addItem",{listId,variantId,quantity});setOpen(false);toast.success("Variant saved to your list.")
  }catch(failure){setError(problem(failure))}finally{setPending(false)}}}>
   {error&&<p role="alert" className="text-sm">{error}</p>}
   <div className="space-y-2"><Label>Destination list</Label><Select value={selected} onValueChange={setSelected} disabled={pending||loading}><SelectTrigger aria-label="Destination list"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="new">Create a new list</SelectItem>{rows.map(row=><SelectItem key={row.id} value={row.id}>{row.title}</SelectItem>)}</SelectContent></Select></div>
   {selected==="new"&&<div className="space-y-2"><Label htmlFor="saved-list-title">List title</Label><Input id="saved-list-title" required value={title} maxLength={200} disabled={pending} onChange={event=>setTitle(event.target.value)}/></div>}
   {count>20&&<div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={pending||loading||!offset} onClick={()=>setOffset(value=>Math.max(0,value-20))}>Previous lists</Button><Button type="button" size="sm" variant="outline" disabled={pending||loading||offset+20>=count} onClick={()=>setOffset(value=>value+20)}>Next lists</Button></div>}
   <DialogFooter><Button type="button" variant="outline" disabled={pending} onClick={()=>setOpen(false)}>Cancel</Button><Button disabled={pending||loading||(selected==="new"&&!title.trim())}>{pending?"Saving…":"Save variant"}</Button></DialogFooter>
  </form>
 </DialogContent></Dialog>
}
