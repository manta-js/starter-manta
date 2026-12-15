"use client"
import { variantQuantityState } from "@/lib/commerce"

import Link from "next/link"
import {useSearchParams} from "next/navigation"
import {DraftPlacementPanel} from "./draft-placement"
import { useEffect, useRef, useState } from "react"
import { ArrowRight, ArrowUpRight, MapPin, Pencil } from "lucide-react"
import { invitationActionAllowed } from "@/lib/commerce"
import { selectedProductVariant } from "@/lib/product"
import { useDemo } from "@/lib/demo-store"
import {
  date,
  money,
  type CommercialRecord,
  type CommercialMessagePage,
} from "@/lib/data"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import {
  AccountTemplateState,
  EmptyPanel,
  Field,
  Notice,
  PageHeader,
  ProductPhoto,
  QuoteRequest,
  Quantity,
  Status,
} from "./shared"

export function OrdersList({ compact = false }: { compact?: boolean }) {
  const demo = useDemo()
  const all = demo.orders.filter((o) => o.scope === demo.scope)
  const orders = compact ? all.slice(0, 2) : all
  if (!orders.length)
    return (
      <EmptyPanel
        title="No orders yet."
        description="Your next selection will appear here after checkout."
        href={demo.href("/catalog")}
      />
    )
  return (
    <Card className="overflow-hidden shadow-none">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base">
            {compact ? "Your latest orders" : "Order history"}
          </CardTitle>
          {compact && (
            <Button asChild variant="link" size="sm">
              <Link href={demo.business ? demo.href("/orders") : "/account/orders"}>
                View all
                <ArrowUpRight />
              </Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Order</TableHead>
              <TableHead className="hidden sm:table-cell">Placed</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-12 pr-6">
                <span className="sr-only">Details</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="py-4 pl-6 whitespace-normal">
                  <p className="break-all font-medium">{order.displayId ?? order.id}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {order.lines.reduce((n, l) => n + l.quantity, 0)} items
                  </p>
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                  {date(order.date)}
                </TableCell>
                <TableCell>
                  <Status>{order.status}</Status>
                </TableCell>
                <TableCell className="text-right font-medium">{money(order.total)}</TableCell>
                <TableCell className="pr-4">
                  <Button asChild variant="ghost" size="icon-sm">
                    <Link
                      href={demo.href(`/orders/${order.id}`)}
                      aria-label={`View order ${order.id}`}
                    >
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
function Overview() {
  const demo = useDemo()
  const orders = demo.orders.filter((o) => o.scope === demo.scope)
  const quotes = demo.commercial.filter((r) => r.company === demo.company?.id && r.kind === "quote")
  const proposals = demo.commercial.filter(
    (r) => r.company === demo.company?.id && r.kind === "proposal" && r.status === "Ready to accept"
  )
  return (
    <div className="grid gap-6">
      <Card className="border-neutral-200 bg-neutral-100 shadow-none">
        <CardContent className="flex flex-wrap items-center justify-between gap-5 py-5">
          <div className="space-y-2">
            <p className="eyebrow">
              {demo.business ? "Your business edit" : "Your next selection"}
            </p>
            <h2 className="text-base font-medium">Your essentials are back.</h2>
            <p className="text-sm text-muted-foreground">
              {demo.business
                ? "Your prices and terms apply to the active company."
                : "Discover the latest pieces in Collection 09."}
            </p>
          </div>
          <Button asChild variant="outline" className="bg-background">
            <Link href={demo.href("/catalog")}>
              View collection
              <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: "Orders", value: orders.length, detail: "In this account" },
          {
            label: demo.business && demo.quotation ? "Open quotes" : "Items ordered",
            value:
              demo.business && demo.quotation
                ? quotes.filter((q) => q.status === "In review" || q.status === "Ready to accept").length
                : orders.reduce((n, o) => n + o.lines.reduce((a, l) => a + l.quantity, 0), 0),
            detail: demo.business && demo.quotation ? "In progress" : "Across the collection",
          },
          {
            label: demo.business && demo.salesProposals ? "Proposals" : "Last order",
            value:
              demo.business && demo.salesProposals
                ? proposals.length
                : orders.length
                  ? date(orders[0].date).split(" ").slice(0, 2).join(" ")
                  : "—",
            detail: demo.business && demo.salesProposals ? "Ready to review" : "Most recent",
          },
        ].map((stat) => (
          <Card key={stat.label} className="gap-0 px-3 py-4 shadow-none sm:px-5 sm:py-5">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className="my-2 text-2xl leading-tight font-medium tracking-tight sm:text-3xl">
              {stat.value}
            </p>
            <p className="text-xs text-muted-foreground">{stat.detail}</p>
          </Card>
        ))}
      </div>
      <OrdersList compact />
      {proposals.length > 0 && demo.salesProposals && (
        <Card className="shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-5 py-5">
            <div className="space-y-1">
              <p className="eyebrow">Your account team</p>
              <p className="font-medium">A proposal is ready for you.</p>
              <p className="text-xs text-muted-foreground">
                {proposals[0].title} · {money(proposals[0].total)}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href={demo.href("/proposals")}>
                Review proposal
                <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
export function PersonalAccount({ section = "overview" }: { section?: string }) {
  const demo = useDemo()
  const identity = demo.mode === "b2b"
  return (
    <div className="page-width py-10 sm:py-12">
      <PageHeader
        eyebrow="Personal account"
        title={`Hello${demo.customer?.firstName ? `, ${demo.customer.firstName}` : ""}.`}
        description={
          identity
            ? "Your profile and your business workspaces, in one place."
            : "Your essentials, your orders and the details that matter."
        }
        action={
          demo.mode === "mixed" ? (
            <Button variant="outline" onClick={() => demo.setWorkspaceOpen(true)}>
              Open business workspace
              <ArrowRight />
            </Button>
          ) : undefined
        }
      />
      {demo.mode!=="b2b"&&demo.extensions.lists?.read&&demo.extensions.listSettings?.enabled&&demo.extensions.listSettings.personal_enabled&&<div className="mb-6"><Button asChild variant="outline"><Link href="/wishlist">Wishlist</Link></Button></div>}
      {demo.admissions.length > 0 && <Card className="mb-6 max-w-3xl shadow-none"><CardHeader><CardTitle className="text-base">Business access requests</CardTitle><CardDescription>Refresh your account to check for updates. Approved requests may require accepting the merchant invitation.</CardDescription></CardHeader><CardContent className="space-y-4">{demo.admissions.map(request=><div key={request.id} className="space-y-1"><p className="text-sm font-medium">{request.name} · {request.status}</p>{request.reason && <p className="text-sm text-muted-foreground">{request.reason}</p>}</div>)}<Button variant="outline" size="sm" disabled={demo.busy} onClick={()=>demo.refresh()}>Refresh status</Button></CardContent></Card>}
      {identity ? (
        <div className="max-w-3xl space-y-8">
          <ProfileCard />
          <div className="space-y-4">
            <h2 className="text-lg font-medium">Your workspaces</h2>
            {demo.companies.map((company) => (
              <Button
                key={company.id}
                variant="outline"
                className="h-auto w-full justify-start gap-4 p-4 text-left"
                onClick={() => demo.switchCompany(company.id)}
              >
                <Avatar className="size-9 rounded-md">
                  <AvatarFallback className="rounded-md text-xs">{company.initials}</AvatarFallback>
                </Avatar>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{company.name}</span>
                  <span className="block text-xs leading-5 font-normal text-muted-foreground">
                    Authorized workspace
                  </span>
                </span>
                <ArrowRight />
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <Tabs
            value={section}
            onValueChange={(value) =>
              demo.go(value === "overview" ? "/account" : `/account/${value}`)
            }
            className="mb-8"
          >
            <TabsList
              variant="line"
              className="mb-1 w-full justify-start overflow-x-auto px-0 pb-2 sm:w-fit"
            >
              {[
                ["overview", "Overview"],
                ["orders", "Orders"],
                ["addresses", "Addresses"],
                ["profile", "My profile"],
              ].map(([value, label]) => (
                <TabsTrigger key={value} value={value} className="px-3 text-xs sm:text-sm">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <AccountTemplateState>
            {section === "orders" ? (
              <OrdersList />
            ) : section === "addresses" ? (
              <AddressPage embedded />
            ) : section === "profile" ? (
              <ProfileCard />
            ) : (
              <Overview />
            )}
          </AccountTemplateState>
        </>
      )}
    </div>
  )
}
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
export function ProfileCard() {
  const demo = useDemo()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  return (
    <Card className="max-w-3xl shadow-none">
      <CardContent className="flex flex-wrap items-center gap-4 py-6">
        <Avatar className="size-12">
          <AvatarFallback className="text-sm">{`${demo.customer?.firstName?.[0] ?? ""}${demo.customer?.lastName?.[0] ?? ""}`}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <h2 className="text-base font-medium">{[demo.customer?.firstName, demo.customer?.lastName].filter(Boolean).join(" ")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{demo.customer?.email}</p>
        </div>
        <Badge variant="outline" className="font-normal">
          Customer
        </Badge>
      </CardContent>
      <CardContent className="space-y-4">
        {editing ? <form className="grid gap-4" onSubmit={async event=>{event.preventDefault();const form=new FormData(event.currentTarget);setError("");setSaved(false);try{await demo.updateProfile({firstName:String(form.get("firstName")),lastName:String(form.get("lastName")),phone:String(form.get("phone"))});setEditing(false);setSaved(true)}catch(failure){setError(failure instanceof Error?failure.message:"Unable to save profile.")}}}>
          <Field id="profile-first" name="firstName" label="First name" defaultValue={demo.customer?.firstName} maxLength={100} required autoComplete="given-name" />
          <Field id="profile-last" name="lastName" label="Last name" defaultValue={demo.customer?.lastName} maxLength={100} required autoComplete="family-name" />
          <Field id="profile-phone" name="phone" label="Phone" type="tel" defaultValue={demo.customer?.phone} maxLength={50} autoComplete="tel" />
          {error && <div role="alert"><Notice title="Profile not saved">{error}</Notice></div>}
          <div className="flex gap-3"><Button type="submit" disabled={demo.busy}>Save profile</Button><Button type="button" variant="outline" disabled={demo.busy} onClick={()=>setEditing(false)}>Cancel</Button></div>
        </form> : <div className="flex flex-wrap gap-3"><Button variant="outline" size="sm" onClick={()=>{setEditing(true);setError("");setSaved(false)}}>Edit profile</Button><Button asChild variant="outline" size="sm"><Link href="/forgot-password">Reset password</Link></Button></div>}
        {saved && <p role="status" className="text-sm">Profile saved.</p>}
      </CardContent>
      <Separator />
      <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
        <p className="max-w-lg text-xs leading-5 text-muted-foreground">
          One identity connects your authorized workspaces. Carts and order histories stay separate.
        </p>
        <Button variant="outline" size="sm" onClick={demo.signOut}>
          Sign out
        </Button>
      </CardContent>
    </Card>
  )
}
export function AddressPage({ embedded = false }: { embedded?: boolean }) {
  const demo = useDemo()
  const [open, setOpen] = useState(false)
  const address = demo.addresses[demo.scope] ?? { name: "", street: "", postal: "", city: "", country: "" }
  const [formError, setFormError] = useState("")
  return (
    <>
      {!embedded && (
        <PageHeader
          compact
          title="Your addresses."
          description="Delivery details for the active company."
        />
      )}
      <AccountTemplateState>
        <Card className="max-w-2xl shadow-none">
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-3 text-base">
                <MapPin className="size-4" />
                Delivery address
              </CardTitle>
              <Badge variant="secondary" className="font-normal">
                Default
              </Badge>
            </div>
            <CardDescription>{demo.company?.name ?? "Your personal account"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1 leading-relaxed">
              <p className="font-medium">{address.name}</p>
              <p className="text-muted-foreground">
                {address.street}
                <br />
                {address.postal} {address.city}
                <br />
                {address.country}
              </p>
            </div>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Pencil className="size-3.5" />
                  Edit address
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit delivery address</DialogTitle>
                  <DialogDescription>
                    Update the delivery address for this account.
                  </DialogDescription>
                </DialogHeader>
                <form
                  className="grid gap-4"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const f = new FormData(e.currentTarget)
                    setFormError("")
                    try { await demo.updateAddress({
                      ...(address.id ? { id: address.id } : {}),
                      name: String(f.get("name")),
                      phone: String(f.get("phone") ?? address.phone ?? "").trim(),
                      street: String(f.get("street")),
                      postal: String(f.get("postal")),
                      city: String(f.get("city")),
                      country: String(f.get("country")),
                    })
                    setOpen(false)
                    } catch (error) { setFormError(error instanceof Error ? error.message : "Unable to save this address.") }
                  }}
                >
                  <Field
                    id="address-name"
                    name="name"
                    label="Name or company"
                    defaultValue={address.name}
                    required
                  />
                  <Field
                    id="address-phone"
                    name="phone"
                    label={demo.business ? "Phone number" : "Phone number (optional)"}
                    type="tel"
                    autoComplete="tel"
                    defaultValue={address.phone ?? ""}
                    required={demo.business}
                  />
                  <Field
                    id="address-street"
                    name="street"
                    label="Street address"
                    defaultValue={address.street}
                    required
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <Field
                      id="address-postal"
                      name="postal"
                      label="Postal code"
                      defaultValue={address.postal}
                      required
                    />
                    <Field
                      id="address-city"
                      name="city"
                      label="City"
                      defaultValue={address.city}
                      required
                    />
                  </div>
                  <Field
                    id="address-country"
                    name="country"
                    label="Country"
                    defaultValue={address.country}
                    required
                  />
                  {formError && <Notice title="Address not saved">{formError}</Notice>}
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={demo.busy}>Save address</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
            <p className="text-xs leading-5 text-muted-foreground">
              Address changes are checked against your account permissions.
            </p>
          </CardContent>
        </Card>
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
              {demo.team.filter(member=>member.active).map(member => <TableRow key={member.id}><TableCell className="pl-6 whitespace-normal"><p className="font-medium">{member.name || member.email || "Company buyer"}</p><p className="break-all text-xs text-muted-foreground">{member.email}</p></TableCell><TableCell>{admin?<Select value={member.role} disabled={demo.busy} onValueChange={async role=>{if(role!=="admin"&&role!=="employee")return;setError("");try{await demo.setMemberRole(member.customerId,role)}catch(failure){setError(failure instanceof Error?failure.message:"Role could not be updated.")}}}><SelectTrigger aria-label={`Role for ${member.name||"Company buyer"}`} className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="admin">Company admin</SelectItem><SelectItem value="employee">Employee</SelectItem></SelectContent></Select>:member.role==="admin"?"Company admin":"Employee"}</TableCell><TableCell><Status>{member.active ? "Active" : "Inactive"}</Status></TableCell></TableRow>)}
            </TableBody></Table>
            {!demo.team.length && <p className="px-6 py-4 text-sm text-muted-foreground">No members are available.</p>}
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader><CardTitle className="text-base">Invite a colleague</CardTitle><CardDescription>The invited person signs in or creates an account using this email address.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {demo.admissionSettings.invitationsEnabled ? <form className="flex flex-wrap items-end gap-4" onSubmit={async event => {event.preventDefault(); const email=String(new FormData(event.currentTarget).get("email") ?? "").trim(); await invite(()=>demo.inviteMember(email,admin?inviteRole:"employee"))}}>
              <div className="min-w-0 flex-1"><Field id="invite-email" name="email" label="Email address" type="email" maxLength={254} required /></div>
              {admin?<div className="space-y-2"><Label htmlFor="invite-role">Role</Label><Select value={inviteRole} onValueChange={value=>setInviteRole(value as "admin"|"employee")} disabled={demo.busy}><SelectTrigger id="invite-role" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="admin">Company admin</SelectItem><SelectItem value="employee">Employee</SelectItem></SelectContent></Select></div>:<p className="text-sm text-muted-foreground">New colleagues join as employees.</p>}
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
              <div className="min-w-0 space-y-1"><p className="break-all text-sm font-medium">{invitation.email}</p><p className="text-xs text-muted-foreground">{invitation.role==="admin"?"Company admin":"Employee"} · {invitation.status} · Expires {date(invitation.expiresAt)} · Email {invitation.deliveryStatus.replaceAll("_", " ")}</p></div>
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
export function CommercialPage({ kind }: { kind: "quote" | "proposal" }) {
  const demo = useDemo(),params=useSearchParams(),offerId=params.get("offer")
  const [selectedId, setSelectedId] = useState<string | null>(offerId)
  useEffect(()=>{const frame=window.requestAnimationFrame(()=>setSelectedId(offerId));return()=>window.cancelAnimationFrame(frame)},[offerId])
  const selected = demo.commercial.find(
    (r) => r.id === selectedId && r.company === demo.company?.id
  )
  const records = demo.commercial.filter((r) => r.company === demo.company?.id && r.kind === kind)
  const enabled = kind === "quote" ? demo.quotation : demo.salesProposals
  if (!enabled)
    return (
      <EmptyPanel
        title="This module is not enabled."
        description="The storefront has no active contribution for this module."
        href={demo.href("/settings")}
        action="Back to company account"
      />
    )
  return (
    <>
      <PageHeader
        compact
        title={kind === "quote" ? "Your quotes." : "Your proposals."}
        description={
          kind === "quote"
            ? "Requests and conversations for your active company."
            : "Offers prepared for your company by your Manta account manager."
        }
        action={kind === "quote" ? <QuoteRequest /> : undefined}
      />
      <AccountTemplateState>
        <div className="grid gap-5">
          {kind === "quote" && (!demo.quoteRequests || !demo.count) && (
            <Notice>
              {demo.quoteRequests
                ? "Add products to your business cart to request a quote. Your previous requests remain below."
                : "New quote requests are disabled. Your previous quotes are still available."}
            </Notice>
          )}
          {records.length ? (
            <Card className="overflow-hidden shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  {kind === "quote" ? "Requests and conversations" : "Received offers"}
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
              title={kind === "quote" ? "No quotes yet." : "No proposals yet."}
              description={
                kind === "quote"
                  ? "Your requests will appear here after you select products and request a quote."
                  : "Your account manager’s offers will appear in this workspace."
              }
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
              {record.status === "Accepted"&&!record.orderId&&record.acceptance&&<DraftPlacementPanel key={record.acceptance.id} record={record}/>}
              {record.status === "In review" ? (
                <Notice>
                  {record.negotiationStatus === "changes_requested" ? "Your requested changes are awaiting a revised offer from the merchant. You can continue the conversation. A new change request becomes available when the merchant publishes revised terms." : "Your request is being reviewed. Your proposed terms will appear here. New requests can be disabled while this previous quote remains available."}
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
                    disabled={demo.busy || stale || !record.allowedActions?.includes("accept")}
                    onClick={() => {
                      demo.updateRecord(record.id, "Accepted")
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
