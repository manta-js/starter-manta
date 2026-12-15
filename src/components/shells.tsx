"use client"

import Link from "next/link"
import Image from "next/image"
import { useState, type ReactNode } from "react"
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  FileText,
  Handshake,
  Heart,
  LogOut,
  MapPin,
  Menu,
  Package,
  Repeat2,
  Search,
  UserRound,
  Users,
  Building2,
} from "lucide-react"
import { useDemo } from "@/lib/demo-store"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Brand } from "./shared"
import { CartButton } from "./overlays"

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
                  {demo.mode !== "b2c" && (
                    <Button
                      variant="outline"
                      className="mt-4 justify-between"
                      onClick={() => {
                        setMobile(false)
                        if (demo.signedIn) demo.setWorkspaceOpen(true)
                        else demo.go("/login")
                      }}
                    >
                      Business workspace
                      <ArrowRight />
                    </Button>
                  )}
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
            {demo.mode !== "b2c" && (
              <Button
                variant="outline"
                size="sm"
                className="mr-2 hidden lg:inline-flex"
                aria-label="Business workspace"
                onClick={() => (demo.signedIn ? demo.setWorkspaceOpen(true) : demo.go("/login"))}
              >
                <Building2 className="size-4 xl:hidden" />
                <span className="hidden xl:inline">Business workspace</span>
                <ChevronDown className="hidden size-3 xl:block" />
              </Button>
            )}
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
            {!identityOnly && demo.mode!=="b2b" && demo.extensions.listSettings?.enabled && demo.extensions.listSettings.personal_enabled && <Button asChild variant="ghost" size="icon"><Link href={demo.signedIn?"/wishlist":"/login"} aria-label="Your wishlist"><Heart className="size-5"/></Link></Button>}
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

