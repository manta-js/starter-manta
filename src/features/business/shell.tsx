"use client"
import {proposalAccountMetric} from "@manta/features.client"
import {composition} from "@manta/manifest"
import Link from "next/link"
import {type ReactNode, useEffect, useRef, useState} from "react"
import {ArrowRight, Check, ChevronDown, FileText, Handshake, LogOut, MapPin, Package, Repeat2, Search, UserRound, Users, Building2} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Badge} from "@/components/ui/badge"
import {Avatar, AvatarFallback} from "@/components/ui/avatar"
import {Separator} from "@/components/ui/separator"
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger} from "@/components/ui/dropdown-menu"
import {Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar} from "@/components/ui/sidebar"
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from "@/components/ui/breadcrumb"
import {Brand} from "@/components/shared"
import {CartButton} from "@/components/overlays"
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
function usePendingApprovals() {
  const demo = useDemo()
  const enabled = composition.plugins.includes("approvals" as never) &&
    demo.business && demo.company?.role === "admin" && demo.extensions.approvals?.read
  const scope = demo.scope
  const account = demo.customer?.id
  const api = useRef(demo.approvalAction)
  const [badge, setBadge] = useState<{scope: string; account: string; count: number}>()
  useEffect(() => { api.current = demo.approvalAction }, [demo.approvalAction])
  useEffect(() => {
    if (!enabled || !account) return
    let current: AbortController | undefined
    const refresh = () => {
      current?.abort()
      const request = new AbortController()
      current = request
      void api.current("index", {status: "pending"}, {signal: request.signal})
        .then(page => {
          if (!request.signal.aborted && Number.isSafeInteger(page.count)) {
            setBadge({scope, account, count: Number(page.count)})
          }
        })
        .catch(() => { if (!request.signal.aborted) setBadge(undefined) })
    }
    refresh()
    window.addEventListener("focus", refresh)
    window.addEventListener("approval-decision", refresh)
    return () => {
      current?.abort()
      window.removeEventListener("focus", refresh)
      window.removeEventListener("approval-decision", refresh)
    }
  }, [enabled, scope, account, demo.pathname])
  return enabled && badge && badge.scope === scope && badge.account === account ? badge.count : 0
}

function WorkspaceNavigation() {
  const demo = useDemo()
  const { setOpenMobile } = useSidebar()
  const pendingCount = usePendingApprovals()
  const proposalCount = proposalAccountMetric(demo.commercial, demo.scope, demo.business && demo.salesProposals)?.value ?? 0
  const links = [
    { path: "/catalog", label: "Catalog", icon: Package },
    { path: "/reorder", label: "Reorder", icon: Repeat2 },
    ...(composition.plugins.includes("lists" as never)&&composition.lists.company?[{path:"/lists",label:"Company lists",icon:FileText}]:[]),
    ...(composition.plugins.includes("lists" as never)&&composition.lists.templates?[{path:"/product-lists",label:"Product lists",icon:FileText}]:[]),
    { path: "/orders", label: "Orders", icon: Package },
    ...(composition.plugins.includes("sales-proposals" as never) && demo.salesProposals ? [{ path: "/sales-proposals", label: "Proposals", icon: Handshake }] : []),
    ...(composition.plugins.includes("approvals" as never)?[{path:"/approvals",label:"Approvals",icon:FileText}]:[]),
    { path: "/settings", label: "Company account", icon: Building2 },
    { path: "/team", label: "Team", icon: Users },
    { path: "/addresses", label: "Addresses", icon: MapPin },
  ]
  return (
    <SidebarMenu>
      {links.map(({ path, label, icon: Icon }) => {
        const reviewCount = path === "/approvals" ? pendingCount : path === "/sales-proposals" ? proposalCount : 0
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
                aria-description={reviewCount > 0 ? `${reviewCount} ready for review` : undefined}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="size-4" />
                <span>{label}</span>
                {reviewCount > 0 && (
                  <span
                    aria-hidden="true"
                    data-testid={path === "/approvals" ? "approval-review-count" : "proposal-review-count"}
                    className={`ms-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-xs font-medium tabular-nums ${active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"}`}
                  >
                    {reviewCount > 99 ? "99+" : reviewCount}
                  </span>
                )}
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
        "sales-proposals": "Proposals",
        overview: "Overview",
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
