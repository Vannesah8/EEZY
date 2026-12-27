import Link from "next/link";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {redirect} from "next/navigation";
export const dynamic="force-dynamic";
export const metadata={title:"Get your business ready | EEZY",robots:{index:false,follow:false}};
export default async function Onboarding({searchParams}:{searchParams:Promise<{created?:string}>}){const q=await searchParams;const s=await workspaceSession().catch(()=>null);if(!s)redirect("/start");
 const get=<T,>(table:string,fields:string,filter="")=>api<T[]>("/rest/v1/"+table+"?business_id=eq."+s.business.id+"&select="+fields+"&limit=1"+filter,s.token);
 let checks:[string,string,string,boolean][]|null=null;
 try{const [services,profiles,roster,hours]=await Promise.all([get<{id:string}>("eezy_services","id","&active=eq.true"),get<{published:boolean;slug:string}>("eezy_storefronts","published,slug"),get<{id:string}>("eezy_online_roster","id","&enabled=eq.true"),get<{weekday:number}>("eezy_working_hours","weekday","&is_open=eq.true")]);
 checks=[["Create your business","Your workspace is registered.","/start",true],["Add an active treatment","Set treatment duration, price and deposit requirements.","/start/workspace?section=services",services.length>0],["Set opening hours","Open at least one working day.","/start/workspace?section=settings",hours.length>0],["Enable online booking","Assign an active treatment to an eligible technician.","/start/online-booking",roster.length>0],["Publish your profile","Make the business visible to customers.","/start/storefront",profiles[0]?.published===true]];
 }catch{}
 return <main className="content eezy-launch-panel"><Link className="logo" href="/start/workspace">eezy<span>.</span></Link><p className="eyebrow">GETTING STARTED</p><h1>Open for business.</h1>{q.created==="1"&&<p role="status" className="notice">Your business has been created. Complete the steps below to start accepting bookings.</p>}<p>Complete the setup for {s.business.name}. These checks reflect saved records; test a real booking before sharing your link.</p>{!s.canOperate&&<p className="notice">Your subscription is inactive. Renew to make changes.</p>}{checks?<section className="panel"><h2>{checks.filter(c=>c[3]).length} of {checks.length} setup steps</h2><progress className="eezy-progress" max={checks.length} value={checks.filter(c=>c[3]).length}/>{checks.map(([title,description,href,done])=><article className="eezy-request" key={href}><h3>{title}{done?" - Complete":""}</h3><p>{description}</p><Link className="button secondary" href={href}>{done?"Review":"Complete"}</Link></article>)}</section>:<p className="notice">Setup progress temporarily unavailable.</p>}<Link href="/start/workspace">Open workspace</Link></main>
}
