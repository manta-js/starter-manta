"use client"
import {variantQuantityState} from "@manta/features.client"
import Link from "next/link"
import {useState} from "react"
import {ArrowRight} from "lucide-react"
import {invitationActionAllowed} from "@/lib/commerce"
import {selectedProductVariant} from "@/lib/product"
import {useDemo} from "@/lib/demo-store"
import {date, money} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table"
import {Input} from "@/components/ui/input"
import {Label} from "@/components/ui/label"
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "@/components/ui/select"
import {AccountTemplateState, EmptyPanel, Field, Notice, PageHeader, ProductPhoto, Quantity, Status} from "@/components/shared"
import {Overview, OrdersList} from "@/components/accounts"
export function CompanyAccount() {
  const demo = useDemo()
  return (
    <>
      <PageHeader
        compact
        eyebrow="Company account"
        title="Your business, at a glance."
        description={`${demo.company?.name} · Your purchases, conversations and team.`}
      />
      <AccountTemplateState>
        <Overview />
      </AccountTemplateState>
    </>
  )
}
export function OrdersPage() {
  return (
    <>
      <PageHeader
        compact
        title="Your orders."
        description="Purchases placed in the active company workspace."
      />
      <AccountTemplateState>
        <OrdersList />
      </AccountTemplateState>
    </>
  )
}
export function TeamPage() {
  const demo = useDemo()
  const [error, setError] = useState("")
  const [invitationUrl, setInvitationUrl] = useState("")
  const [message, setMessage] = useState("")
  const admin=(demo.company?.role??"admin")==="admin"
  const [inviteRole,setInviteRole]=useState<"admin"|"employee">(admin?"admin":"employee")
  const invite = async (operation: () => Promise<string | undefined>) => {
    setError(""); setInvitationUrl(""); setMessage("")
    try {
      const url = await operation()
      setInvitationUrl(url ? new URL(url, window.location.origin).href : "")
      setMessage("Invitation ready. Delivery status is shown in the invitations list.")
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Unable to create the invitation. Refresh before trying again.") }
  }
  return <>
    <PageHeader compact title="Your team." description={`Members and invitations for ${demo.company?.name}.`} />
    <AccountTemplateState>
      <div className="grid gap-6">
        <Card className="shadow-none">
          <CardHeader><CardTitle className="text-base">Company members</CardTitle><CardDescription>Roles apply only to this Company. Company admins manage access; employees prepare purchases.</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <Table><TableHeader><TableRow><TableHead className="pl-6">Member</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>
              {demo.team.filter(member=>member.active).map(member => <TableRow key={member.id}><TableCell className="pl-6 whitespace-normal"><p className="font-medium">{member.name || member.email || "Company buyer"}</p><p className="break-all text-xs text-muted-foreground">{member.email}</p></TableCell><TableCell>{admin?<Select value={member.role} disabled={demo.busy} onValueChange={async role=>{if(role!=="admin"&&role!=="employee")return;setError("");try{await demo.setMemberRole(member.customerId,role)}catch(failure){setError(failure instanceof Error?failure.message:"Role could not be updated.")}}}><SelectTrigger aria-label={`Role for ${member.name||"Company buyer"}`} className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="admin">Company admin</SelectItem><SelectItem value="employee">Member</SelectItem></SelectContent></Select>:member.role==="admin"?"Company admin":"Member"}</TableCell><TableCell><Status>{member.active ? "Active" : "Inactive"}</Status></TableCell></TableRow>)}
            </TableBody></Table>
            {!demo.team.length && <p className="px-6 py-4 text-sm text-muted-foreground">No members are available.</p>}
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader><CardTitle className="text-base">Invite a colleague</CardTitle><CardDescription>The invited person signs in or creates an account using this email address.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {demo.admissionSettings.invitationsEnabled ? <form className="flex flex-wrap items-end gap-4" onSubmit={async event => {event.preventDefault(); const email=String(new FormData(event.currentTarget).get("email") ?? "").trim(); await invite(()=>demo.inviteMember(email,admin?inviteRole:"employee"))}}>
              <div className="min-w-0 flex-1"><Field id="invite-email" name="email" label="Email address" type="email" maxLength={254} required /></div>
              {admin?<div className="space-y-2"><Label htmlFor="invite-role">Role</Label><Select value={inviteRole} onValueChange={value=>setInviteRole(value as "admin"|"employee")} disabled={demo.busy}><SelectTrigger id="invite-role" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="admin">Company admin</SelectItem><SelectItem value="employee">Member</SelectItem></SelectContent></Select></div>:<p className="text-sm text-muted-foreground">New colleagues join as employees.</p>}
              <Button type="submit" disabled={demo.busy}>Create invitation</Button>
            </form> : <Notice>Company invitations are currently disabled by the merchant.</Notice>}
            {error && <div role="alert"><Notice title="Invitation not confirmed">{error}</Notice></div>}
            {message && <div role="status"><Notice title="Invitation ready">{message}</Notice></div>}
            {invitationUrl && <div className="space-y-2"><Label htmlFor="invitation-link">Private invitation link</Label><Input id="invitation-link" readOnly value={invitationUrl} onFocus={event=>event.currentTarget.select()} /><p className="text-xs text-muted-foreground">Copy this link now. It is only shown after creation or renewal. Delivery status is listed below.</p></div>}
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader><CardTitle className="text-base">Invitations</CardTitle><CardDescription>Renewing an invitation replaces its previous link.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {demo.invitations.length ? demo.invitations.map(invitation=><div key={invitation.id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border p-4">
              <div className="min-w-0 space-y-1"><p className="break-all text-sm font-medium">{invitation.email}</p><p className="text-xs text-muted-foreground">{invitation.role==="admin"?"Company admin":"Member"} · {invitation.status} · Expires {date(invitation.expiresAt)} · Email {invitation.deliveryStatus.replaceAll("_", " ")}</p></div>
              {["pending","expired"].includes(invitation.status) && <div className="flex gap-2">{(admin||invitation.role==="employee")&&invitationActionAllowed("retryInvitation",demo.admissionSettings.invitationsEnabled) && <Button variant="outline" size="sm" disabled={demo.busy} onClick={()=>invite(()=>demo.retryInvitation(invitation.id))}>Renew link</Button>}<Button variant="outline" size="sm" disabled={demo.busy} onClick={async()=>{setError("");setInvitationUrl("");setMessage("");try{await demo.revokeInvitation(invitation.id);setMessage("Invitation revoked.")}catch(failure){setError(failure instanceof Error?failure.message:"Unable to revoke invitation.")}}}>Revoke</Button></div>}
            </div>) : <p className="text-sm text-muted-foreground">No invitations yet. Invite a colleague to share this workspace.</p>}
          </CardContent>
        </Card>
      </div>
    </AccountTemplateState>
  </>
}
export function ReorderPage() {
  const demo = useDemo()
  const previous = demo.orders.filter((o) => o.scope === demo.scope)
  const ids = [...new Set(previous.flatMap((o) => o.lines.map((l) => l.productId)))]
  const rows = demo.products.filter((p) => ids.includes(p.id) && (p.variants?.length ?? 0) > 0)
  const defaultVariant = (id: string) => {
    const product = demo.productById(id)
    const previousLine = previous.flatMap((order) => order.lines).find((line) => line.productId === id)
    return selectedProductVariant(product,{variantId:previousLine?.variantId || undefined,size:previousLine?.size})?.id ?? ""
  }
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [variants, setVariants] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const controls = (id: string, layout: string) => (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <Select
        value={
          variants[id] ??
          defaultVariant(id)
        }
        onValueChange={(value) => {setVariants((s) => ({ ...s, [id]: value }));setQuantities(previous=>({...previous,[id]:"0"}))}}
      >
        <SelectTrigger aria-label={`Variant for ${demo.productById(id)?.name}`} className="h-auto min-h-9 w-56 max-w-full whitespace-normal text-left [&_[data-slot=select-value]]:line-clamp-none [&_[data-slot=select-value]]:break-words">
          <SelectValue placeholder="Choose variant" />
        </SelectTrigger>
        <SelectContent>
          {(demo.productById(id)?.variants ?? []).map(({ id:variantId, size }) => (
            <SelectItem key={variantId} value={variantId}>
              {size}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div>
        <Label htmlFor={`reorder-${layout}-${id}`} className="sr-only">
          Quantity for {demo.productById(id)?.name}
        </Label>
        <Quantity label={`${demo.productById(id)?.name??id} ${layout}`} quantity={Number(quantities[id]??0)} min={0} max={10000} step={demo.productById(id)?.variants?.find(variant=>variant.id===(variants[id]??defaultVariant(id)))?.quantityMultiple??1} disabled={demo.busy||demo.recovery.pending} onChange={value=>{setQuantities(previous=>({...previous,[id]:String(value)}));setError("")}}/>

      </div>
    </div>
  )
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (
          rows.some((product) => {
            const quantity = Number(quantities[product.id] ?? 0)
            return !Number.isInteger(quantity) || quantity < 0 || quantity > 10000
          })
        ) {
          setError("Use whole quantities between 0 and 10000.")
          return
        }
        const selectedRows=rows.filter(p=>Number(quantities[p.id])>0)
        if(selectedRows.some(p=>!selectedProductVariant(p,{variantId:variants[p.id]??defaultVariant(p.id)}))){setError("Choose an available variant for every selected product.");return}
        const selected = selectedRows.map(p=>{
          const variant=selectedProductVariant(p,{variantId:variants[p.id]??defaultVariant(p.id)})!
          return {productId:p.id,variantId:variant.id,size:variant.size,quantity:Number(quantities[p.id])}
        })
        if (!selected.length) {
          setError("Choose at least one quantity before adding your selection.")
          return
        }
        if (selected.some((l) => !Number.isInteger(l.quantity) || l.quantity > 10000)) {
          setError("Use whole quantities between 0 and 10000.")
          return
        }
        if(selected.some(line=>!variantQuantityState(line.variantId,demo.productById(line.productId)?.variants?.find(variant=>variant.id===line.variantId)?.quantityMultiple,demo.lines,line.quantity).canAdd)){
          setError("Use the required lot for each selected variant. Other variants do not count toward its lot.");return
        }
        demo.add(selected)
      }}
    >
      <PageHeader
        compact
        eyebrow={`${demo.company?.name} · Your usual purchases`}
        title="Ready for a restock?"
        description="Reorder your usual products. Choose the sizes and quantities you need for this company."
        action={
          <Button type="submit" size="lg" disabled={demo.busy || demo.recovery.pending || demo.cartLocked}>
            Add selection to cart
            <ArrowRight />
          </Button>
        }
      />
      {error && (
        <div className="mb-5">
          <Notice title="Check your selection">{error}</Notice>
        </div>
      )}
      {rows.length ? (
        <>
          <Card className="hidden gap-0 overflow-hidden py-0 shadow-none xl:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="py-4 pl-6">Product</TableHead>
                  <TableHead className="hidden 2xl:table-cell">Last ordered</TableHead>
                  <TableHead className="text-right">Unit price</TableHead>
                  <TableHead className="w-56 pr-6 text-right">Variant and quantity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="py-4 pl-6 whitespace-normal">
                      <div className="flex items-center gap-4">
                        <div className="h-20 w-16 shrink-0 overflow-hidden bg-muted">
                          <ProductPhoto product={p} variantId={variants[p.id] ?? defaultVariant(p.id)} />
                        </div>
                        <div className="space-y-1">
                          <Button asChild variant="link" className="h-auto p-0 text-sm">
                            <Link href={demo.href(`/products/${p.id}`)}>{p.name}</Link>
                          </Button>
                          <p className="text-xs text-muted-foreground">
                            {p.color} · {p.collection}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground 2xl:table-cell">
                      {date(previous.find((o) => o.lines.some((l) => l.productId === p.id))!.date)}
                    </TableCell>
                    <TableCell className="text-right font-medium">{money(p.variants?.find((variant) => variant.id === (variants[p.id] ?? defaultVariant(p.id)))?.price ?? demo.price(p.id))}</TableCell>
                    <TableCell className="pr-6">
                      <div className="flex justify-end">{controls(p.id, "desktop")}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <div className="grid gap-4 xl:hidden">
            {rows.map((p) => (
              <Card key={p.id} className="shadow-none">
                <CardContent className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="h-24 w-20 shrink-0 overflow-hidden bg-muted">
                      <ProductPhoto product={p} variantId={variants[p.id] ?? defaultVariant(p.id)} />
                    </div>
                    <div className="space-y-2">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.color}</p>
                      <p>
                        {money(p.variants?.find((variant) => variant.id === (variants[p.id] ?? defaultVariant(p.id)))?.price ?? demo.price(p.id))}{" "}
                        <span className="text-xs text-muted-foreground">Price</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">Variant and quantity</p>
                    {controls(p.id, "mobile")}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="mt-6">
            <Notice>
              Items are added to the cart for {demo.company?.name}. Current company prices apply.
            </Notice>
          </div>
        </>
      ) : (
        <EmptyPanel
          title="Your usual purchases will appear here."
          description="Place your first order to start a reorder list for this company."
          href={demo.href("/catalog")}
        />
      )}
    </form>
  )
}
