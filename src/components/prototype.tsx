"use client"

import {SalesProposalsPage, ApprovalsPage, ApprovalLanding} from "@manta/features.client"
import {ListsPage} from "@manta/features.client"
import {Suspense} from "react"
import {usePathname} from "next/navigation"
import {PrivateTokenCapture} from "@/hooks/use-private-token"
import {useDemo, PurchaseCheckoutBoundary} from "@/lib/demo-store"
import {canShop} from "@/lib/commerce"
import {Button} from "@/components/ui/button"
import {Skeleton} from "@/components/ui/skeleton"
import {StoreShell} from "./shells"
import {BusinessShell, CompanyOverview, CompanyAccount, OrdersPage, ReorderPage, TeamPage, BusinessInvitationPage, BusinessRegistrationPage} from "@manta/features.client"
import {Overlays} from "./overlays"
import {AddressPage, PersonalAccount} from "./accounts"
import {CatalogPage, CheckoutPage, HomePage, OrderDetailPage, ProductPage} from "./storefront"
import {AboutPage, HelpPage, JournalPage, LegalPage, LoginPage, NotFoundPage, RegisterPage, PasswordRecoveryPage} from "./content"
import {composition} from "@manta/manifest"
import {EmptyPanel} from "./shared"
function Boot() {
  return (
    <div
      className="page-width grid min-h-screen content-start gap-8 py-10"
      aria-label="Loading Manta"
    >
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-96 w-full" />
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  )
}
function Router() {
  const demo = useDemo()
  const path = usePathname()
  if (!demo.ready) return demo.error ? <div className="page-width py-12"><EmptyPanel title="Store unavailable." description={demo.error} /><div className="mt-4 flex gap-3"><Button onClick={() => demo.refresh()} disabled={demo.busy}>Try again</Button><Button variant="outline" onClick={() => demo.go("/account")}>Return to personal account</Button></div></div> : <Boot />
  const businessPath = path.startsWith("/business/")
  const segments = path.split("/").filter(Boolean)
  const unknownCompany = businessPath && demo.mode!=="b2c" && !demo.companyById(segments[1] ?? "")
  const business = businessPath && demo.signedIn && demo.mode !== "b2c" && !unknownCompany
  const section = businessPath ? (segments[2] ?? "overview") : (segments[0] ?? "home")
  const productId = businessPath ? segments[3] : segments[1]
  let content
  const commerce = ["home", "catalog", "products", "checkout", "orders"].includes(section)
  if (unknownCompany)
    content = (
      <EmptyPanel
        title="Workspace not available."
        description="This workspace may have been removed or your access revoked. Return to your personal account to choose an authorized workspace."
        href="/account"
        action="Back to your account"
      />
    )
  else if (businessPath && demo.mode === "b2c") content=<NotFoundPage />
  else if (businessPath && !demo.signedIn) content = <LoginPage />
  else if (!businessPath && demo.mode === "b2b" && commerce)
    content = demo.signedIn ? <PersonalAccount /> : <LoginPage />
  else if (!canShop(demo.mode, demo.scope) && commerce) content = <PersonalAccount />
  else if (section === "home") content = <HomePage />
  else if (section === "catalog") content = <CatalogPage key={`${demo.scope}-${path}`} />
  else if (section === "products") {
    const product = demo.productById(productId ?? "")
    content = product ? (
      <ProductPage key={`${demo.scope}-${product.id}`} product={product} />
    ) : (
      <NotFoundPage />
    )
  } else if (section === "checkout") content = <PurchaseCheckoutBoundary><CheckoutPage /></PurchaseCheckoutBoundary>
  else if (section === "orders")
    content = productId ? (
      <OrderDetailPage id={productId} />
    ) : business ? (
      <OrdersPage />
    ) : (
      <PersonalAccount section="orders" />
    )
  else if (section === "account")
    content = demo.signedIn ? <PersonalAccount section={segments[1]} /> : <LoginPage />
  else if (section === "forgot-password" || section === "reset-password") content = <PasswordRecoveryPage key={path} reset={section === "reset-password"} />
  else if (section === "login") content = demo.signedIn ? <PersonalAccount /> : <LoginPage />
  else if (section === "register" && demo.mode !== "b2b") content = <RegisterPage />
  else if (section === "business-invitation" && demo.mode !== "b2c") content = <BusinessInvitationPage />
  else if (composition.plugins.includes("approvals" as never) && section === "business-approvals" && demo.mode !== "b2c") content = <ApprovalLanding/>
  else if (composition.plugins.includes("approvals" as never) && business && section === "approvals") content = <ApprovalsPage key={demo.scope}/>
  else if (section === "business-access" && demo.mode !== "b2c") content = <BusinessRegistrationPage business />
  else if (composition.plugins.includes("lists" as never) && ((business && section === "lists" && composition.lists.company) || (!business && section === "wishlist" && composition.lists.personal) || (business && section === "product-lists" && composition.lists.templates))) content = <ListsPage key={`${demo.scope}-${section}-${productId||"index"}`} id={productId} templatesPage={section==="product-lists"} />
  else if (business && section === "overview") content = <CompanyOverview />
  else if (business && section === "settings") content = <CompanyAccount />
  else if (business && section === "reorder") content = <ReorderPage key={demo.company?.id} />
  else if (composition.plugins.includes("sales-proposals" as never) && business && demo.salesProposals && section === "sales-proposals") content = <SalesProposalsPage />
  else if (business && section === "team") content = <TeamPage key={demo.company?.id} />
  else if (business && section === "addresses") content = <AddressPage />
  else if (section === "journal") content = <JournalPage storyId={segments[1]} />
  else if (section === "about") content = <AboutPage />
  else if (section === "help") content = <HelpPage />
  else if (section === "privacy" || section === "terms")
    content = <LegalPage privacy={section === "privacy"} />
  else content = <NotFoundPage />
  return (
    <div data-testid="react-prototype" data-mode={demo.mode} aria-busy={demo.busy}>
      {demo.error && <div role="alert" className="border-b bg-muted px-6 py-3 text-sm">{demo.error}</div>}
      {demo.extensions.productRuleError && <div role="alert" className="border-b bg-muted px-6 py-3 text-sm">Variant lots unavailable. {demo.extensions.productRuleError}</div>}
      <a
        href="#main"
        className="sr-only fixed top-2 left-2 z-[100] rounded-md bg-background px-4 py-2 focus:not-sr-only"
      >
        Skip to content
      </a>
      {business ? (
        <BusinessShell>{content}</BusinessShell>
      ) : (
        <StoreShell identityOnly={demo.mode === "b2b"}>{content}</StoreShell>
      )}
      <Overlays />
    </div>
  )
}
export default function MantaPrototype() {
  const path = usePathname()
  return (
    <Suspense fallback={<Boot />}>
      {["/business-invitation", "/reset-password"].includes(path) && <PrivateTokenCapture />}
      <Router />
    </Suspense>
  )
}
