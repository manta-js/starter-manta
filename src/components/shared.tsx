"use client"

import Link from "next/link"
import Image from "next/image"
import { useState, type ComponentProps, type ReactNode } from "react"
import { ArrowRight, ArrowUpRight, Box, Info, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useDemo } from "@/lib/demo-store"
import { money, type Product } from "@/lib/data"
import { cn } from "@/lib/utils"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="Manta home"
      className="inline-flex shrink-0 items-start text-3xl leading-none font-bold tracking-[-0.08em]"
    >
      manta<span className="ml-1 pt-0.5 text-xs tracking-normal">®</span>
    </Link>
  )
}
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  compact = false,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
      {" "}
      <div className="min-w-0 max-w-full space-y-3 sm:max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className={cn("display text-4xl leading-tight [overflow-wrap:anywhere] sm:text-5xl", compact && "sm:text-4xl")}>
          {title}
        </h1>
        {description && (
          <p className="max-w-xl leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}
export function ProductPhoto({ product, variantId, className }: { product: Product; variantId?: string; className?: string }) {
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const variant = product.variants?.find(item => item.id === variantId)
  const image = variant?.image || product.image
  const color = variant?.options.find(option => /^colou?r$/i.test(option.title))?.value || product.color
  if (!image || failedImage === image) return <div role="img" aria-label={`${product.name}: image unavailable`} className={cn("product-photo flex aspect-[3/4] items-center justify-center bg-muted text-xs text-muted-foreground", className)}>Image unavailable</div>
  return (
    <Image
      src={/^(https?:|\/)/.test(image) ? image : `/media/${image}`}
      alt={[product.name, color].filter(Boolean).join(", ")}
      width={600}
      height={800}
      unoptimized
      onError={() => setFailedImage(image)}
      className={cn("product-photo", className)}
    />
  )
}
export function Notice({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Alert className="bg-muted/50">
      <Info className="size-4" />
      {title && <AlertTitle>{title}</AlertTitle>}
      <AlertDescription className="text-xs leading-relaxed text-muted-foreground">
        {children}
      </AlertDescription>
    </Alert>
  )
}
export function EmptyPanel({
  title,
  description,
  href,
  action = "Explore the collection",
}: {
  title: string
  description: string
  href?: string
  action?: string
}) {
  return (
    <Card className="shadow-none">
      <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 p-8 text-center">
        <Box className="size-8 text-muted-foreground" strokeWidth={1} />
        <h2 className="text-xl font-medium">{title}</h2>
        <p className="max-w-md leading-relaxed text-muted-foreground">{description}</p>
        {href && (
          <Button asChild variant="outline">
            <Link href={href}>
              {action}
              <ArrowRight />
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
export function Field({
  label,
  id,
  ...props
}: ComponentProps<typeof Input> & { label: string; id: string }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
    </div>
  )
}
export function Status({ children }: { children: ReactNode }) {
  return (
    <Badge variant="outline" className="whitespace-nowrap rounded-sm px-2 py-1 font-normal">
      {children}
    </Badge>
  )
}
export function Quantity({
  quantity,
  onChange,
  label,
  max = 999,
  min = 1,
  step = 1,
  disabled = false,
}: {
  quantity: number
  onChange: (q: number) => void
  label: string
  max?: number
  min?: number
  step?: number
  disabled?: boolean
}) {
  return (
    <div className="inline-flex h-9 items-center rounded-md border bg-background">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled || quantity <= min}
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(Math.max(min,min+(Math.ceil((quantity-min)/step)-1)*step))}
      >
        <Minus className="size-3" />
      </Button>
      <Input
        aria-label={`Quantity of ${label}`}
        disabled={disabled}
        type="number"
        min={min}
        step={step}
        max={max}
        value={quantity}
        onChange={(e) => {
          if (e.target.value) onChange(Number(e.target.value))
        }}
        className="h-8 w-12 rounded-none border-0 px-0 text-center shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled || min+(Math.floor((quantity-min)/step)+1)*step > max}
        aria-label={`Increase ${label}`}
        onClick={() => onChange(min+(Math.floor((quantity-min)/step)+1)*step)}
      >
        <Plus className="size-3" />
      </Button>
    </div>
  )
}
export function ProductCard({ product }: { product: Product }) {
  const demo = useDemo()
  const [quick, setQuick] = useState(false)
  const variant = product.variants?.[0]
  return (
    <Card
      className="group gap-0 overflow-visible rounded-none border-0 bg-transparent py-0 shadow-none"
      data-testid={`product-${product.id}`}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <Button
          asChild
          variant="ghost"
          className="block h-full w-full overflow-hidden rounded-none p-0"
        >
          <Link href={demo.href(`/products/${product.id}`)}>
            <ProductPhoto
              product={product}
              className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
          </Link>
        </Button>
        {product.badge && (
          <Badge
            variant="secondary"
            className="pointer-events-none absolute top-3 left-3 rounded-sm bg-background font-normal"
          >
            {product.badge}
          </Badge>
        )}
        <Dialog open={quick} onOpenChange={setQuick}>
          <DialogTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-3 bottom-3 bg-background shadow-sm"
              aria-label={`Quick view ${product.name}`}
            >
              <ArrowUpRight />
            </Button>
          </DialogTrigger>
          <DialogContent className="gap-6 overflow-y-auto p-6 sm:max-w-2xl">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="aspect-[4/5] overflow-hidden bg-muted">
                <ProductPhoto product={product} variantId={variant?.id} />
              </div>
              <div className="flex flex-col justify-center gap-4">
                <DialogHeader className="text-left">
                  <p className="eyebrow">{product.collection}</p>
                  <DialogTitle className="display text-3xl leading-tight">
                    {product.name}
                  </DialogTitle>
                  <DialogDescription>{product.description || product.category}</DialogDescription>
                </DialogHeader>
                <p className="text-lg">
                  {money(variant?.price ?? product.price)}
                  <span className="ml-2 text-xs text-muted-foreground">
                    Price
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Quick add selects {variant?.size ?? "an unavailable variant"}. Open the product page for all variants.
                </p>
                <Button
                  disabled={demo.busy || demo.recovery.pending || demo.cartLocked || !variant}
                  onClick={() => {
                    if (variant) {
                      setQuick(false)
                      void demo.add([{ productId: product.id, variantId: variant.id, size: variant.size, quantity: 1 }])
                    }
                  }}
                >
                  Add {variant?.size} to cart
                  <ArrowRight />
                </Button>
                <Button asChild variant="outline" onClick={() => setQuick(false)}>
                  <Link href={demo.href(`/products/${product.id}`)}>View product details</Link>
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <CardHeader className="gap-2 px-0 pt-4">
        <CardDescription className="eyebrow text-xs">{product.collection}</CardDescription>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <CardTitle className="text-sm leading-5 font-medium">
            <Button
              asChild
              variant="link"
              className="h-auto p-0 text-sm font-medium whitespace-normal text-left"
            >
              <Link href={demo.href(`/products/${product.id}`)}>{product.name}</Link>
            </Button>
          </CardTitle>
          <p className="text-sm whitespace-nowrap">
            {money(product.price)}
            <span className="ml-1 text-xs text-muted-foreground">Price</span>
          </p>
        </div>
        <p className="text-xs text-muted-foreground">{product.color}</p>
      </CardHeader>
    </Card>
  )
}
export function VariantSelector({product,value,onValueChange,disabled=false}:{product:Product;value:string;onValueChange:(id:string)=>void;disabled?:boolean}) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={id=>{if(id)onValueChange(id)}} variant="outline" spacing={2} className="max-w-full flex-wrap justify-start" aria-label="Product variant" disabled={disabled}>
      {(product.variants??[]).map(variant=>(
        <ToggleGroupItem key={variant.id} value={variant.id} className="h-auto min-h-10 max-w-full rounded-md border px-3 py-2 text-left break-words whitespace-normal data-[state=on]:bg-primary data-[state=on]:text-primary-foreground" aria-label={`Variant ${variant.size}`}>
          {variant.size}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
export function QuoteRequest({
  product,
  size = "M",
  quantity = 1,
}: {
  product?: Product
  size?: string
  quantity?: number
}) {
  const demo = useDemo()
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState("")
  if (!demo.business || !demo.quotation || !demo.quoteRequests) return null
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className={product ? "w-full" : ""}
          disabled={demo.busy || (!product && !demo.count)}
        >
          Request a quote
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a quote</DialogTitle>
          <DialogDescription>
            {demo.company?.name} ·{" "}
            {product
              ? `${product.name} · ${size} · ${quantity} items`
              : "Your current business cart"}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-5"
          onSubmit={async (e) => {
            e.preventDefault()
            setFormError("")
            const f = new FormData(e.currentTarget)
            try { await demo.requestQuote(
              String(f.get("title")).trim(),
              String(f.get("message")).trim(),
              product ? [{ productId: product.id, size, quantity }] : undefined
            )
            setOpen(false)
            } catch (error) { setFormError(error instanceof Error ? error.message : "Unable to send your request.") }
          }}
        >
          <Field
            label="Request title"
            id="quote-title"
            name="title"
            required
            maxLength={120}
            placeholder="Essentials for our team"
          />
          <div className="grid gap-2">
            <Label htmlFor="quote-message">What do you need?</Label>
            <Textarea
              id="quote-message"
              name="message"
              required
              rows={4}
              maxLength={2000}
              placeholder="Tell us the quantities, sizes and delivery dates you need."
            />
          </div>
          {formError && <Notice title="Request not sent">{formError}</Notice>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={demo.busy || (!product && !demo.count)}>
              Send request
              <ArrowRight />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
export function AccountTemplateState({ children }: { children: ReactNode }) {
  const demo = useDemo()
  if (demo.accountState === "loading")
    return (
      <div className="grid gap-6" aria-busy="true" aria-label="Loading your account">
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  if (demo.accountState === "empty")
    return (
      <EmptyPanel
        title="Start your collection."
        description="There are no orders in this workspace yet. Discover your next selection."
        href={demo.href("/catalog")}
      />
    )
  if (demo.accountState === "error" || demo.accountState === "revoked")
    return (
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>
            {demo.accountState === "error"
              ? "Your account is temporarily unavailable."
              : "Your access to this company has been removed."}
          </CardTitle>
          <CardDescription className="max-w-lg leading-relaxed">
            {demo.accountState === "error"
              ? "Your data is safe. We could not load your account. Try again in a moment."
              : "Choose another available workspace or contact the merchant. Your cart will not be transferred."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() =>
              demo.accountState === "error"
                ? demo.refresh()
                : demo.setWorkspaceOpen(true)
            }
          >
            {demo.accountState === "error" ? "Try again" : "Choose a workspace"}
          </Button>
        </CardContent>
      </Card>
    )
  return children
}