function WorkspaceSwitcher() {
  const demo = useDemo()
  const { setOpenMobile } = useSidebar()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-auto w-full justify-start gap-3 px-3 py-3 text-left"
          aria-label={`Switch workspace: ${demo.company?.name}`}
          data-testid="workspace-switcher"
        >
          <Avatar className="size-8 rounded-md">
            <AvatarFallback className="rounded-md border bg-neutral-50 text-xs font-medium">
              {demo.company?.initials}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs leading-4 font-medium">
              {demo.company?.name}
            </span>
            <span className="block text-xs leading-4 font-normal text-muted-foreground">
              Business workspace
            </span>
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56"
      >
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Switch workspace
        </DropdownMenuLabel>
        {demo.companies.map((company) => (
          <DropdownMenuItem
            key={company.id}
            onSelect={() => {
              setOpenMobile(false)
              demo.switchCompany(company.id)
            }}
            className="gap-3 py-2.5"
          >
            <Avatar className="size-6 rounded-sm">
              <AvatarFallback className="rounded-sm text-xs">{company.initials}</AvatarFallback>
            </Avatar>
            <span className="flex-1">{company.name}</span>
            {company.id === demo.company?.id && <Check className="size-3.5" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            setOpenMobile(false)
            demo.go("/account")
          }}
        >
          <UserRound />
          Personal account
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
function WorkspaceNavigation() {
  const demo = useDemo()
  const { setOpenMobile } = useSidebar()
  const links = [
    { path: "/catalog", label: "Catalog", icon: Package },
    { path: "/reorder", label: "Reorder", icon: Repeat2 },
    ...(demo.extensions.lists?.read&&demo.extensions.listSettings?.enabled&&demo.extensions.listSettings.company_enabled?[{path:"/lists",label:"Company lists",icon:FileText}]:[]),
    ...(demo.extensions.lists?.read&&demo.extensions.listSettings?.enabled&&demo.extensions.listSettings.templates_enabled?[{path:"/product-lists",label:"Product lists",icon:FileText}]:[]),
    { path: "/orders", label: "Orders", icon: Package },
    ...(demo.quotation ? [{ path: "/quotes", label: "Quotes", icon: FileText }] : []),
    ...(demo.salesProposals ? [{ path: "/proposals", label: "Proposals", icon: Handshake }] : []),
    { path: "/settings", label: "Company account", icon: Building2 },
    { path: "/team", label: "Team", icon: Users },
    ...(demo.extensions.approvals?.read?[{path:"/approvals",label:"Approvals",icon:FileText}]:[]),
    { path: "/addresses", label: "Addresses", icon: MapPin },
  ]
  return (
    <SidebarMenu>
      {links.map(({ path, label, icon: Icon }) => {
        const href = demo.href(path)
        const active =
          demo.pathname === href ||
          demo.pathname.startsWith(`${href}/`) ||
          (path === "/catalog" && demo.pathname.includes("/products/"))
        return (
          <SidebarMenuItem key={path}>
            <SidebarMenuButton
              asChild
              isActive={active}
              className="h-11 px-3 data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
            >
              <Link
                href={href}
                onClick={() => setOpenMobile(false)}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="size-4" />
                <span>{label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}
function WorkspaceFrame({ children }: { children: ReactNode }) {
  const demo = useDemo()
  const { setOpenMobile } = useSidebar()
  const part = demo.pathname.split("/")[3] ?? "catalog"
  const title =
    (
      {
        catalog: "Catalog",
        products: "Product",
        reorder: "Reorder",
        lists: "Lists",
        orders: "Orders",
        quotes: "Quotes",
        proposals: "Proposals",
        settings: "Company account",
        team: "Team",
        approvals: "Approvals",
        addresses: "Addresses",
        checkout: "Checkout",
      } as Record<string, string>
    )[part] ?? "Company account"
  return (
    <>
      <Sidebar collapsible="offcanvas" className="border-r">
        <SidebarHeader className="gap-6 px-4 pt-6 pb-3">
          <div className="flex items-center gap-3 px-2">
            <Brand href={demo.href("/catalog")} />
            <Badge
              variant="outline"
              className="rounded-sm text-xs font-normal text-muted-foreground"
            >
              PRO
            </Badge>
          </div>
          <div className="space-y-2">
            <p className="eyebrow px-2 text-xs">Your workspace</p>
            <WorkspaceSwitcher />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-4">
            <SidebarGroupContent>
              <WorkspaceNavigation />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-1 px-4 pb-4">
          <Separator className="mb-3" />
          <div className="flex items-center gap-2 px-2 py-2" data-testid="workspace-contact">
            <Avatar className="size-8">
              <AvatarFallback className="bg-muted text-xs">{`${demo.customer?.firstName?.[0] ?? ""}${demo.customer?.lastName?.[0] ?? ""}`}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-xs leading-4 font-medium">{[demo.customer?.firstName, demo.customer?.lastName].filter(Boolean).join(" ")}</p>
              <p className="truncate text-xs leading-4 text-muted-foreground">
                {demo.company?.name}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            className="h-9 justify-start gap-3 px-2 text-xs font-normal"
            onClick={() => {
              setOpenMobile(false)
              demo.go("/account")
            }}
          >
            <UserRound className="size-4" />
            Personal account
            <ArrowRight className="ml-auto size-3.5" />
          </Button>
          <Button
            variant="ghost"
            className="h-8 justify-start gap-3 px-2 text-xs font-normal text-muted-foreground"
            onClick={demo.signOut}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset
        id="main"
        tabIndex={-1}
        className="min-w-0 bg-neutral-50/60"
        data-testid="business-layout"
      >
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4 sm:px-6 lg:px-8">
          <SidebarTrigger className="md:hidden" aria-label="Open workspace navigation" />
          <div className="mr-auto md:hidden">
            <Brand href={demo.href("/catalog")} />
          </div>
          <Button
            variant="outline"
            className="h-9 w-9 justify-start gap-2 border-0 bg-transparent px-2 text-xs font-normal text-muted-foreground md:w-72 md:border md:bg-muted/50 md:px-3"
            onClick={() => demo.setSearchOpen(true)}
            aria-label="Search products"
          >
            <Search className="size-4" />
            <span className="hidden md:inline">Search products</span>
          </Button>
          <div className="ml-auto flex items-center gap-4">
            <span className="hidden text-xs text-muted-foreground sm:inline">EUR</span>
            <CartButton />
          </div>
        </header>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="px-4 pt-5 sm:px-6 lg:px-8">
            <Breadcrumb>
              <BreadcrumbList className="gap-1.5 text-xs">
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href={demo.href("/settings")}>{demo.company?.name}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                {title !== "Company account" && (
                  <>
                    <BreadcrumbItem>
                      <BreadcrumbLink asChild>
                        <Link href={demo.href("/settings")}>Company account</Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                  </>
                )}
                <BreadcrumbItem>
                  <BreadcrumbPage>{title}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="min-w-0 flex-1 p-4 pt-6 sm:p-6 lg:p-8 lg:pt-6">{children}</div>
          <footer className="flex flex-wrap justify-between gap-4 border-t px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
            <span>Manta for business</span>
            <div className="flex gap-4">
              <Link href="/help">Help</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/privacy">Privacy</Link>
            </div>
          </footer>
        </div>
      </SidebarInset>
    </>
  )
}
export function BusinessShell({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <WorkspaceFrame>{children}</WorkspaceFrame>
    </SidebarProvider>
  )
}
