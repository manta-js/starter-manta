"use client"

import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react"
import { useDemo } from "@/lib/demo-store"
import { money } from "@/lib/data"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Toaster } from "@/components/ui/sonner"
import { EmptyPanel, ProductPhoto, Quantity, QuoteRequest } from "./shared"
import { CartRecoveryWidget } from "./recovery"

export function PrototypeBar() {
  const demo = useDemo()
  return (
    <div
      className="sticky top-0 z-50 border-b bg-neutral-950 text-white"
      data-testid="prototype-bar"
    >
      <div className="page-width flex h-10 items-center justify-between gap-3">
        <div className="hidden items-center gap-3 sm:flex">
          <span className="text-xs font-medium tracking-wide">MANTA · MEDUSA</span>
          <span className="hidden text-xs text-neutral-400 lg:inline">Connected test environment</span>
        </div>
        <div
          className="flex items-center rounded-md bg-white/10 p-0.5"
          role="group"
          aria-label="Store environment"
        >
          {(
            [
              ["b2c", "B2C"],
              ["mixed", "B2C + B2B"],
              ["b2b", "B2B"],
            ] as const
          ).map(([mode, label]) => (
            <Button
              key={mode}
              disabled={demo.busy || !demo.deployments[mode] || mode === demo.mode}
              size="xs"
              variant={mode === demo.mode ? "secondary" : "ghost"}
              aria-pressed={mode === demo.mode}
              className={
                mode === demo.mode
                  ? "bg-white text-black hover:bg-white"
                  : "text-neutral-300 hover:bg-white/10 hover:text-white"
              }
              onClick={() => demo.changeMode(mode)}
            >
              {label}
            </Button>
          ))}
        </div>

      </div>
    </div>
  )
}
export function Overlays() {
  const demo = useDemo()
  return (
    <>
      <Toaster theme="light" position="bottom-right" closeButton />
      <Sheet open={demo.cartOpen} onOpenChange={demo.setCartOpen}>
        <SheetContent className="flex w-full flex-col gap-0 sm:max-w-lg">
          <SheetHeader className="border-b p-6">
            <SheetTitle className="flex items-center gap-3">
              Your selection<Badge variant="secondary">{demo.count}</Badge>
            </SheetTitle>
            <SheetDescription>
              {demo.business ? `${demo.company?.name} · Business cart` : "Your personal cart"}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-6">
            <CartRecoveryWidget />
            {!demo.count ? (
              <EmptyPanel
                title="Your cart is still empty."
                description="Start with a piece that feels like you."
                href={demo.href("/catalog")}
              />
            ) : (
              <div className="grid gap-6">
                {demo.lines.map((line, index) => {
                  const p = demo.productById(line.productId)
                  return (
                    (
                      <div
                        key={`${line.productId}-${line.size}`}
                        className="grid grid-cols-[80px_1fr_auto] items-start gap-4"
                      >
                        <div className="aspect-[4/5] overflow-hidden bg-muted">
                          {p && <ProductPhoto product={p} />}
                        </div>
                        <div className="grid gap-2">
                          <p className="text-sm font-medium leading-5">{p?.name ?? line.productId}</p>
                          <p className="text-xs text-muted-foreground">
                            {p?.color} · {line.size}
                          </p>
                          <Quantity
                            quantity={line.quantity}
                            disabled={demo.busy || demo.recovery.pending}
                            label={p?.name ?? line.productId}
                            onChange={(quantity) => demo.updateQuantity(index, quantity)}
                          />
                        </div>
                        <div className="grid justify-items-end gap-3">
                          <p className="text-sm font-medium">
                            {line.total == null ? "—" : money(line.total)}
                          </p>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${p?.name ?? line.productId}`}
                            disabled={demo.busy || demo.recovery.pending}
                            onClick={() => demo.updateQuantity(index, 0)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                    )
                  )
                })}

              </div>
            )}
          </div>
          {!!demo.count && (
            <SheetFooter className="gap-4 border-t p-6">
              <div className="flex items-center justify-between text-base font-medium">
                <span>Subtotal</span>
                <span>{money(demo.subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Delivery and tax are confirmed at checkout.
              </p>
              <Button size="lg" disabled={demo.busy || demo.recovery.pending} onClick={() => demo.go(demo.href("/checkout"))}>
                Continue to checkout
                <ArrowRight />
              </Button>
              <QuoteRequest />
              <Button variant="ghost" onClick={() => demo.setCartOpen(false)}>
                Continue shopping
              </Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
      <CommandDialog open={demo.searchOpen} onOpenChange={demo.setSearchOpen}>
        <CommandInput placeholder="Search products…" />
        <CommandList className="max-h-96">
          <CommandEmpty>No products found. Try a tee or sweatshirt.</CommandEmpty>
          <CommandGroup heading="Products">
            {demo.products.map((product) => (
              <CommandItem
                key={product.id}
                value={`${product.name} ${product.category}`}
                onSelect={() => demo.go(demo.href(`/products/${product.id}`))}
                className="gap-4 p-3"
              >
                <div className="h-16 w-12 shrink-0 overflow-hidden rounded-sm bg-muted">
                  <ProductPhoto product={product} />
                </div>
                <div className="flex-1">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-xs text-muted-foreground">{product.collection}</p>
                </div>
                <span className="text-sm">{money(demo.price(product.id))}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      <Dialog open={demo.workspaceOpen} onOpenChange={demo.setWorkspaceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Open business workspace</DialogTitle>
            <DialogDescription>
              Choose the company you want to buy for. Its cart and order history stay separate.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            {!demo.companies.length && <p className="text-sm text-muted-foreground">No approved company workspace is available for this account.</p>}
            {demo.companies.map((company) => (
              <Button
                key={company.id}
                variant="outline"
                className="h-auto justify-start gap-4 px-4 py-4 text-left"
                onClick={() => demo.switchCompany(company.id)}
              >
                <Badge variant="secondary" className="size-10 justify-center rounded-md">
                  {company.initials}
                </Badge>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{company.name}</span>
                  <span className="block text-xs leading-5 font-normal text-muted-foreground">
                    Authorized workspace
                  </span>
                </span>
                <ArrowRight className="size-4" />
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
export function CartButton() {
  const demo = useDemo()
  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={`Open cart, ${demo.count} items`}
      onClick={() => demo.setCartOpen(true)}
    >
      <ShoppingBag className="size-5" />
      {demo.count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
          {demo.count > 99 ? "99+" : demo.count}
        </span>
      )}
    </Button>
  )
}
