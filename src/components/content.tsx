"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { validInvitationToken, invitationFailure, type InvitationFailure } from "@/lib/invitation-state"
import { usePrivateToken } from "@/hooks/use-private-token"
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react"
import { useDemo } from "@/lib/demo-store"
import { stories } from "@/lib/data"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Field, Notice, PageHeader } from "./shared"

export function LoginPage({invitationToken}:{invitationToken?:string}={}) {
  const demo = useDemo()
  const [formError, setFormError] = useState<string | null>(null)
  return (
    <section className="grid min-h-[680px] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-neutral-900 p-12 text-white lg:flex lg:flex-col lg:justify-end">
        <Image
          src="/media/manta-editorial.webp"
          alt="Two models in the original Manta collection"
          fill
          unoptimized
          priority
          className="object-cover grayscale brightness-50"
        />
        <div className="relative space-y-5">
          <p className="text-xs tracking-widest uppercase">
            Manta {demo.mode === "b2b" ? "for business" : "essentials"}
          </p>
          <h2 className="display text-5xl leading-tight">
            Your essentials.
            <br />
            Your space.
          </h2>
          <p className="max-w-sm text-sm leading-6 text-neutral-300">
            {demo.mode === "b2b"
              ? "Your catalog, your company terms and your team in one workspace."
              : "Your orders and your profile, in one place."}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm space-y-6">
          <PageHeader
            eyebrow={demo.mode === "b2b" ? "Business access only" : "Welcome to Manta"}
            title="Welcome back."
            description="Sign in to your Manta account."
            compact
          />
          <form
            className="grid gap-5"
            onSubmit={async (e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              setFormError(null)
              try {
                await demo.login(String(form.get("email")).trim(), String(form.get("password")),invitationToken)
              }
              catch (error) { setFormError(error instanceof Error ? error.message : "Could not sign in.") }
            }}
            data-testid="login-form"
          >
            <Field
              id="login-email"
              label="Email address"
              type="email"
              name="email"
              autoComplete="username"
              placeholder="you@company.com"
              required
            />
            <Field
              id="login-password"
              label="Password"
              type="password"
              name="password"
              autoComplete="current-password"
              minLength={8}
              required
            />
            {formError && <div role="alert"><Notice title="Could not sign in">{formError}</Notice></div>}
            <Button type="submit" size="lg" className="w-full" disabled={demo.busy}>
              Sign in
              <ArrowRight />
            </Button>
          </form>
          <Button asChild variant="link" className="h-auto p-0 text-xs"><Link href="/forgot-password">Forgot your password?</Link></Button>
          <div className="space-y-3 border-t pt-6">
            {demo.mode !== "b2b" && (
              <p className="text-xs text-muted-foreground">
                New to Manta?{" "}
                <Button asChild variant="link" className="h-auto p-0 text-xs">
                  <Link href="/register">Create a personal account</Link>
                </Button>
              </p>
            )}
            {demo.mode !== "b2c" && (
              <p className="text-xs text-muted-foreground">
                Buying for your company?{" "}
                <Button asChild variant="link" className="h-auto p-0 text-xs">
                  <Link href="/business-access">Request business access</Link>
                </Button>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
export function RegisterPage({ business = false, invitationToken }: { business?: boolean; invitationToken?: string }) {
  const demo = useDemo()
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  if (business && demo.admissionSettings.registrationMode === "invitation_only") return <div className="page-width py-12"><Notice title="Business access is by invitation">Ask an active company buyer or the merchant for an invitation. Sign in with the account that will receive it.</Notice><Button asChild variant="outline" className="mt-4"><Link href="/login">Sign in</Link></Button></div>
  if (submitted)
    return (
      <div className="page-width py-16">
        <Card className="mx-auto max-w-xl shadow-none">
          <CardHeader>
            <CheckCircle2 className="mb-3 size-8" />
            <CardTitle>
              <h1>Your request is awaiting review.</h1>
            </CardTitle>
            <CardDescription className="leading-relaxed">
              The team will invite you to join your company after approval. You will need to accept
              the invitation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Notice>
              Your request has been recorded. Business access is granted only after the merchant approves your request and you accept the invitation.
            </Notice>
            <Button asChild variant="outline">
              <Link href="/account">
                View request status
                <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  return (
    <div className="page-width max-w-3xl! py-10 sm:py-12">
      <PageHeader
        eyebrow={business || invitationToken ? "Manta for business" : "Personal account"}
        title={invitationToken ? "Create your invited account." : business ? "Tell us about your company." : "Welcome to your wardrobe."}
        description={
          invitationToken
            ? "Use the email address that received your invitation. Creating your account lets you review and accept the invitation."
            : business
            ? demo.admissionSettings.registrationMode === "immediate" ? "Register your company to open your business workspace." : "Our team reviews your request before inviting you to your business workspace."
            : "Create your personal Manta account."
        }
        compact
      />
      <Card className="shadow-none">
        <CardContent>
          <form
            className="grid gap-5"
            onSubmit={async (e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              setFormError(null)
              try {
                const result = await demo.register({
                  firstName: String(form.get("firstName")).trim(),
                  lastName: String(form.get("lastName")).trim(),
                  email: String(form.get("email")).trim(),
                  password: String(form.get("password") ?? ""),
                  ...(business ? { company: String(form.get("company")).trim(), taxId: String(form.get("taxId")).trim(), address: String(form.get("address")).trim(), postal: String(form.get("postal")).trim(), city: String(form.get("city")).trim(), country:String(form.get("country")??"").trim(), phone:String(form.get("phone")??"").trim() } : {}),
                }, business, invitationToken)
                if (business && result?.companyId && !result.pending) demo.go(`/business/${encodeURIComponent(result.companyId)}/catalog`)
                else if (business && result?.pending) setSubmitted(true)
              } catch (error) { setFormError(error instanceof Error ? error.message : "Could not create your account.") }
            }}
          >
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="First name"
                id="first-name"
                name="firstName"
                required
                autoComplete="given-name"
                defaultValue={business && demo.signedIn ? demo.customer?.firstName : undefined}
              />
              <Field
                label="Last name"
                id="last-name"
                name="lastName"
                required
                autoComplete="family-name"
                defaultValue={business && demo.signedIn ? demo.customer?.lastName : undefined}
              />
            </div>
            <Field
              label={business ? "Business email" : "Email address"}
              id="register-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue={business && demo.signedIn ? demo.customer?.email : undefined}
              readOnly={business && demo.signedIn}
            />
            {business && (
              <>
                <Field
                  label="Company name"
                  id="company-name"
                  name="company"
                  required
                  autoComplete="organization"
                />
                <Field label="Tax ID or VAT number (optional)" id="tax-id" name="taxId" maxLength={50} />
                <Field label="Phone (optional)" id="company-phone" name="phone" type="tel" maxLength={50} autoComplete="tel" defaultValue={demo.customer?.phone} />
                <Field
                  label="Company address"
                  id="company-address"
                  name="address"
                  required
                  autoComplete="street-address"
                />
                <div className="space-y-2">
                  <Label htmlFor="company-country">Company country</Label>
                  <Select name="country" required defaultValue={demo.countries[0]?.code}>
                    <SelectTrigger id="company-country" className="w-full"><SelectValue placeholder="Choose your country" /></SelectTrigger>
                    <SelectContent>{demo.countries.map(country=><SelectItem key={country.code} value={country.code}>{country.name}</SelectItem>)}</SelectContent>
                  </Select>
                  {!demo.countries.length && <Notice>Business registration is unavailable because this region has no supported country.</Notice>}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Field
                    label="Postal code"
                    id="company-postal"
                    name="postal"
                    required
                    autoComplete="postal-code"
                  />
                  <Field label="City" id="company-city" name="city" required />
                </div>
              </>
            )}
            {!(business && demo.signedIn) && <Field
              label="Password"
              id="register-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
            />}
            {formError && <div role="alert"><Notice title="Could not complete your request">{formError}</Notice></div>}
            <Button type="submit" size="lg" disabled={demo.busy || (business && !demo.countries.length)}>
              {invitationToken ? "Create account and continue" : business ? "Request business access" : "Create account"}
              <ArrowRight />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
const questions = [
  [
    "When will my order arrive?",
    "Available delivery methods, shipping costs and taxes are confirmed at checkout. Contact the merchant for product-specific lead times.",
  ],
  [
    "How do returns work?",
    "Return conditions depend on the product and purchase terms. Contact the merchant before returning an item. Business orders follow the terms agreed with your company.",
  ],
  [
    "How do I choose a product variant?",
    "Check the variant options, reference and product details on the product page. Select the exact combination your purchase requires; ask the merchant if a specification is missing.",
  ],
  [
    "How do I access a business workspace?",
    "Sign in to your personal account, then choose Open business workspace. Only companies associated with your account are offered.",
  ],
  [
    "Can I switch between companies?",
    "Yes. Use the workspace selector in the left sidebar. Each company keeps its own cart, prices and order history.",
  ],
  [
    "How do test payments work?",
    "Orders and commercial requests are recorded in Medusa. Checkout shows the payment methods actually enabled for your region. The system test provider does not charge a card; Bank transfer instructions and proof do not confirm receipt of funds.",
  ],
]
export function HelpPage() {
  return (
    <div className="page-width py-10 sm:py-12">
      <PageHeader
        eyebrow="Here to help"
        title="A little clarity."
        description="Delivery, returns, sizing and your Manta account."
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <Card className="shadow-none">
          <CardContent>
            <Accordion type="single" collapsible>
              {questions.map(([q, a], i) => (
                <AccordionItem key={q} value={`faq-${i}`}>
                  <AccordionTrigger>{q}</AccordionTrigger>
                  <AccordionContent className="max-w-2xl leading-relaxed text-muted-foreground">
                    {a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
        <Card className="h-fit shadow-none">
          <CardHeader>
            <CardTitle className="text-lg">Talk to the team.</CardTitle>
            <CardDescription className="leading-relaxed">
              A question about a piece or your account? Find answers above or contact your account team.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Notice>Contact messaging is not configured for this test environment. Business buyers can use quote requests to contact the merchant.</Notice>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
export function JournalPage({ storyId }: { storyId?: string }) {
  const story = stories.find((s) => s.id === storyId)
  if (storyId && !story) return <NotFoundPage />
  if (story)
    return (
      <article className="page-width max-w-4xl! py-10 sm:py-12">
        <Button asChild variant="link" className="mb-6 h-auto p-0 text-xs">
          <Link href="/journal">The journal</Link>
        </Button>
        <PageHeader eyebrow={story.label} title={story.title} description={story.excerpt} />
        <div className="relative mb-8 aspect-[4/3] overflow-hidden bg-muted">
          <Image
            src={`/media/${story.image}`}
            alt={story.title}
            fill
            unoptimized
            className={
              story.image === "manta-editorial.webp"
                ? "object-cover"
                : "object-contain mix-blend-multiply"
            }
          />
        </div>
        <div className="max-w-2xl space-y-6 text-base leading-7 text-muted-foreground">
          <p>
            A considered wardrobe starts with pieces that earn their place. We look for a
            comfortable shape, a fabric with substance and details that work from one day to the
            next.
          </p>
          <p>
            Collection 09 brings those ideas together. Wear a single piece, combine it with what you
            already own, or build a shared collection for your whole team. There is room to make it
            your own.
          </p>
          <p>
            Care is part of the design. Wash gently, air dry and give every piece time between
            wears. Small habits help the clothes you enjoy stay with you for longer.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-8">
          <Link href="/catalog">
            Explore the collection
            <ArrowRight />
          </Link>
        </Button>
      </article>
    )
  return (
    <div className="page-width py-10 sm:py-12">
      <PageHeader
        eyebrow="The journal"
        title="Notes on the everyday."
        description="The collection, the people and the details behind Manta."
      />
      <div className="grid gap-6 md:grid-cols-3">
        {stories.map((s) => (
          <Card key={s.id} className="gap-0 overflow-hidden rounded-md py-0 shadow-none">
            <div className="relative aspect-[4/3] overflow-hidden bg-muted">
              <Image
                src={`/media/${s.image}`}
                alt={s.title}
                fill
                unoptimized
                className={
                  s.image === "manta-editorial.webp"
                    ? "object-cover"
                    : "object-contain mix-blend-multiply"
                }
              />
            </div>
            <CardHeader className="gap-3 py-6">
              <p className="eyebrow">{s.label}</p>
              <CardTitle className="text-xl leading-7">{s.title}</CardTitle>
              <CardDescription className="leading-relaxed">{s.excerpt}</CardDescription>
              <Button asChild variant="link" className="h-auto justify-start p-0">
                <Link href={`/journal/${s.id}`}>
                  Read the story
                  <ArrowUpRight />
                </Link>
              </Button>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  )
}
export function AboutPage() {
  return (
    <div>
      <section className="page-width py-12 sm:py-16">
        <PageHeader
          eyebrow="Our approach"
          title="Less, but for longer."
          description="A wardrobe made to stay with you. Simple shapes, substantial fabrics and details that work every day."
        />
        <div className="relative h-80 overflow-hidden bg-muted sm:h-[480px]">
          <Image
            src="/media/manta-editorial.webp"
            alt="Two models in the original Manta collection"
            fill
            unoptimized
            className="object-cover object-[right_top]"
          />
        </div>
      </section>
      <section className="page-width grid gap-6 pb-12 md:grid-cols-3">
        {[
          [
            "Considered cuts",
            "Comfort starts with proportions. We leave room to move, without losing the shape that makes a piece feel right.",
          ],
          [
            "Everyday materials",
            "Substantial cotton and straightforward care make a collection you can wear across the week and through the seasons.",
          ],
          [
            "One collection, many ways to buy",
            "Choose a piece for yourself or a collection for your team. Personal shopping and business purchases have their own dedicated spaces.",
          ],
        ].map(([title, text]) => (
          <Card key={title} className="shadow-none">
            <CardHeader>
              <CardTitle className="text-lg">{title}</CardTitle>
              <CardDescription className="leading-6">{text}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>
    </div>
  )
}
export function LegalPage({ privacy = false }: { privacy?: boolean }) {
  return (
    <article className="page-width max-w-3xl! py-10 sm:py-12">
      <PageHeader
        eyebrow="Manta test environment"
        title={privacy ? "Your data." : "Test store terms."}
      />
      <Card className="shadow-none">
        <CardContent className="space-y-5 text-sm leading-7 text-muted-foreground">
          <p>This test store records customer accounts, company access, carts, orders and commercial agreements in Medusa.</p>
          <p>Authentication uses a secure session. Sign out when using a shared device. The payment provider is a system test provider and does not charge a card.</p>
          <p>The merchant must configure final privacy information, terms of sale and delivery policies before public launch.</p>
          <Button asChild variant="outline">
            <Link href="/help">
              Get help
              <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </article>
  )
}
export function NotFoundPage() {
  const demo = useDemo()
  return (
    <div className="page-width flex min-h-96 items-center justify-center py-16">
      <Card className="w-full max-w-xl text-center shadow-none">
        <CardHeader>
          <p className="eyebrow">Manta · 404</p>
          <CardTitle className="display text-4xl leading-tight">
            <h1>This page has moved on.</h1>
          </CardTitle>
          <CardDescription className="leading-relaxed">
            Find your way back to the collection or your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href={demo.mode === "b2b" && !demo.business ? "/account" : demo.href("/catalog")}>
              Back to Manta
              <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export function BusinessInvitationPage() {
  const demo = useDemo()
  const token = usePrivateToken()
  const [failure, setFailure] = useState<InvitationFailure | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [creatingAccount, setCreatingAccount] = useState(false)
  if (!validInvitationToken(token)) return <div className="page-width py-12"><Notice title="Invitation unavailable">This link is invalid or missing its invitation token. Ask the person who invited you for a complete invitation link.</Notice></div>
  if (!demo.signedIn) return creatingAccount ? <>
    <RegisterPage invitationToken={token} />
    <div className="page-width pb-12"><Button variant="outline" onClick={() => setCreatingAccount(false)}>Back to sign in</Button></div>
  </> : <>
    <div className="page-width space-y-4 pt-12">
      <Notice title="Sign in to accept your invitation">Use the invited email address. If you do not have an account yet, create one to continue with this invitation.</Notice>
      <Button variant="outline" onClick={() => setCreatingAccount(true)}>Create invited account</Button>
    </div>
    <LoginPage invitationToken={token} />
  </>
  return <div className="page-width max-w-3xl! py-12">
    <PageHeader title="Your business invitation." description="Accept this invitation with your current signed in account." />
    <p className="mb-4 text-sm text-muted-foreground">Signed in as {demo.customer?.email}. Use the email address that received this invitation.</p>
    {failure && <div role="alert" className="mb-4"><Notice title={failure.title}>{failure.message}</Notice></div>}
    {accepted ? <Notice title="Invitation accepted">Your authorized workspace is now available from your account.</Notice> : <Button disabled={demo.busy || failure?.terminal} onClick={async () => {
      setFailure(null)
      try { await demo.acceptInvitation(token); setAccepted(true) } catch (error) { setFailure(invitationFailure(error)) }
    }}>Accept invitation<ArrowRight /></Button>}
    {!accepted && <Button variant="outline" className="ml-3" disabled={demo.busy} onClick={async()=>{await demo.signOut();setFailure(null);setCreatingAccount(false)}}>Use another account</Button>}
    <Button variant="outline" className="ml-3" onClick={() => demo.go("/account")}>Your account</Button>
  </div>
}

export function PasswordRecoveryPage({reset=false}:{reset?:boolean}) {
  const demo=useDemo()
  const token=usePrivateToken()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState("")
  const [complete,setComplete]=useState(false)
  return <div className="page-width py-12"><div className="max-w-md space-y-6">
    <PageHeader compact title={reset?"Choose a new password.":"Reset your password."} description={reset?"Use the private link from your reset email.":"Enter the email address used for your account."} />
    {complete ? <Notice title={reset?"Password updated":"Request received"}>{reset?"Sign in using your new password.":"If this email has an account, a password reset email will be sent when email delivery is configured. Check your inbox and spam folder."}</Notice> : reset&&!token ? <Notice title="Reset link unavailable">This link is missing its reset token. Request a new link.</Notice> : <form className="grid gap-4" onSubmit={async event=>{
      event.preventDefault();const form=new FormData(event.currentTarget);setError("")
      if(reset&&form.get("password")!==form.get("confirmation")){setError("The passwords do not match.");return}
      setBusy(true)
      try{const response=await fetch("/api/account-recovery",{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify(reset?{action:"reset",token,password:form.get("password")}:{action:"request",email:form.get("email")})});const body=await response.json();if(!response.ok)throw new Error(body.error||"Password recovery is unavailable.");setComplete(true)}catch(failure){setError(failure instanceof Error?failure.message:"Password recovery is unavailable.")}finally{setBusy(false)}
    }}>
      {reset?<><Field id="reset-password" name="password" label="New password" type="password" autoComplete="new-password" minLength={8} maxLength={256} required /><Field id="reset-confirmation" name="confirmation" label="Confirm password" type="password" autoComplete="new-password" minLength={8} maxLength={256} required /></>:<Field id="recovery-email" name="email" label="Email address" type="email" autoComplete="email" maxLength={254} required />}
      {error&&<div role="alert"><Notice title="Request not confirmed">{error}</Notice></div>}
      <Button type="submit" disabled={busy}>{busy?"Sending request…":reset?"Save new password":"Request reset link"}</Button>
    </form>}
    <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={()=>demo.go("/login")}>Back to sign in</Button>{reset&&<Button asChild variant="outline"><Link href="/forgot-password">Request a new link</Link></Button>}</div>
  </div></div>
}
