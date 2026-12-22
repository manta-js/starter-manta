"use client"

import {useState} from "react"
import {ArrowRight} from "lucide-react"
import {Button} from "@/components/ui/button"
import {Label} from "@/components/ui/label"
import {Textarea} from "@/components/ui/textarea"
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger} from "@/components/ui/dialog"
import {useDemo} from "@/lib/demo-store"
import {Field, Notice} from "@/components/shared"
export function QuoteRequest() {
  const demo = useDemo()
  if(!demo.business || !demo.salesProposals)return null
  return <>{demo.quoteRequests&&<RequestForm intent="quote"/>}{demo.assistance&&<RequestForm intent="assistance"/>}</>
}
function RequestForm({intent}:{intent:"quote"|"assistance"}) {
  const label=intent==="quote"?"Request a quote":"Ask for help"
  const [key,setKey]=useState("")
  const demo = useDemo()
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState("")

  return (
    <Dialog open={open} onOpenChange={value=>{if(value)setKey(crypto.randomUUID());setOpen(value)}}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full"
          disabled={demo.busy || !demo.count}
        >
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {demo.company?.name} ·{" "}
            Your company cart will be reserved until your request is resolved.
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
              String(f.get("message")).trim(),intent,key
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
            <Button type="submit" disabled={demo.busy || !demo.count}>
              Send request
              <ArrowRight />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
