"use client"
import {BusinessWorkspaceButton} from "@manta/features.client"
import {composition} from "@manta/manifest"
import Link from "next/link"
import Image from "next/image"
import {useState, type ReactNode} from "react"
import {ArrowUpRight, Heart, Menu, Search, UserRound} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Card, CardContent} from "@/components/ui/card"
import {Separator} from "@/components/ui/separator"
import {NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle} from "@/components/ui/navigation-menu"
import {Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger} from "@/components/ui/sheet"
import {Brand} from "./shared"
import {CartButton} from "./overlays"
const shopGroups = [
  {
    title: "The collection",
    links: [
      ["Shop all", "/catalog"],
      ["T shirts", "/catalog?category=T%20shirts"],
      ["Sweatshirts", "/catalog?category=Sweatshirts"],
      ["Trousers", "/catalog?category=Trousers"],
    ],
  },
  {
    title: "The stories",
    links: [
      ["The essentials", "/catalog"],
      ["Studio 09", "/catalog?collection=Studio%2009"],
      ["The journal", "/journal"],
    ],
  },
  {
    title: "Here to help",
    links: [
      ["Delivery and returns", "/help"],
      ["Our approach", "/about"],
      ["Your account", "/account"],
    ],
  },
]
export function StoreHeader({ identityOnly = false }: { identityOnly?: boolean }) {
  const demo = useDemo()
  const [mobile, setMobile] = useState(false)
  const [menu, setMenu] = useState("")
  return (
    <>
      {!identityOnly && (
        <div className="bg-muted px-4 py-2 text-center text-xs tracking-wide">
          {demo.mode === "b2b"
            ? "The business collection. Access for approved companies."
            : "Everyday essentials. Delivery options confirmed at checkout."}
        </div>
      )}
      <header className="relative z-30 border-b bg-background" data-testid="store-header">
        <div className="page-width relative grid h-20 grid-cols-[1fr_auto] items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
          <div className="flex items-center gap-3">
            <Sheet open={mobile} onOpenChange={setMobile}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Open store navigation"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-full sm:max-w-sm">
                <SheetHeader className="border-b p-6">
                  <SheetTitle>
                    <Brand />
                  </SheetTitle>
                  <SheetDescription>Everyday essentials, by Manta.</SheetDescription>
                </SheetHeader>
                <div className="grid gap-1 p-4">
                  {(identityOnly || demo.mode === "b2b"
                    ? [
                        ["Personal account", "/account"],
                        ["Sign in", "/login"],
                        ["Help", "/help"],
                      ]
                    : [
                        ["Shop the collection", "/catalog"],
                        ["The essentials", "/catalog"],
                        ["The journal", "/journal"],
                        ["Our approach", "/about"],
                        ["Your account", "/account"],
                      ]
                  ).map(([label, href]) => (
                    <Button
                      key={label}
                      asChild
                      variant="ghost"
                      className="h-12 justify-start text-base"
                      onClick={() => setMobile(false)}
                    >
                      <Link href={href}>{label}</Link>
                    </Button>
                  ))}
                  <BusinessWorkspaceButton mobile onNavigate={()=>setMobile(false)}/>
                </div>
              </SheetContent>
            </Sheet>
            <Brand href={identityOnly ? "/account" : "/"} />
          </div>
          <NavigationMenu
            viewport={false}
            value={menu}
            onValueChange={setMenu}
            className="static hidden max-w-none lg:flex"
            aria-label="Store navigation"
          >
            <NavigationMenuList>
              {demo.mode !== "b2b" && !identityOnly && (
                <NavigationMenuItem className="static">
                  <NavigationMenuTrigger data-testid="collection-trigger">
                    Collection
                  </NavigationMenuTrigger>
                  <NavigationMenuContent
                    className="absolute right-4 left-4 mt-0 w-auto rounded-b-md p-6 md:w-auto lg:right-10 lg:left-10 group-data-[viewport=false]/navigation-menu:mt-0"
                    data-testid="mega-menu"
                  >
                    <div className="grid grid-cols-[1fr_1fr_1fr_280px] xl:grid-cols-[1fr_1fr_1fr_360px] gap-8">
                      {shopGroups.map((group) => (
                        <div key={group.title} className="space-y-3">
                          <p className="eyebrow px-3">{group.title}</p>
                          <div className="grid gap-1">
                            {group.links.map(([label, href]) => (
                              <NavigationMenuLink
                                key={label}
                                asChild
                                onClick={() => setMenu("")}
                                className="px-3 py-2.5 text-sm"
                              >
                                <Link href={href}>{label}</Link>
                              </NavigationMenuLink>
                            ))}
                          </div>
                        </div>
                      ))}
                      <NavigationMenuLink asChild className="p-0" onClick={() => setMenu("")}>
                        <Link href={demo.products[1] ? `/products/${demo.products[1].id}` : "/catalog"} data-testid="menu-highlight">
                          <Card className="gap-0 overflow-hidden rounded-md border-0 bg-muted py-0 shadow-none">
                            <div className="relative aspect-[4/3] overflow-hidden">
                              <Image
                                src="/media/manta-editorial.webp"
                                alt="The Manta studio collection"
                                fill
                                unoptimized
                                className="object-cover object-right"
                                sizes="360px"
                              />
                            </div>
                            <CardContent className="space-y-2 bg-neutral-100 p-4">
                              <p className="eyebrow">Studio 09</p>
                              <p className="text-base leading-6 font-medium">
                                The studio sweatshirt.
                              </p>
                              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                                Discover the piece
                                <ArrowUpRight className="size-3" />
                              </span>
                            </CardContent>
                          </Card>
                        </Link>
                      </NavigationMenuLink>
                    </div>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              )}
              {(identityOnly || demo.mode === "b2b"
                ? [
                    ["Your account", "/account"],
                    ["Help", "/help"],
                  ]
                : [
                    ["The essentials", "/catalog"],
                    ["Journal", "/journal"],
                    ["Our approach", "/about"],
                  ]
              ).map(([label, href]) => (
                <NavigationMenuItem key={href}>
                  <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                    <Link href={href} aria-current={demo.pathname === href ? "page" : undefined}>
                      {label}
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <BusinessWorkspaceButton />
            {!identityOnly && demo.mode !== "b2b" && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Search products"
                onClick={() => demo.setSearchOpen(true)}
              >
                <Search className="size-5" />
              </Button>
            )}
            <Button asChild variant="ghost" size="icon">
              <Link href={demo.signedIn ? "/account" : "/login"} aria-label="Your account">
                <UserRound className="size-5" />
              </Link>
            </Button>
            {!identityOnly && demo.mode!=="b2b" && composition.plugins.includes("lists" as never) && composition.lists.personal && <Button asChild variant="ghost" size="icon"><Link href={demo.signedIn?"/wishlist":"/login"} aria-label="Your wishlist"><Heart className="size-5"/></Link></Button>}
            {!identityOnly && demo.mode !== "b2b" && <CartButton />}
          </div>
        </div>
      </header>
    </>
  )
}
export function StoreFooter({ identityOnly = false }: { identityOnly?: boolean }) {
  return (
    <footer className="mt-auto border-t bg-neutral-50">
      <div className="page-width py-10">
        <div className="grid gap-8 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-4">
            <Brand />
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">
              {identityOnly
                ? "Your profile and your business workspaces, in one place."
                : "Fewer pieces. More possibilities. A collection for everyday life."}
            </p>
          </div>
          {[
            {
              title: "Discover",
              links: identityOnly
                ? [
                    ["Your account", "/account"],
                    ["Our approach", "/about"],
                  ]
                : [
                    ["The collection", "/catalog"],
                    ["The journal", "/journal"],
                    ["Our approach", "/about"],
                  ],
            },
            {
              title: "Here to help",
              links: [
                ["Help and delivery", "/help"],
                ["Privacy", "/privacy"],
                ["Terms", "/terms"],
              ],
            },
          ].map((group) => (
            <div key={group.title} className="space-y-3">
              <p className="eyebrow">{group.title}</p>
              <div className="grid justify-items-start">
                {group.links.map(([label, href]) => (
                  <Button
                    asChild
                    key={href}
                    variant="link"
                    className="h-8 p-0 text-xs font-normal text-muted-foreground"
                  >
                    <Link href={href}>{label}</Link>
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Separator className="my-8" />
        <div className="flex flex-wrap justify-between gap-4 text-xs text-muted-foreground">
          <span>© 2026 Manta</span>
          <span>English · EUR €</span>
        </div>
      </div>
    </footer>
  )
}
export function StoreShell({
  children,
  identityOnly = false,
}: {
  children: ReactNode
  identityOnly?: boolean
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <StoreHeader identityOnly={identityOnly} />
      <main id="main" className="min-w-0 flex-1">
        {children}
      </main>
      <StoreFooter identityOnly={identityOnly} />
    </div>
  )
}
