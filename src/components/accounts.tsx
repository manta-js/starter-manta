"use client"
import {quoteAccountMetric, proposalAccountMetric, ProposalAccountHighlights} from "@manta/features.client"
import {BusinessAdmissionStatus, BusinessIdentityAccount, BusinessAccountAction} from "@manta/features.client"
import Link from "next/link"
import {useState} from "react"
import {ArrowRight, ArrowUpRight, MapPin, Pencil} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {date, money} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table"
import {Tabs, TabsList, TabsTrigger} from "@/components/ui/tabs"
import {Avatar, AvatarFallback} from "@/components/ui/avatar"
import {Badge} from "@/components/ui/badge"
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger} from "@/components/ui/dialog"
import {Separator} from "@/components/ui/separator"
import {AccountTemplateState, EmptyPanel, Field, Notice, PageHeader, Status} from "./shared"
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
export function Overview() {
  const demo = useDemo()
  const orders = demo.orders.filter((o) => o.scope === demo.scope)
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
          quoteAccountMetric(demo.commercial,demo.scope,demo.business)??{
            label:"Items ordered",value:orders.reduce((n,o)=>n+o.lines.reduce((a,l)=>a+l.quantity,0),0),detail:"Across the collection",
          },
          proposalAccountMetric(demo.commercial,demo.scope,demo.business)??{
            label:"Last order",value:orders.length?date(orders[0].date).split(" ").slice(0,2).join(" "):"—",detail:"Most recent",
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
      <ProposalAccountHighlights />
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
        action={<BusinessAccountAction />}
      />
      {demo.mode!=="b2b"&&demo.extensions.lists?.read&&demo.extensions.listSettings?.enabled&&demo.extensions.listSettings.personal_enabled&&<div className="mb-6"><Button asChild variant="outline"><Link href="/wishlist">Wishlist</Link></Button></div>}
      <BusinessAdmissionStatus />
      {identity ? <BusinessIdentityAccount /> : (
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
