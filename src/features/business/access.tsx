"use client"

import Link from "next/link"
import {useState} from "react"
import {validInvitationToken, invitationFailure, type InvitationFailure} from "@/lib/invitation-state"
import {usePrivateToken} from "@/hooks/use-private-token"
import {ArrowRight, CheckCircle2} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Label} from "@/components/ui/label"
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "@/components/ui/select"
import {Field, Notice, PageHeader} from "@/components/shared"
import {LoginPage} from "@/components/content"
export function BusinessRegistrationPage({ business = false, invitationToken }: { business?: boolean; invitationToken?: string }) {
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
export function BusinessInvitationPage() {
  const demo = useDemo()
  const token = usePrivateToken()
  const [failure, setFailure] = useState<InvitationFailure | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [creatingAccount, setCreatingAccount] = useState(false)
  if (!validInvitationToken(token)) return <div className="page-width py-12"><Notice title="Invitation unavailable">This link is invalid or missing its invitation token. Ask the person who invited you for a complete invitation link.</Notice></div>
  if (!demo.signedIn) return creatingAccount ? <>
    <BusinessRegistrationPage invitationToken={token} />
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

export function BusinessAccessLink(){return <p className="text-xs text-muted-foreground">Buying for your company? <Button asChild variant="link" className="h-auto p-0 text-xs"><Link href="/business-access">Request business access</Link></Button></p>}
