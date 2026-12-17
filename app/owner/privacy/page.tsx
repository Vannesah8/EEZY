import Link from "next/link";
import {ownerToken,api} from "../../../lib/owner-api";
import {stamp} from "../../../lib/booking-api";
import {reviewPrivacy} from "./actions";
import {redirect} from "next/navigation";
export const dynamic="force-dynamic";
export const metadata={title:"Privacy requests | EEZY owner",robots:{index:false,follow:false}};
type Row={id:string;kind:string;state:string;created_at:string;email:string};
export default async function OwnerPrivacy({searchParams}:{searchParams:Promise<{message?:string}>}){const t=await ownerToken().catch(()=>null);if(!t)redirect("/owner");const q=await searchParams;
 let rows:Row[]|null=null;try{rows=await api<Row[]>("/rest/v1/rpc/eezy_owner_privacy_requests",t,{method:"POST",body:"{}"})}catch{}
 return <main className="content eezy-launch-panel"><Link className="logo" href="/owner">eezy<span>.</span></Link><p className="eyebrow">VENN TECH / PRIVATE ACCESS</p><h1>Privacy requests</h1><p>Review the authenticated account's request, verify identity and scope, document the decision and applicable retention requirements outside the customer-facing record. Do not mark a request complete until it has actually been fulfilled or a lawful decision communicated.</p>{q.message&&<p className="notice" role="status">{q.message==="saved"?"Request updated.":"Could not update request."}</p>}<section className="panel"><h2>Open requests · oldest first</h2>{rows===null?<p>Unable to load requests.</p>:rows.length?rows.map(r=><article className="eezy-request" key={r.id}><h3>{r.kind} · {r.state}</h3><p>{r.email} · {stamp(r.created_at)}</p><form action={reviewPrivacy}><input type="hidden" name="id" value={r.id}/><input type="hidden" name="mode" value={r.state==="review"?"close":"review"}/>{r.state==="review"&&<label className="eezy-check"><input name="verified" type="checkbox" required/> I completed the verified privacy procedure and communicated the outcome. This action does not delete account data.</label>}<button className="button secondary">{r.state==="review"?"Close reviewed request":"Start review"}</button></form></article>):<p>No open requests.</p>}</section><Link href="/owner">Back to owner console</Link></main>
}
