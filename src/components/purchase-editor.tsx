"use client"

import { useRef, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useDemo } from "@/lib/demo-store"
import { useProductSearch } from "@/hooks/use-product-search"
import type { ApprovalRequest } from "@/lib/approvals"
import type { Snapshot } from "@/lib/connected-contract"
import type { Product } from "@/lib/data"
import { ProductPhoto, Quantity } from "./shared"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "./ui/sheet"

type ProductRowProps = {
  product: Product
  busy: boolean
  format: (amount: number) => string
  add: (variantId: string, quantity: number) => void
}

function ProductRow({ product, busy, format, add }: ProductRowProps) {
  const variants = product.variants ?? []
  const [choice, choose] = useState(variants[0]?.id)
  const variant = variants.find((v) => v.id === choice) ?? variants[0]
  const step = variant?.quantityMultiple ?? 1
  const [count, setCount] = useState(String(step))
  const quantity = Number(count)
  return (
    <div className="flex items-start gap-4 py-5">
      <div className="aspect-[4/5] w-16 shrink-0 overflow-hidden bg-muted">
        <ProductPhoto product={product} variantId={variant?.id} />
      </div>
      <div className="grid min-w-0 flex-1 gap-3">
        <div>
          <p className="text-sm font-medium">{product.name}</p>
          <p className="text-xs text-muted-foreground">
            {variant
              ? [variant.sku, format(variant.price)].filter(Boolean).join(" · ")
              : "Unavailable"}
          </p>
        </div>
        {variant && (
          <>
            <Select
              disabled={busy}
              value={variant.id}
              onValueChange={(id) => {
                choose(id)
                setCount(String(variants.find((v) => v.id === id)?.quantityMultiple ?? 1))
              }}
            >
              <SelectTrigger className="w-full" aria-label={"Variant for " + product.name}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {variants.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex flex-wrap gap-2">
              <Input
                type="number"
                disabled={busy}
                className="w-24"
                min={step}
                step={step}
                max={10000}
                value={count}
                aria-label={"Quantity for " + product.name}
                onChange={(event) => setCount(event.target.value)}
              />
              <Button
                disabled={
                  busy ||
                  !Number.isSafeInteger(quantity) ||
                  quantity < step ||
                  quantity > 10000 ||
                  quantity % step !== 0
                }
                onClick={() => add(variant.id, quantity)}
              >
                Add
              </Button>
            </div>
            {step > 1 && (
              <p className="text-xs text-muted-foreground">Sold in multiples of {step}</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export function PurchaseEditor({
  request,
  checkout,
}: {
  request: ApprovalRequest
  checkout: string
}) {
  const demo = useDemo()
  const [cart, setCart] = useState<Snapshot["cart"]>()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const lock = useRef(false)
  const search = useProductSearch(query, open)
  const format = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: request.currency_code,
  }).format
  const update = async (
    operation: "read" | "add" | "quantity" | "remove",
    values?: Record<string, unknown>
  ) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      const next = await demo.purchaseCartAction(request.id, operation, values)
      if (next.id !== request.cart_id)
        throw new Error("The purchase has changed. Refresh this request.")
      setCart(next)
      if (operation === "add") toast.success("Product added to this purchase.")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh this request before trying again.")
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <Card data-testid="purchase-editor">
      <CardHeader>
        <CardTitle>{cart ? "Edit purchase" : "Revise this purchase"}</CardTitle>
        <CardDescription>
          Changes are saved to this purchase only. Review delivery and the new total at checkout.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {error && !open && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {!cart ? (
          <Button
            disabled={busy}
            className="justify-self-start"
            onClick={() => void update("read")}
          >
            Edit purchase
          </Button>
        ) : (
          <>
            <Button
              className="justify-self-start"
              disabled={busy}
              variant="outline"
              onClick={() => {
                setOpen(true)
                setQuery("")
              }}
            >
              <Plus />
              Add products
            </Button>
            <div className="divide-y">
              {cart.lines.map((line) => {
                const product = demo.productById(line.productId)
                const title = line.title || product?.name || line.productId
                const step =
                  product?.variants?.find((v) => v.id === line.variantId)?.quantityMultiple ?? 1
                return (
                  <div key={line.id} className="flex flex-wrap items-center gap-4 py-4">
                    {product && (
                      <div className="aspect-[4/5] w-14 overflow-hidden bg-muted">
                        <ProductPhoto product={product} variantId={line.variantId} />
                      </div>
                    )}
                    <div className="min-w-32 flex-1 text-sm">
                      <p className="font-medium">{title}</p>
                      <p className="text-muted-foreground">{line.size}</p>
                    </div>
                    <Quantity
                      label={title}
                      disabled={!line.id || busy}
                      min={step}
                      step={step}
                      max={10000}
                      quantity={line.quantity}
                      onChange={(quantity) =>
                        void update("quantity", { lineId: line.id, quantity })
                      }
                    />
                    <span className="text-sm tabular-nums">
                      {line.total != null ? format(line.total) : "—"}
                    </span>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      disabled={!line.id || busy}
                      aria-label={"Remove " + title}
                      onClick={() => void update("remove", { lineId: line.id })}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )
              })}
              {!cart.lines.length && (
                <p className="py-4 text-sm text-muted-foreground">Add a product to continue.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <span className="text-sm font-medium">Item subtotal · {format(cart.subtotal)}</span>
              <Button disabled={busy || !cart.lines.length} onClick={() => demo.go(checkout)}>
                Continue to checkout
              </Button>
            </div>
          </>
        )}
      </CardContent>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-0 sm:max-w-lg">
          <SheetHeader className="border-b p-6">
            <SheetTitle>Add products</SheetTitle>
            <SheetDescription>
              Choose products for this purchase. Your shopping cart stays unchanged.
            </SheetDescription>
            <Input
              aria-label="Search products"
              placeholder="Search products…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </SheetHeader>
          <div className="min-h-0 flex-1 divide-y overflow-y-auto px-6">
            {search.loading ? (
              <p role="status" className="py-6 text-sm">
                Searching…
              </p>
            ) : search.error ? (
              <p role="alert" className="py-6 text-sm">
                {search.error}
              </p>
            ) : !search.products.length ? (
              <p className="py-6 text-sm">No matching products.</p>
            ) : (
              search.products.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  busy={busy}
                  format={format}
                  add={(variantId, quantity) =>
                    void update("add", {
                      intentId: crypto.randomUUID(),
                      lines: [{ productId: product.id, variantId, quantity }],
                    })
                  }
                />
              ))
            )}
          </div>
          <SheetFooter className="border-t p-6">
            <p aria-live="polite" className="text-sm font-medium">
              Item subtotal · {format(cart?.subtotal ?? 0)}
            </p>
            <Button disabled={busy} onClick={() => setOpen(false)}>
              Done
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </Card>
  )
}
