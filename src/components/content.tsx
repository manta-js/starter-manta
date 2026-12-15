"use client"
import {BusinessAccessLink} from "@manta/features.client"
import Image from "next/image"
import Link from "next/link"
import {useState} from "react"
import {usePrivateToken} from "@/hooks/use-private-token"
import {ArrowRight, ArrowUpRight} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {stories} from "@/lib/data"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Accordion, AccordionContent, AccordionItem, AccordionTrigger} from "@/components/ui/accordion"
import {Field, Notice, PageHeader} from "./shared"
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
            <BusinessAccessLink />
          </div>
        </div>
      </div>
    </section>
  )
}
export function RegisterPage(){
 const demo=useDemo(),[error,setError]=useState("")
 return <div className="page-width max-w-3xl! py-10 sm:py-12"><PageHeader eyebrow="Personal account" title="Welcome to your wardrobe." description="Create your personal Manta account." compact/><Card className="shadow-none"><CardContent><form className="grid gap-5" onSubmit={async event=>{event.preventDefault();const form=new FormData(event.currentTarget);setError("");try{await demo.register({firstName:String(form.get("firstName")).trim(),lastName:String(form.get("lastName")).trim(),email:String(form.get("email")).trim(),password:String(form.get("password"))},false)}catch(failure){setError(failure instanceof Error?failure.message:"Could not create your account.")}}}>
 <div className="grid grid-cols-2 gap-4"><Field label="First name" id="first-name" name="firstName" required autoComplete="given-name"/><Field label="Last name" id="last-name" name="lastName" required autoComplete="family-name"/></div>
 <Field label="Email address" id="register-email" name="email" type="email" required autoComplete="email"/>
 <Field label="Password" id="register-password" name="password" type="password" required minLength={8} autoComplete="new-password"/>
 {error&&<div role="alert"><Notice title="Could not complete your request">{error}</Notice></div>}
 <Button type="submit" size="lg" disabled={demo.busy}>Create account<ArrowRight/></Button>
 </form></CardContent></Card></div>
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
