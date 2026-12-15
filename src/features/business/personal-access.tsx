"use client"
import {ArrowRight} from "lucide-react"
import {useDemo} from "@/lib/demo-store"
import {Button} from "@/components/ui/button"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card"
import {Avatar, AvatarFallback} from "@/components/ui/avatar"
import {ProfileCard} from "@/components/accounts"
export function BusinessAccountAction(){const demo=useDemo();return demo.mode==="mixed"?<Button variant="outline" onClick={()=>demo.setWorkspaceOpen(true)}>Open business workspace<ArrowRight /></Button>:null}
export function BusinessAdmissionStatus(){const demo=useDemo();return <>      {demo.admissions.length > 0 && <Card className="mb-6 max-w-3xl shadow-none"><CardHeader><CardTitle className="text-base">Business access requests</CardTitle><CardDescription>Refresh your account to check for updates. Approved requests may require accepting the merchant invitation.</CardDescription></CardHeader><CardContent className="space-y-4">{demo.admissions.map(request=><div key={request.id} className="space-y-1"><p className="text-sm font-medium">{request.name} · {request.status}</p>{request.reason && <p className="text-sm text-muted-foreground">{request.reason}</p>}</div>)}<Button variant="outline" size="sm" disabled={demo.busy} onClick={()=>demo.refresh()}>Refresh status</Button></CardContent></Card>}</>}
export function BusinessIdentityAccount(){const demo=useDemo();return <>
        <div className="max-w-3xl space-y-8">
          <ProfileCard />
          <div className="space-y-4">
            <h2 className="text-lg font-medium">Your workspaces</h2>
            {demo.companies.map((company) => (
              <Button
                key={company.id}
                variant="outline"
                className="h-auto w-full justify-start gap-4 p-4 text-left"
                onClick={() => demo.switchCompany(company.id)}
              >
                <Avatar className="size-9 rounded-md">
                  <AvatarFallback className="rounded-md text-xs">{company.initials}</AvatarFallback>
                </Avatar>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{company.name}</span>
                  <span className="block text-xs leading-5 font-normal text-muted-foreground">
                    Authorized workspace
                  </span>
                </span>
                <ArrowRight />
              </Button>
            ))}
          </div>
        </div>
</>}
