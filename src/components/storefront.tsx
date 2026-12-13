"use client"

import {CartApprovalPanel} from "./approvals"
import {SaveToList} from "./lists"
import Image from "next/image"
import Link from "next/link"
import {variantQuantityState} from "@/lib/commerce"
import {BankCartPanel,BankOrderPanel,CompanyCreditPanel,PurchaseNotice} from "./extensions"
import { CompanyDocuments } from "./company-documents"
import { OrderDocumentsPanel } from "./order-documents"
import { purchaseCheckoutAllowed } from "@/lib/extensions"
import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowRight, ArrowUpRight, Check, Package, Truck } from "lucide-react"
import { useDemo } from "@/lib/demo-store"
import { useProductSearch } from "@/hooks/use-product-search"
import { money, type Product } from "@/lib/data"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { CartRecoveryWidget } from "./recovery"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  EmptyPanel,
  Field,
  Notice,
  PageHeader,
  ProductCard,
  ProductPhoto,
  Quantity,
  QuoteRequest,
  Status,
  VariantSelector,
} from "./shared"

export function HomePage() {
  const demo = useDemo()
  return (
    <>
      <section className="relative min-h-[560px] overflow-hidden bg-neutral-900 text-white sm:h-[min(740px,80svh)]">
        <Image
          src="/media/manta-editorial.webp"
          alt="Two models wearing Manta sweatshirts and joggers"
          fill
          priority
          unoptimized
          className="object-cover object-[70%_center] grayscale brightness-[.8] sm:object-top"
          sizes="100vw"
        />
        <div className="page-width absolute inset-x-0 bottom-10 sm:bottom-16">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs tracking-widest uppercase">Collection 09 · New essentials</p>
            <h1 className="display max-w-xl text-5xl leading-tight sm:text-6xl">
              Less, but
              <br />
              for longer.
            </h1>
            <p className="max-w-sm text-sm leading-6 text-neutral-200 sm:text-base">
              Room to move. Materials that last.
              <br />
              The wardrobe you return to, every day.
            </p>
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="bg-white text-black hover:bg-neutral-200"
            >
              <Link href="/catalog">
                Explore the collection
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>
      <div className="overflow-hidden border-b bg-muted py-4">
        <div className="page-width flex justify-between gap-10 text-xs tracking-widest whitespace-nowrap uppercase">
          <span>The essentials</span>
          <span>Made to last</span>
          <span>Studio 09</span>
          <span className="hidden sm:inline">Made for everyday</span>
          <span className="hidden lg:inline">The Manta collection</span>
        </div>
      </div>
      <section className="page-width py-12 sm:py-16">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="eyebrow">The Manta edit</p>
            <h2 className="display text-3xl sm:text-4xl">The pieces you keep.</h2>
          </div>
          <Button asChild variant="link" className="h-auto shrink-0 p-0 text-xs sm:text-sm">
            <Link href="/catalog">
              Shop all
              <ArrowUpRight className="size-3" />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {demo.products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
      <section className="grid bg-muted lg:grid-cols-2">
        <div className="relative h-96 overflow-hidden bg-neutral-200 lg:h-[560px]">
          {demo.products[1] && <ProductPhoto product={demo.products[1]} className="rotate-[-6deg]" />}
        </div>
        <div className="flex flex-col items-start justify-center gap-6 p-8 sm:p-12 lg:p-16">
          <p className="eyebrow">Studio 09 · Substantial cotton</p>
          <h2 className="display text-4xl leading-tight sm:text-5xl">
            One essential.
            <br />
            Every day.
          </h2>
          <p className="max-w-md leading-relaxed text-muted-foreground">
            A relaxed cut and substantial fabric that stays with you through the seasons. Just what
            you need.
          </p>
          <Button asChild variant="outline" className="bg-background">
            <Link href={demo.products[1] ? demo.href(`/products/${demo.products[1].id}`) : demo.href("/catalog")}>
              Discover the sweatshirt
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
      <section className="bg-neutral-950 px-6 py-16 text-center text-white sm:py-24">
        <p className="mb-6 text-xs tracking-widest uppercase text-neutral-400">Our approach</p>
        <h2 className="display mx-auto max-w-3xl text-4xl leading-tight sm:text-5xl">
          Buy fewer pieces.
          <br />
          Wear them for longer.
        </h2>
        <p className="mx-auto mt-6 max-w-lg text-sm leading-6 text-neutral-400">
          Every detail earns its place. From the first stitch to the last day of the week.
        </p>
      </section>
      {demo.mode !== "b2c" && (
        <section className="page-width flex flex-wrap items-center justify-between gap-8 py-12 sm:py-16">
          <div className="space-y-3">
            <p className="eyebrow">Manta for business</p>
            <h2 className="display text-3xl sm:text-4xl">
              The same collection.
              <br />
              Your whole team.
            </h2>
            <p className="max-w-lg leading-relaxed text-muted-foreground">
              Your catalog, your terms and your team in one dedicated workspace.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => (demo.signedIn ? demo.setWorkspaceOpen(true) : demo.go("/login"))}
          >
            Open business workspace
            <ArrowRight />
          </Button>
        </section>
      )}
    </>
  )
}
export function CatalogPage() {
  const demo = useDemo()
  const params = useSearchParams()
  const category = params.get("category") ?? "all"
  const collection = params.get("collection")
  const sort = params.get("sort") ?? "featured"
  const search = params.get("q")?.trim().toLowerCase() ?? ""
  const searchResults = useProductSearch(search)
  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    if (value === "all" || value === "featured" || !value) next.delete(key)
    else next.set(key, value)
    demo.go(`${demo.href("/catalog")}${next.size ? `?${next}` : ""}`)
  }
  const filtered = searchResults.products
    .filter((p) => (category === "all" || p.category === category) && (!collection || p.collection === collection))
    .toSorted((a, b) => (sort === "price" ? a.price - b.price : 0))
  return (
    <div className={demo.business ? "" : "page-width py-10 sm:py-12"} data-testid="catalog-results" aria-busy={searchResults.loading}>
      <PageHeader
        action={demo.business && demo.extensions.documents?.installed && demo.extensions.documents.read ? <CompanyDocuments key={demo.scope} /> : undefined}
        compact={demo.business}
        eyebrow={demo.business ? undefined : "Manta · Collection 09"}
        title="The essentials."
        description={
          demo.business
            ? "The collection for your company. Your company prices apply."
            : "Pieces that find their place. And keep it."
        }
      />
      <div className="mb-6 flex items-center justify-between gap-3 border-y py-4">
        <div className="flex items-center gap-3">
          <Select value={category} onValueChange={(value) => updateFilter("category", value)}>
            <SelectTrigger
              aria-label="Product category"
              className="w-36 border-0 bg-transparent shadow-none sm:w-44"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["all", ...new Set(demo.products.map((product) => product.category))].map((c) => (
                <SelectItem key={c} value={c}>
                  {c === "all" ? "All products" : c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            {filtered.length} products
          </span>
        </div>
        <Select value={sort} onValueChange={(value) => updateFilter("sort", value)}>
          <SelectTrigger
            aria-label="Sort products"
            className="w-36 border-0 bg-transparent shadow-none sm:w-44"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="featured">Our picks</SelectItem>
            <SelectItem value="price">Price: low to high</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {searchResults.error ? <Notice title="Search unavailable">{searchResults.error}</Notice> : searchResults.loading ? <p role="status" className="py-12 text-sm text-muted-foreground">Searching products…</p> : filtered.length ? (
        <div
          className={`grid grid-cols-2 gap-4 ${demo.business ? "xl:grid-cols-4" : "lg:grid-cols-4"}`}
        >
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <EmptyPanel
          title="No products found."
          description="Choose another category to explore the collection."
          href={demo.href("/catalog")}
        />
      )}
    </div>
  )
}
export function ProductPage({ product }: { product: Product }) {
  const demo = useDemo()
  const [variantId, setVariantId] = useState(product.variants?.[0]?.id ?? "")
  const variant = product.variants?.find((variant) => variant.id === variantId)
  const color = variant?.options.find(option => /^(colou?r)$/i.test(option.title))?.value || product.color
  const selectedProduct = { ...product, color, image: variant?.image || product.image }
  const initial=variantQuantityState(variantId,variant?.quantityMultiple,demo.lines,1)
  const [quantities, setQuantities] = useState<Record<string,number>>({})
  const quantity=quantities[variantId]??initial.initialQuantity
  const {multiple,already,canAdd}=variantQuantityState(variantId,variant?.quantityMultiple,demo.lines,quantity)
  return (
    <div className={demo.business ? "" : "page-width py-8 sm:py-10"}>
      <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Button
          asChild
          variant="link"
          className="h-auto p-0 text-xs font-normal text-muted-foreground"
        >
          <Link href={demo.href("/catalog")}>Collection</Link>
        </Button>
        <span>/</span>
        <span>{product.name}</span>
      </div>
      <div
        className={`grid items-start gap-8 ${demo.business ? "xl:grid-cols-2" : "lg:grid-cols-[1.2fr_1fr] lg:gap-16"}`}
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-muted">
          <ProductPhoto product={selectedProduct} />
          <Dialog>
            <DialogTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="absolute right-4 bottom-4 bg-background"
                aria-label="Enlarge product photo"
              >
                View photo
                <ArrowUpRight className="size-3" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>{product.name}</DialogTitle>
                <DialogDescription>{color} · Front view</DialogDescription>
              </DialogHeader>
              <div className="aspect-[4/5] max-h-[70svh] overflow-hidden bg-muted">
                <ProductPhoto product={selectedProduct} />
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <section className="space-y-6">
          <div className="space-y-3">
            <p className="eyebrow">{product.collection}</p>
            <h1 className="display text-3xl leading-tight sm:text-4xl">{product.name}</h1>
            <p className="text-xl">
              {money(variant?.price ?? demo.price(product.id))}
              <span className="ml-2 text-xs text-muted-foreground">
                Price
              </span>
            </p>
          </div>
          <Separator />
          {color && <div className="space-y-3"><p className="text-sm">Color: <span className="font-medium">{color}</span></p><Badge variant="outline" className="rounded-sm px-3 py-1 font-normal">{color}</Badge></div>}
          <div className="space-y-3">
            <p className="text-sm font-medium">Variant: {variant?.size ?? "Unavailable"}</p>
            <VariantSelector product={product} value={variantId} onValueChange={setVariantId} disabled={demo.busy || demo.recovery.pending} />
            {variant?.sku && <p className="text-xs text-muted-foreground">SKU: {variant.sku}</p>}
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Check className="size-3.5" />
            Availability confirmed at checkout
          </p>
          {demo.business ? (
            <Notice title="Your business terms">
              Prices and payment follow your approved company terms.
            </Notice>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Truck className="size-4" />
              Delivery options are confirmed at checkout
            </p>
          )}
          {multiple>1&&<Notice title="Variant lot">Sold in multiples of {multiple} for this variant. Already in your cart: {already}.</Notice>}
          <div className="flex items-center gap-3">
            <Quantity
              quantity={quantity}
              step={multiple}
              min={initial.initialQuantity}
              disabled={demo.busy || demo.recovery.pending}
              max={10000}
              label={product.name}
              onChange={(q) => {
                if (Number.isInteger(q) && q > 0 && q <= 10000) setQuantities(previous=>({...previous,[variantId]:q}))
              }}
            />
            <Button
              className="flex-1"
              size="lg"
              disabled={demo.busy || demo.recovery.pending || demo.cartLocked || !variant || !canAdd || !!demo.extensions.productRuleError}
              onClick={() => { if(variant)void demo.add([{ productId: product.id, variantId:variant.id, size:variant.size, quantity }]) }}
            >
              Add to cart
              <ArrowRight />
            </Button>
          </div>
          <SaveToList variantId={variantId} quantity={quantity}/>
          <QuoteRequest product={product} size={variant?.size} quantity={quantity} />
          <Accordion type="multiple" defaultValue={["description"]}>
            <AccordionItem value="description">
              <AccordionTrigger>Description</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                {product.description || "No product description has been supplied."}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="details">
              <AccordionTrigger>Product details</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                {product.specifications.length || product.material || product.packaging ? <dl className="grid gap-3">
                  {product.specifications.map(({label,value},index)=><div key={`${label}-${index}`} className="grid grid-cols-2 gap-3"><dt>{label}</dt><dd>{value}</dd></div>)}
                  {product.material && <div className="grid grid-cols-2 gap-3"><dt>Material</dt><dd>{product.material}</dd></div>}
                  {product.packaging && <div className="grid grid-cols-2 gap-3"><dt>Packaging</dt><dd>{product.packaging}</dd></div>}
                </dl> : <p>No additional specifications have been supplied.</p>}
                {product.care && <p className="mt-3">{product.care}</p>}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="delivery">
              <AccordionTrigger>Delivery and returns</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Delivery options are confirmed at checkout. Contact the merchant for the returns terms applicable to this product and your purchase.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>
      </div>
      <section className="pt-12 sm:pt-16">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="display text-3xl">Wear them together.</h2>
          <Button asChild variant="link" size="sm">
            <Link href={demo.href("/catalog")}>
              Shop all
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {demo.products
            .filter((p) => p.id !== product.id)
            .map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
        </div>
      </section>
    </div>
  )
}
export function CheckoutPage() {
  const demo = useDemo()
  const purchaseAllowed = purchaseCheckoutAllowed(demo.extensions.purchase)
  const placementAllowed=!demo.business||(demo.extensions.approvals?.read?demo.extensions.approvalCart?.can_place===true:demo.company?.role!=="employee")
  const [payment, setPayment] = useState("")
  const [creditDecided,setCreditDecided]=useState(false)
  const creditDecisionNeeded=!!(demo.business&&demo.extensions.credit?.enabled&&demo.extensions.credit.accounts.length&&!demo.extensions.paymentPrepared)
  const methods=demo.extensions.paymentMethods
  const selectedPayment=demo.total===0?"":(payment||demo.extensions.selectedProviderId||methods[0]?.id||"")
  const [formError, setFormError] = useState("")
  const [reviewedInput, setReviewedInput] = useState("")
  const [shippingOption, setShippingOption] = useState("")
  const [country, setCountry] = useState("")
  if (demo.guestOrderRecovery) return (
    <div className={demo.business ? "space-y-4" : "page-width space-y-4 py-10 sm:py-12"}>
      <PageHeader compact={demo.business} title="Recover your order confirmation." />
      <Notice title="Order confirmation interrupted">Your last checkout confirmation was interrupted. Recover the confirmation for the order already recorded before starting another checkout.</Notice>
      {formError && <Notice title="Confirmation not recovered">{formError}</Notice>}
      <Button disabled={demo.busy} onClick={async () => {
        setFormError("")
        try { await demo.recoverGuestOrder() }
        catch (error) { setFormError(error instanceof Error ? error.message : "Unable to recover your order confirmation.") }
      }}>Recover order confirmation<ArrowRight /></Button>
    </div>
  )
  if (demo.recovery.pending) return <CartRecoveryWidget />
  if (!demo.count)
    return (
      <EmptyPanel
        title="Your cart is waiting for its first item."
        description="Explore the collection to start your selection."
        href={demo.href("/catalog")}
      />
    )
  return (
    <div className={demo.business ? "" : "page-width py-10 sm:py-12"}>
      <PageHeader
        compact={demo.business}
        eyebrow={demo.company?.name ?? "Your Manta selection"}
        title="The final details."
      />
      <div className="grid items-start gap-8 xl:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <PurchaseNotice />
          <CartApprovalPanel reviewed={!!reviewedInput&&demo.checkout.reviewed&&purchaseAllowed}/>
          <CompanyCreditPanel key={demo.scope} />
          {creditDecisionNeeded&&<Label className="flex items-center gap-3"><input type="checkbox" checked={creditDecided} onChange={event=>setCreditDecided(event.target.checked)}/>I have completed my Company credit selection before preparing payment.</Label>}
          {methods.some(method=>method.id===selectedPayment&&method.kind==="test")&&<Notice title="Test payment">The selected native system provider records an order and does not charge a card.</Notice>}
          {demo.total>0&&!methods.length&&<Notice title="Payment unavailable">No supported payment method is currently available for this region. Sign in to use Bank transfer when enabled.</Notice>}
          {demo.total===0&&<Notice title={Number(demo.extensions.credit?.cart?.applied)>0?"Covered by Company credit":"No payment due"}>No additional payment session is required for this order.</Notice>}
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Contact and delivery</CardTitle>
              <CardDescription>Your details are attached to this order.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                id="checkout-form"
                className="grid gap-5"
                onChange={() => setReviewedInput("")}
                onSubmit={async (e) => {
                  e.preventDefault()
                  const form = new FormData(e.currentTarget)
                  setFormError("")
                  const input = { providerId:selectedPayment, email: String(form.get("email")).trim(), name: String(form.get("name")).trim(), address: String(form.get("address")).trim(), postal: String(form.get("postal")).trim(), city: String(form.get("city")).trim(), country: country || demo.checkout.delivery?.country || demo.countries[0]?.code || "", phone: String(form.get("phone") ?? "").trim(), ...(shippingOption ? { shippingOptionId: shippingOption } : {}) }
                  const signature = JSON.stringify(input)
                  const intent = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")
                  try {
                    if (intent === "place") {
                      if (!purchaseAllowed) throw new Error("Meet the Company order minimum and product quantities before placing the order.")
                      if(!placementAllowed)throw new Error("Obtain any required approval, then review the order again to prepare payment.")
                      if (!demo.checkout.reviewed || !demo.checkout.reviewToken || reviewedInput !== signature) throw new Error("Review your current delivery details and total before placing this order.")
                      await demo.placeOrder({ ...input, reviewToken: demo.checkout.reviewToken })
                    } else {
                      setReviewedInput("")
                      await demo.prepareCheckout(input)
                      setReviewedInput(signature)
                    }
                  }
                  catch (error) { setFormError(error instanceof Error ? error.message : "Unable to prepare this order.") }
                }}
              >
                <fieldset disabled={demo.busy} className="contents">
                <Field
                  id="checkout-email"
                  readOnly={demo.cartLocked}
                  defaultValue={demo.checkout.delivery?.email || demo.customer?.email || ""}
                  name="email"
                  label="Email address"
                  type="email"
                  required
                  autoComplete="email"
                />
                <Field
                  id="checkout-name"
                  readOnly={demo.cartLocked}
                  defaultValue={demo.checkout.delivery?.name || [demo.customer?.firstName,demo.customer?.lastName].filter(Boolean).join(" ")}
                  name="name"
                  label="Full name"
                  required
                  autoComplete="name"
                />
                <Field
                  id="checkout-phone"
                  readOnly={demo.cartLocked}
                  defaultValue={demo.checkout.delivery?.phone || demo.customer?.phone || ""}
                  name="phone"
                  label={demo.business ? "Phone number" : "Phone number (optional)"}
                  type="tel"
                  required={demo.business}
                  autoComplete="tel"
                />
                <Field
                  id="checkout-address"
                  readOnly={demo.cartLocked}
                  defaultValue={demo.checkout.delivery?.address || demo.addresses[demo.scope]?.street || ""}
                  name="address"
                  label="Delivery address"
                  required
                  autoComplete="street-address"
                />
                <div className="grid grid-cols-2 gap-4">
                  <Field
                    id="checkout-postal"
                  readOnly={demo.cartLocked}
                  defaultValue={demo.checkout.delivery?.postal || demo.addresses[demo.scope]?.postal || ""}
                    name="postal"
                    label="Postal code"
                    required
                    autoComplete="postal-code"
                  />
                  <Field
                    id="checkout-city"
                  readOnly={demo.cartLocked}
                  defaultValue={demo.checkout.delivery?.city || demo.addresses[demo.scope]?.city || ""}
                    name="city"
                    label="City"
                    required
                    autoComplete="address-level2"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="checkout-country">Country</Label>
                  <Select value={country || demo.checkout.delivery?.country || demo.countries[0]?.code || ""} onValueChange={(value) => { setCountry(value); setReviewedInput("") }} name="country" disabled={demo.busy||demo.cartLocked}>
                    <SelectTrigger id="checkout-country" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {demo.countries.map((country) => <SelectItem key={country.code} value={country.code}>{country.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Separator />
                <div className="space-y-3">
                  <Label>Payment</Label>
                  <RadioGroup value={selectedPayment} onValueChange={value=>{setPayment(value);setReviewedInput("")}} disabled={demo.total===0||demo.extensions.paymentPrepared}>
                    {methods.map(method=><div key={method.id} className="flex items-center gap-3 rounded-md border p-4"><RadioGroupItem value={method.id} id={`payment-${method.id}`}/><Label htmlFor={`payment-${method.id}`} className="font-normal">{method.label}</Label></div>)}
                  </RadioGroup>
                </div>
                {!!demo.checkout.shippingOptions.length && <div className="grid gap-2">
                  <Label htmlFor="checkout-shipping">Delivery method</Label>
                  <Select value={shippingOption || demo.checkout.selectedShippingOptionId || ""} onValueChange={(value) => { setShippingOption(value); setReviewedInput("") }} disabled={demo.busy||demo.cartLocked}>
                    <SelectTrigger id="checkout-shipping" className="w-full"><SelectValue placeholder="Choose delivery" /></SelectTrigger>
                    <SelectContent>{demo.checkout.shippingOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}{option.amount == null ? "" : ` · ${money(option.amount)}`}</SelectItem>)}</SelectContent>
                  </Select>
                </div>}
                {formError && <Notice title="Order not placed">{formError}</Notice>}
                <Button type="submit" value="review" size="lg" variant="outline" className="w-full" disabled={demo.busy || !demo.countries.length || (demo.total>0&&!selectedPayment&&placementAllowed) || (creditDecisionNeeded&&!creditDecided)}>
                  Review order
                </Button>
                {reviewedInput && demo.checkout.reviewed && <Notice title="Review your order">Check the delivery method, tax and total shown before placing your order.</Notice>}
                <Button type="submit" value="place" size="lg" className="w-full" disabled={demo.busy || !reviewedInput || !demo.checkout.reviewed || !demo.checkout.reviewToken || !purchaseAllowed || !placementAllowed}>
                  Place order
                  <ArrowRight />
                </Button>
                </fieldset>
              </form>
            </CardContent>
          </Card>
          {methods.some(method=>method.id===selectedPayment&&method.kind==="bank")&&<BankCartPanel />}
        </div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>
              Your selection
              <Badge variant="secondary" className="ml-2">
                {demo.count}
              </Badge>
            </CardTitle>
            <CardDescription>{demo.company?.name ?? "Personal shopping"}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            {!reviewedInput && <Notice>Delivery, tax and total are provisional until you review the order.</Notice>}
            {demo.lines.map((line) => {
              const p = demo.productById(line.productId)
              return (
                (
                  <div
                    key={line.id ?? `${line.productId}-${line.variantId ?? line.size}`}
                    className="grid grid-cols-[64px_1fr_auto] items-center gap-3"
                  >
                    <div className="aspect-[4/5] overflow-hidden bg-muted">
                      {p && <ProductPhoto product={p} variantId={line.variantId} />}
                    </div>
                    <div>
                      <p className="font-medium">{p?.name ?? line.productId}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {line.size} · {line.quantity} items
                      </p>
                    </div>
                    <p className="whitespace-nowrap">{line.total == null ? "—" : money(line.total)}</p>
                  </div>
                )
              )
            })}
            <Separator />
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Subtotal
                </span>
                <span>{money(demo.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span>{money(demo.shipping)}</span>
              </div>
              {(demo.business || demo.tax !== 0) && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{money(demo.tax)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-base font-medium">
                <span>Total</span>
                <span>{money(demo.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
export function OrderDetailPage({ id }: { id: string }) {
  const demo = useDemo()
  const order = demo.orders.find((o) => o.id === id && o.scope === demo.scope)
  if (!order)
    return (
      <EmptyPanel
        title="Order not available."
        description="This order is not part of the current workspace."
        href={demo.business ? demo.href("/orders") : "/account/orders"}
        action="Back to orders"
      />
    )
  return (
    <div className={demo.business ? "" : "page-width py-10 sm:py-12"}>
      <PageHeader
        compact={demo.business}
        eyebrow="Your order"
        title={`Order ${order.displayId ?? order.id}`}
        description="Order details from your Medusa account."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="shadow-none">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="break-all">Order {order.displayId ?? order.id}</CardTitle>
              <Status>{order.status}</Status>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5">
            {order.lines.map((line) => {
              const p = demo.productById(line.productId)
              return (
                (
                  <div key={line.id ?? `${line.productId}-${line.variantId ?? line.size}`} className="flex items-center gap-4">
                    <div className="h-24 w-20 shrink-0 overflow-hidden bg-muted">
                      {p && <ProductPhoto product={p} variantId={line.variantId} />}
                    </div>
                    <div className="space-y-1">
                      <p className="font-medium">{p?.name ?? line.productId}</p>
                      <p className="text-xs text-muted-foreground">
                        {line.size} · {line.quantity} items
                      </p>
                    </div>
                  </div>
                )
              )
            })}
            <Separator />
            <div className="flex justify-between text-base font-medium">
              <span>Order total</span>
              <span>{money(order.total)}</span>
            </div>
          </CardContent>
        </Card>
        <div className="grid content-start gap-6">
          <BankOrderPanel key={`${demo.scope}:${order.id}`} orderId={order.id}/>
          <OrderDocumentsPanel key={`documents:${demo.scope}:${order.id}`} orderId={order.id}/>
          <Card className="shadow-none">
            <CardHeader>
              <Package className="size-5" />
              <CardTitle>
                Delivery: {order.fulfillmentStatus?.replaceAll("_", " ") ?? "Not available"}
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Payment: {order.paymentStatus ?? "Not available"}. Delivery and payment statuses are reported separately from the order status.
              </CardDescription>
            </CardHeader>
          </Card>
          <Button asChild variant="outline">
            <Link href={demo.href("/catalog")}>
              Continue shopping
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
