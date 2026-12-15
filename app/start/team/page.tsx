import Link from "next/link";
import {redirect} from "next/navigation";
import {api} from "../../../lib/owner-api";
import {teamSession,teamMemberships,ownBusiness} from "../../../lib/team-api";
import {invite,accept,remove,complete} from "./actions";
import {logout} from "../actions";
import s from "../../owner/owner.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Your team | Eezy",robots:{index:false,follow:false}};
type Appointment={id:string;business_id:string;assigned_to:string;starts_at:string;status:string};
type Detail={appointment_id:string;client_id:string;service_name:string;price_kes:number;deposit_kes:number;look_id:string|null;look_title:string|null};
type Client={id:string;name:string};
type Activity={id:number;actor_id:string|null;event:string;object_id:string;after_state:Record<string,unknown>|null;occurred_at:string};
const stamp=(v:string)=>new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"medium",timeStyle:"short"}).format(new Date(v));
const money=(n:number)=>"KES "+n.toLocaleString("en-KE");
export default async function Team({searchParams}:{searchParams:Promise<{message?:string}>}){
 let session:Awaited<ReturnType<typeof teamSession>>;try{session=await teamSession()}catch{redirect("/login")}
 const q=await searchParams;const {token,user}=session;
 const [members,business]=await Promise.all([teamMemberships(session),ownBusiness(session)]);
 const roster=members.filter(m=>m.employer_id===user.id),mine=members.filter(m=>m.user_id===user.id&&m.status!=="removed");
 const businesses=await api<{id:string;name:string}[]>("/rest/v1/eezy_businesses?select=id,name",token);
 const active=mine.filter(m=>m.status==="active");
 const paid=await Promise.all(active.map(async m=>({id:m.business_id,ok:await api<boolean>("/rest/v1/rpc/eezy_staff_paid",token,{method:"POST",body:JSON.stringify({b:m.business_id})})})));
 const [appointments,details,clients,activity]=await Promise.all([
 api<Appointment[]>("/rest/v1/eezy_appointments?select=id,business_id,assigned_to,starts_at,status&order=starts_at.desc&limit=200",token),
 api<Detail[]>("/rest/v1/eezy_booking_details?select=appointment_id,client_id,service_name,price_kes,deposit_kes,look_id,look_title&limit=1000",token),
 api<Client[]>("/rest/v1/eezy_clients?select=id,name&limit=200",token),
 business?api<Activity[]>("/rest/v1/eezy_activity?business_id=eq."+business.id+"&select=id,actor_id,event,object_id,after_state,occurred_at&order=occurred_at.desc&limit=50",token):Promise.resolve([] as Activity[])
 ]);
 const who=(id:string|null)=>id===user.id?"You":roster.find(m=>m.user_id===id)?.display_name??"Account";
 return <main className={s.shell}><aside className={s.sidebar}><Link className="logo" href="/">eezy<span>.</span></Link><nav><Link href="/start">Account</Link>{business&&<Link href="/start/workspace">Business dashboard</Link>}<Link href="/start/team" className="nav active">Team & activity</Link></nav><form action={logout}><button className="button secondary">Sign out</button></form></aside><section className={s.body}><header className={s.header}><div><p className="eyebrow">PEOPLE & ACCOUNTABILITY</p><h1>Your team.</h1><p>One subscription. Separate staff accounts.</p></div></header>{q.message&&<p className="notice" role="status">{q.message==="saved"?"Changes saved.":"Unable to save. Check the account ID, membership and subscription."}</p>}
 <section className={s.panel}><h2>Your account ID</h2><p>Share this ID privately with your employer so they can invite you. Never share your password.</p><input readOnly aria-label="Your account ID" value={user.id} style={{width:"100%",maxWidth:420}}/></section>
 {business&&<><section className={s.panel}><h2>{business.name} · Staff</h2><p>Invite employees who already have a verified Eezy account. They accept the invitation here. Staff access to appointments requires an active paid subscription.</p>{roster.map(m=><article className={s.business} key={m.user_id}><h3>{m.display_name}</h3><p>{m.status} · {appointments.filter(a=>a.business_id===business.id&&a.assigned_to===m.user_id&&a.status==="completed").length} completed appointments in displayed records</p>{m.status!=="removed"&&<form action={remove}><input type="hidden" name="user" value={m.user_id}/><button className="button secondary">Remove access</button></form>}</article>)}<form action={invite}><label>Employee name<input name="name" required maxLength={100}/></label><label>Employee's Eezy account ID<input name="user" required placeholder="Account UUID"/></label><button className="button">Invite technician</button></form></section><section className={s.panel}><h2>Activity log</h2><p className="muted">Latest 50 recorded actions. Staff cannot edit or delete this log.</p>{!activity.length&&<p>No activity recorded yet.</p>}{activity.map(a=><article className={s.business} key={a.id}><h3>{who(a.actor_id)} · {a.event.replace("eezy_","").replaceAll("_"," ").replace(":"," · ")}</h3><p>{stamp(a.occurred_at)} {a.after_state?.status?" · "+String(a.after_state.status):""}{typeof a.after_state?.amount_kes==="number"?" · "+money(a.after_state.amount_kes):""}</p></article>)}</section></>}
 <section className={s.panel}><h2>My employer invitations</h2>{!mine.length&&<p>No invitations yet. Share your account ID with your employer.</p>}{mine.map(m=><article className={s.business} key={m.business_id}><h3>{businesses.find(b=>b.id===m.business_id)?.name??"Employer invitation"}</h3><p>{m.display_name} · {m.status}</p>{m.status==="invited"?<form action={accept}><input type="hidden" name="business" value={m.business_id}/><button className="button">Accept invitation</button></form>:<p>{paid.find(x=>x.id===m.business_id)?.ok?"Paid business access enabled":"Awaiting active employer subscription"}</p>}</article>)}</section>
 <section className={s.panel}><h2>My assigned appointments</h2>{appointments.filter(a=>a.assigned_to===user.id&&active.some(m=>m.business_id===a.business_id)).map(a=>{const d=details.find(x=>x.appointment_id===a.id);return <article key={a.id} className={s.business}><h3>{clients.find(c=>c.id===d?.client_id)?.name??"Client"} · {d?.service_name??"Appointment"}</h3><p>{stamp(a.starts_at)} · {a.status}{d?" · "+money(d.price_kes):""}</p>{d?.look_title&&<p>Requested look: {d.look_title} {d.look_id&&<Link href={"/portfolio-image/"+d.look_id} target="_blank">View published photo ↗</Link>}</p>}{a.status==="confirmed"&&<form action={complete}><input type="hidden" name="id" value={a.id}/><button className="button">Mark completed</button></form>}</article>})}<p className="muted">Only assigned appointments are visible. Payment records, prices and cancellations remain under employer control.</p></section></section></main>
}
