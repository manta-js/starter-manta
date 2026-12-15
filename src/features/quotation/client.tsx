"use client"
import {CommercialPage} from "@/features/negotiation/screens"
import {QuoteRequest} from "./quote-request"
import {useDemo} from "@/lib/demo-store"
import {Notice} from "@/components/shared"
export function QuotationPage(){const demo=useDemo();return <CommercialPage kind="quote" copy={{title:"Your quotes.",description:"Requests and conversations for your active company.",tableTitle:"Requests and conversations",emptyTitle:"No quotes yet.",emptyDescription:"Your requests will appear here after you select products and request a quote."}} action={<QuoteRequest/>} notice={(!demo.quoteRequests||!demo.count)?<Notice>{demo.quoteRequests?"Add products to your business cart to request a quote. Your previous requests remain below.":"New quote requests are disabled. Your previous quotes are still available."}</Notice>:undefined}/>}
