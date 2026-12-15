"use client"

import Link from "next/link"
import {useState} from "react"
import {ArrowLeft,ArrowUpRight,Heart,MoreHorizontal} from "lucide-react"
import {toast} from "sonner"
import {useDemo} from "@/lib/demo-store"
import {money} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Input} from "@/components/ui/input"
import {Label} from "@/components/ui/label"
import {Checkbox} from "@/components/ui/checkbox"
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog"
import {ProductPhoto,Quantity} from "./shared"

type Item={id:string;variant_id:string;quantity:number}
export type PersonalSavedList={id:string;title:string;scope:"personal"|"company"|"template";items?:Item[];updated_at?:string}
type Props={list:PersonalSavedList|null;rows:PersonalSavedList[];pending:boolean;error?:string;act:(operation:()=>Promise<void>)=>Promise<void>;refresh:()=>void}

/** A retail presentation of the existing Customer-owned, variant-based lists. */
export function PersonalWishlists({list,rows,pending,error,act,refresh}:Props){
 const demo=useDemo()
 const [name,setName]=useState("")
 const [manage,setManage]=useState(false)
 const [renamed,setRenamed]=useState("")
 const [copyName,setCopyName]=useState("")
 const [deleting,setDeleting]=useState(false)
 const [selecting,setSelecting]=useState(false)
 const [selected,setSelected]=useState<string[]>([])
 const go=(id?:string)=>demo.go(id?`/wishlist/${encodeURIComponent(id)}`:"/wishlist")
 if(!list)return <div className="space-y-8">
  <form className="flex max-w-xl flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();void act(async()=>{const result=await demo.listAction("create",{title:name});const saved=result.list as PersonalSavedList;if(!saved?.id)throw new Error("Your wishlist could not be confirmed. Refresh before trying again.");toast.success(`Wishlist “${saved.title}” created.`);go(saved.id)})}}>
   <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="new-wishlist-name">New wishlist name</Label><Input id="new-wishlist-name" placeholder="For later, weekend favourites…" required maxLength={200} disabled={pending} value={name} onChange={event=>setName(event.target.value)}/></div>
   <Button disabled={pending||!name.trim()}>Create wishlist</Button>
  </form>
  {rows.length?<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map(row=><Link key={row.id} href={`/wishlist/${encodeURIComponent(row.id)}`} aria-label={row.title} className="group flex min-h-40 min-w-0 flex-col justify-between rounded-lg border bg-background p-6 transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
   <Heart className="size-6 text-muted-foreground" aria-hidden="true"/>
   <div className="mt-6 flex items-end justify-between gap-4"><div className="min-w-0"><h2 className="break-words text-lg font-medium">{row.title}</h2><p className="mt-1 text-sm text-muted-foreground">Open wishlist</p></div><ArrowUpRight className="size-5 shrink-0" aria-hidden="true"/></div>
  </Link>)}</div>:<div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-lg border px-6 py-10 text-center"><Heart className="size-8 text-muted-foreground" aria-hidden="true"/><h2 className="text-xl font-medium">Save something you love.</h2><p className="max-w-sm text-sm leading-6 text-muted-foreground">Use the heart on a product to keep it in a wishlist, ready to find again.</p><Button asChild variant="outline"><Link href="/catalog">Explore the collection</Link></Button></div>}
 </div>
 const products=(list.items??[]).map(item=>{
  const product=demo.products.find(product=>product.variants?.some(variant=>variant.id===item.variant_id))
  return {item,product,variant:product?.variants?.find(variant=>variant.id===item.variant_id)}
 })
 const cartBusy=pending||demo.busy||demo.cartLocked
 return <div className="space-y-6">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <Button asChild variant="ghost" className="-ml-3"><Link href="/wishlist"><ArrowLeft className="size-4"/>All wishlists</Link></Button>
   <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={pending} onClick={()=>{setRenamed(list.title);setCopyName(`${list.title} copy`.slice(0,200));setManage(true)}}><MoreHorizontal className="size-4"/>Manage wishlist</Button><Button disabled={cartBusy||!products.length||products.some(row=>!row.variant)} onClick={()=>void act(()=>demo.addListToCart(list.id))}>Add all to cart</Button></div>
  </div>
  {!!products.length&&<div className="flex flex-wrap items-center gap-3"><Button variant="ghost" size="sm" disabled={pending} onClick={()=>{setSelecting(value=>!value);setSelected([])}}>{selecting?"Done selecting":"Select items"}</Button>{selecting&&<><Label className="flex items-center gap-2"><Checkbox aria-label="Select up to 100 saved items" checked={!!products.length&&selected.length===Math.min(products.length,100)} disabled={pending} onCheckedChange={checked=>setSelected(checked?products.slice(0,100).map(row=>row.item.id):[])}/>Select all</Label><Button variant="outline" disabled={cartBusy||!selected.length} onClick={()=>void act(()=>demo.addListToCart(list.id,selected))}>Add selected ({selected.length})</Button></>}</div>}
  {products.length?<div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{products.map(({item,product,variant})=>{
   const label=product?`${product.name}${variant?.size?` · ${variant.size}`:""}`:"Unavailable item"
   return <article key={item.id} className="min-w-0 space-y-4" aria-label={label}>
    <div className="relative overflow-hidden rounded-md bg-muted">
     {product&&variant?<Link href={`/products/${encodeURIComponent(product.id)}`} aria-label={`View ${label}`}><ProductPhoto product={{...product,...(variant.image?{image:variant.image}:{})}}/></Link>:<div className="flex aspect-[3/4] items-center justify-center p-8 text-center text-sm text-muted-foreground">This item is currently unavailable.</div>}
     <Button variant="secondary" size="icon" className="absolute right-3 top-3 bg-background shadow-sm" disabled={pending} aria-label={`Remove ${label} from ${list.title}`} aria-pressed="true" onClick={()=>void act(async()=>{await demo.listAction("removeItem",{listId:list.id,itemId:item.id});refresh();toast.success("Item removed from your wishlist.")})}><Heart className="size-4 fill-current"/></Button>
     {selecting&&<div className="absolute left-3 top-3 rounded bg-background p-2 shadow-sm"><Checkbox aria-label={`Select ${label}`} checked={selected.includes(item.id)} disabled={pending||(!selected.includes(item.id)&&selected.length>=100)} onCheckedChange={checked=>setSelected(previous=>checked?[...previous,item.id]:previous.filter(id=>id!==item.id))}/></div>}
    </div>
    <div className="space-y-2"><div className="flex items-start justify-between gap-4"><h2 className="min-w-0 break-words font-medium">{product?.name??"Unavailable item"}</h2>{variant&&<span className="shrink-0 text-sm">{money(variant.price)}</span>}</div><p className="break-words text-sm text-muted-foreground">{variant?.size??"You can remove this item or choose another from the collection."}</p></div>
    {product&&variant&&<div className="flex flex-wrap items-center justify-between gap-3"><Quantity label={label} quantity={item.quantity} min={1} max={10000} disabled={pending} onChange={quantity=>void act(async()=>{await demo.listAction("updateItem",{listId:list.id,itemId:item.id,quantity});refresh()})}/><Button disabled={cartBusy} onClick={()=>void act(()=>demo.addListToCart(list.id,[item.id]))}>Add to cart</Button></div>}
   </article>
  })}</div>:<div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-lg border px-6 py-10 text-center"><Heart className="size-8 text-muted-foreground" aria-hidden="true"/><h2 className="text-xl font-medium">Your wishlist is waiting.</h2><p className="max-w-sm text-sm leading-6 text-muted-foreground">Discover the collection and save your favourites with the heart.</p><Button asChild><Link href="/catalog">Explore the collection</Link></Button></div>}
  <div className="border-t pt-6"><Button asChild variant="outline"><Link href="/catalog">Continue shopping<ArrowUpRight className="size-4"/></Link></Button></div>
  <Dialog open={manage} onOpenChange={open=>{if(!pending)setManage(open)}}><DialogContent><DialogHeader><DialogTitle>Manage wishlist</DialogTitle><DialogDescription>Keep your saved pieces organised.</DialogDescription></DialogHeader>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<form className="space-y-3" onSubmit={event=>{event.preventDefault();void act(async()=>{await demo.listAction("rename",{listId:list.id,title:renamed});setManage(false);refresh();toast.success("Wishlist renamed.")})}}><Label htmlFor="wishlist-name">Wishlist name</Label><Input id="wishlist-name" required maxLength={200} value={renamed} disabled={pending} onChange={event=>setRenamed(event.target.value)}/><Button disabled={pending||!renamed.trim()}>Save name</Button></form><form className="space-y-3 border-t pt-4" onSubmit={event=>{event.preventDefault();void act(async()=>{const result=await demo.listAction("copy",{listId:list.id,title:copyName});const saved=result.list as PersonalSavedList;if(!saved?.id)throw new Error("The new wishlist could not be confirmed.");setManage(false);toast.success(`Wishlist “${saved.title}” created.`);go(saved.id)})}}><Label htmlFor="wishlist-copy-name">Copy to a new wishlist</Label><Input id="wishlist-copy-name" required maxLength={200} value={copyName} disabled={pending} onChange={event=>setCopyName(event.target.value)}/><Button variant="outline" disabled={pending||!copyName.trim()}>Create copy</Button></form><DialogFooter className="border-t pt-4"><Button variant="outline" disabled={pending} onClick={()=>{setManage(false);setDeleting(true)}}>Delete wishlist</Button><Button variant="outline" disabled={pending} onClick={()=>setManage(false)}>Done</Button></DialogFooter></DialogContent></Dialog>
  <Dialog open={deleting} onOpenChange={open=>{if(!pending)setDeleting(open)}}><DialogContent><DialogHeader><DialogTitle>Delete this wishlist?</DialogTitle><DialogDescription>Your saved selection will be removed. Products and your cart will stay available.</DialogDescription></DialogHeader>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={pending} onClick={()=>setDeleting(false)}>Cancel</Button><Button variant="destructive" disabled={pending} onClick={()=>void act(async()=>{await demo.listAction("delete",{listId:list.id});setDeleting(false);toast.success("Wishlist deleted.");go()})}>Delete wishlist</Button></DialogFooter></DialogContent></Dialog>
 </div>
}
