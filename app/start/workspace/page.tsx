import MobileNav from "../mobile-nav";
import Link from "next/link";
import FormSubmit from "../../form-submit";
import {workspaceSession,workspaceData,nairobiDate,money} from "../../../lib/workspace-api";
import type {Appointment,Client,Detail,Service} from "../../../lib/workspace-api";
import {saveService,saveClient,addBooking,saveStatus,saveDeposit,addCash,saveHours,blockDate,unblockDate} from "./actions";
import {reschedule} from "../schedule/actions";
import {Sidebar,Icon,Status,PanelHeading,Empty,initials} from "./visuals";
import s from "./workspace.module.css";
import {previewAllowed,sampleWorkspace,sampleBusiness,sampleOwner,sampleHref} from "../../../lib/workspace-preview";
export const dynamic="force-dynamic";
export const metadata={title:"EEZY | My business",robots:{index:false,follow:false}};
const stamp=(v:string)=>new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"medium",timeStyle:"short"}).format(new Date(v));
const clock=(v:string)=>new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",hour:"numeric",minute:"2-digit",hour12:true}).format(new Date(v));
const shortDate=(v:string)=>new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",weekday:"short",month:"short",day:"numeric"}).format(new Date(v));
const dateOf=(v:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(v));
const sections=["overview","appointments","clients","services","finances","settings"] as const;
type Section=typeof sections[number];
const labels:Record<Section,string>={overview:"Overview",appointments:"Bookings",clients:"Clients",services:"Services",finances:"Money",settings:"Working hours"};
const descriptions:Record<Section,string>={overview:"",appointments:"Manage bookings and requests.",clients:"Client details and visit history.",services:"Treatments, prices and durations.",finances:"Recorded cash income and expenses.",settings:"Business hours and blocked dates."};
const states=["requested","confirmed","completed","cancelled","no_show"];
const title=(v:string)=>v.replaceAll("_"," ").replace(/^./,x=>x.toUpperCase());
const hair=(name:string)=>/hair|braid|cornrow|locs|weave|wig|blow.?dry|barber/i.test(name);
const root="/start/workspace";
const href=(section:Section,anchor="")=>root+(section==="overview"?"":"?section="+section)+anchor;
const pending={className:s.formButton};
type Data=Awaited<ReturnType<typeof workspaceData>>;
type Session=Awaited<ReturnType<typeof workspaceSession>>;

function Metric({label,value}:{label:string;value:string|number}){
 return <article className={s.metric}><small>{label}</small><strong>{value}</strong></article>
}
function Metrics({totals}:{totals:Data["totals"]}){return <section className={s.metrics} aria-label="Today's business figures">
 <Metric label="Appointments today" value={totals.appointments}/>
 <Metric label="Cash received today" value={money(totals.income)}/>
 <Metric label="Expenses today" value={money(totals.expenses)}/>
 <Metric label="Net cash today" value={money(totals.income-totals.expenses)}/>
 </section>}

function AppointmentCard({a,d,c,technician,businessName,canOperate,day,overview,preview=false}:{a:Appointment;d?:Detail;c?:Client;technician:string;businessName:string;canOperate:boolean;day:string;overview:boolean;preview?:boolean}){
 const name=d?.service_name??"Appointment",status=a.status==="requested"?"Pending":title(a.status);
 return <article className={s.appointmentCard} data-beauty={!hair(name)}>
  <div className={s.appointmentHead}><div className={s.timePill}><time dateTime={a.starts_at}>{clock(a.starts_at)}</time>{!overview&&<small>{shortDate(a.starts_at)}</small>}<small>to {clock(a.ends_at)}</small></div><div className={s.appointmentText}><h3>{name}</h3><p>{c?.name??"Client"} · {technician}</p>{d&&<p className={s.price}>{money(d.price_kes)}</p>}</div><Status text={status} kind={a.status}/></div>
  {d?.look_title&&<p className={s.detailNote}>Requested look: {d.look_title} {d.look_id&&<Link href={"/start/portfolio/image/"+d.look_id} target="_blank" rel="noreferrer">View reference photo</Link>}</p>}
  {d&&d.required_deposit_kes>0&&<p className={s.detailNote}>Required deposit: {money(d.required_deposit_kes)} · approve the receipt before confirming.</p>}
  {!preview&&(c?.phone||canOperate||d)&&<details className={s.disclosure}><summary>Manage appointment</summary><div>
   {c?.phone&&<a className={s.quiet} href={"https://wa.me/"+c.phone.slice(1)+"?text="+encodeURIComponent("Hi "+c.name+", this is "+businessName+". Your appointment is scheduled for "+stamp(a.starts_at)+". Please let us know if you need to reschedule.")} target="_blank" rel="noreferrer">Open WhatsApp reminder</a>}
   {canOperate&&<div className={s.formGroup}><form className={s.formGrid} action={saveStatus}><input type="hidden" name="id" value={a.id}/><label>Status<select name="status" defaultValue={a.status}>{states.map(x=><option key={x} value={x}>{title(x)}</option>)}</select></label><FormSubmit {...pending} label="Save status" pendingLabel="Saving…"/></form></div>}
   {canOperate&&["requested","confirmed"].includes(a.status)&&Date.parse(a.starts_at)>Date.now()&&<div className={s.formGroup}><h3>Reschedule appointment</h3><form className={s.formGrid} action={reschedule}><input type="hidden" name="back" value="workspace"/><input type="hidden" name="id" value={a.id}/><label>New date<input type="date" name="day" min={day} required/></label><label>New time (Nairobi)<input type="time" name="time" step={900} required/></label><FormSubmit {...pending} label="Move appointment" pendingLabel="Moving…"/></form></div>}
   {d&&<div className={s.formGroup}><p className={s.muted}>Legacy deposit note: {money(d.deposit_kes)}. <Link className={s.editLink} href="/start/receipts">Reconcile actual payments</Link></p>{canOperate&&<form className={s.formGrid} action={saveDeposit}><input type="hidden" name="id" value={a.id}/><label>Deposit (KES)<input name="deposit" type="number" min={0} max={d.price_kes} step={1} defaultValue={d.deposit_kes} required/></label><FormSubmit {...pending} label="Save deposit" pendingLabel="Saving…"/></form>}</div>}
  </div></details>}
 </article>
}

function SchedulePanel({data,session,visible,day,overview,preview=false}:{data:Data;session:Session;visible:Appointment[];day:string;overview:boolean;preview?:boolean}){
 const {details,clients,team}=data;
 const byDetail=new Map(details.map(d=>[d.appointment_id,d])),byClient=new Map(clients.map(c=>[c.id,c])),byTech=new Map(team.map(t=>[t.user_id,t.display_name]));
 return <section className={s.panel}><PanelHeading title={overview?"Today's schedule":"Appointments"} description={overview?"East Africa Time":"Latest 100 appointments · EAT"} action={!preview?<Link className={s.quiet} href="/start/schedule"><Icon name="calendar" size={16}/> <span>Open calendar</span></Link>:undefined}/>
 {visible.length===0?<Empty title={overview?"No bookings today":"No appointments yet"} text={session.canOperate?"Add a booking or enable online booking.":"No appointments to display."} icon="calendar">{session.canOperate&&<Link className={s.button} href={href("appointments","#new-appointment")}><Icon name="plus" size={18}/>New appointment</Link>}</Empty>:<>
 <p className={s.listCount}>{visible.length} {visible.length===1?"appointment":"appointments"}{visible.length===100?" · limit reached":""}</p>
 <div className={s.appointments}>{visible.map(a=>{const d=byDetail.get(a.id),c=d?byClient.get(d.client_id):undefined;return <AppointmentCard key={a.id} a={a} d={d} c={c} technician={a.assigned_to===session.userId?"You":byTech.get(a.assigned_to)??"Former team member"} businessName={session.business.name} canOperate={session.canOperate} day={day} overview={overview} preview={preview}/>})}</div></>}
 </section>
}
function NewBooking({data,day}:{data:Data;day:string}){
 const active=data.services.filter(x=>x.active);
 return <section className={s.panel} id="new-appointment"><PanelHeading title="New appointment" description="Add an appointment for an existing client and choose a service."/>
 {!data.clients.length||!active.length?<Empty title="Set up your client and service list" text="Add at least one client and an active service before making a booking." icon="services"><div className={s.headerActions}><Link className={s.quiet} href={href("clients","#new-client")}>Add client</Link><Link className={s.quiet} href={href("services","#new-service")}>Add service</Link></div></Empty>:
 <form className={s.formGrid} action={addBooking}><label>Client<select name="client" required>{data.clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Service<select name="service" required>{active.map(x=><option key={x.id} value={x.id}>{x.name} · {money(x.price_kes)} · {x.minutes} min</option>)}</select></label><label>Technician<select name="worker"><option value="">You (employer)</option>{data.team.filter(m=>m.status==="active").map(m=><option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select></label><label>Date<input type="date" name="date" min={day} defaultValue={day} required/></label><label>Time (Nairobi)<input type="time" name="time" required/></label><FormSubmit {...pending} label="Add appointment" pendingLabel="Saving…"/></form>}
 </section>
}
function ClientForm({client}:{client?:Client}){return <form className={s.formGrid} action={saveClient}>{client&&<input type="hidden" name="id" value={client.id}/>}<label>Name<input name="name" defaultValue={client?.name??""} required maxLength={100}/></label><label>Phone (+254...)<input name="phone" type="tel" defaultValue={client?.phone??""}/></label><label className={s.wide}>Preferences<input name="notes" defaultValue={client?.notes??""} maxLength={500}/></label><FormSubmit {...pending} label={client?"Save":"Save client"} pendingLabel="Saving…"/></form>}
function ClientsPanel({data,canOperate}:{data:Data;canOperate:boolean}){
 const {clients,appointments,details}=data;
 return <><section className={s.panel}><PanelHeading title="Client cards" description="Showing up to 200 clients, plus clients linked to the displayed appointments. Collect only necessary details with consent." action={canOperate?<Link href="#new-client" className={s.quiet}><Icon name="plus" size={16}/> Add client</Link>:undefined}/>
 {!clients.length?<Empty title="No clients yet" text="Create your first client card for a personalised booking experience." icon="clients"/>:<><div className={s.recordGrid}>{clients.map(c=><article className={s.record} key={c.id}><div className={s.recordHead}><span className={s.recordAvatar} aria-hidden="true">{initials(c.name)}</span><div><h3>{c.name}</h3><p>{c.phone||"No phone"}</p><p>{c.notes||"No preferences recorded"}</p></div></div><details className={s.disclosure}><summary>Recent visit history</summary><div>{appointments.filter(a=>details.some(d=>d.appointment_id===a.id&&d.client_id===c.id)).map(a=><p key={a.id}>{stamp(a.starts_at)} · {title(a.status)} · {details.find(d=>d.appointment_id===a.id)?.service_name}</p>)}</div></details>{canOperate&&<details className={s.disclosure}><summary>Edit client</summary><div><ClientForm client={c}/></div></details>}</article>)}</div></>}
 </section>{canOperate&&<section className={s.panel} id="new-client"><PanelHeading title="Add client"/><ClientForm/></section>}</>
}
function ServiceForm({service}:{service?:Service}){return <form className={s.formGrid} action={saveService}>{service&&<input type="hidden" name="id" value={service.id}/>}<label className={s.wide}>{service?"Service":"Name"}<input name="name" defaultValue={service?.name??""} required maxLength={100}/></label><label>Minutes<input name="minutes" type="number" min={5} max={720} defaultValue={service?.minutes} required/></label><label>Price (KES)<input name="price" type="number" min={0} max={1000000} defaultValue={service?.price_kes} required/></label><label>Required deposit (KES)<input name="required_deposit" type="number" min={0} max={1000000} defaultValue={service?.required_deposit_kes??0} required/></label>{service&&<label>Availability<select name="active" defaultValue={String(service.active)}><option value="true">Active</option><option value="false">Hidden</option></select></label>}<FormSubmit {...pending} label={service?"Save":"Save service"} pendingLabel="Saving…"/></form>}
function ServicesPanel({data,canOperate}:{data:Data;canOperate:boolean}){
 return <><section className={s.panel}><PanelHeading title="Service menu" description="Manage treatments, pricing and availability." action={canOperate?<Link href="#new-service" className={s.quiet}><Icon name="plus" size={16}/> Add service</Link>:undefined}/>
 {!data.services.length?<Empty title="Add your first service" text="Start building your list of treatments and set the price and duration." icon="services"/>:<div className={s.recordGrid}>{data.services.map(service=><article className={s.record} key={service.id}><div className={s.recordHead}><div><h3>{service.name}</h3><p className={s.rowPrice}>{money(service.price_kes)} · {service.minutes} min</p><p>{service.required_deposit_kes?money(service.required_deposit_kes)+" deposit":"No required deposit"}</p></div><Status text={service.active?"Active":"Hidden"} kind={service.active?"active":"hidden"}/></div>{canOperate&&<details className={s.disclosure}><summary>Edit service</summary><div><ServiceForm service={service}/></div></details>}</article>)}</div>}
 </section>{canOperate&&<section className={s.panel} id="new-service"><PanelHeading title="Add service"/><ServiceForm/></section>}</>
}
function MoneyPanel({data,canOperate,day}:{data:Data;canOperate:boolean;day:string}){
 return <><section className={s.panel}><PanelHeading title="Cash ledger" description="Record real money received and expenses only once. Booking amounts and recorded deposits do not automatically count as cash. Latest 100 entries; daily totals include all entries." action={canOperate?<Link className={s.quiet} href="#new-entry"><Icon name="plus" size={16}/> New entry</Link>:undefined}/>
 {!data.entries.length?<Empty title="No cash entries yet" text="Add income or expenses to keep track of your business cash flow." icon="money"/>:<div className={s.ledgerRows}>{data.entries.map(e=><article className={s.ledgerRow} data-kind={e.kind} key={e.id}><div><strong>{e.description}</strong><p>{e.entry_date} · {title(e.kind)}</p></div><b>{e.kind==="expense"?"−":"+"}{money(e.amount_kes)}</b></article>)}</div>}
 </section>{canOperate&&<section className={s.panel} id="new-entry"><PanelHeading title="Record cash entry"/><form action={addCash} className={s.formGrid}><label>Type<select name="kind"><option value="income">Received</option><option value="expense">Expense</option></select></label><label>Date<input name="date" type="date" defaultValue={day} max={day} required/></label><label>Amount (KES)<input name="amount" type="number" min={1} max={10000000} required/></label><label>Description<input name="description" maxLength={150} required/></label><FormSubmit {...pending} label="Record cash entry" pendingLabel="Saving…"/></form></section>}</>
}
function SettingsPanel({data,canOperate,day}:{data:Data;canOperate:boolean;day:string}){
 return <><section className={s.panel}><PanelHeading title="Working hours" description="Default: Monday to Saturday, 09:00–18:00; Sunday closed. Changes apply to new appointments and do not cancel existing bookings."/>
 <div className={s.hoursList}>{[1,2,3,4,5,6,0].map(w=>{const h=data.hours.find(x=>x.weekday===w),open=h?.is_open??w!==0;return <article className={s.hour} key={w}><div><h3>{["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][w]}</h3><Status kind={open?"active":"inactive"} text={open?"Open":"Closed"}/></div>{canOperate?<form action={saveHours} className={s.formGrid}><input type="hidden" name="weekday" value={w}/><label>Status<select name="open" defaultValue={String(open)}><option value="true">Open</option><option value="false">Closed</option></select></label><label>Opens<input type="time" name="opening" defaultValue={h?.opens_at.slice(0,5)??"09:00"} required/></label><label>Closes<input type="time" name="closing" defaultValue={h?.closes_at.slice(0,5)??"18:00"} required/></label><FormSubmit {...pending} label="Save day" pendingLabel="Saving…"/></form>:<p className={s.muted}>{open?(h?.opens_at.slice(0,5)??"09:00")+" – "+(h?.closes_at.slice(0,5)??"18:00"):"Closed"}</p>}</article>})}</div>
 </section><section className={s.panel}><PanelHeading title="Blocked dates" description="Choose days the whole business is unavailable."/>
 {data.blocked.length===0?<p className={s.muted}>No blocked dates.</p>:<div className={s.ledgerRows}>{data.blocked.map(d=><div className={s.ledgerRow} key={d.blocked_date}><span className={s.metricIcon}><Icon name="calendar"/></span><div><strong>{d.blocked_date}</strong></div>{canOperate&&<form action={unblockDate}><input type="hidden" name="date" value={d.blocked_date}/><FormSubmit {...pending} label="Unblock" pendingLabel="Saving…"/></form>}</div>)}</div>}
 {canOperate&&<form className={s.formGrid} action={blockDate}><label>Date<input type="date" name="date" min={day} required/></label><FormSubmit {...pending} label="Block date" pendingLabel="Saving…"/></form>}</section></>
}
function QuickActions(){
 const actions=[{label:"Payments & commissions",href:"/start/receipts"},{label:"Online booking",href:"/start/online-booking"},{label:"Setup checklist",href:"/start/onboarding"}];
 return <section className={s.panel}><PanelHeading title="Business tools"/><nav className={s.shortcuts} aria-label="Daily business shortcuts">{actions.map(a=><Link key={a.href} href={a.href} className={s.shortcut}><span className={s.shortcutLabel}>{a.label}</span><Icon name="arrow" size={16}/></Link>)}</nav></section>
}
export default async function Workspace({searchParams}:{searchParams:Promise<{section?:string;message?:string;preview?:string}>}){
 const query=await searchParams,section=(typeof query.section==="string"&&sections.includes(query.section as Section)?query.section:"overview") as Section;
 let session:Session,data:Data,preview=false;
 try{session=await workspaceSession();preview=query.preview==="sample"&&previewAllowed(session.userId);if(preview){data=sampleWorkspace(nairobiDate());session={...session,business:sampleBusiness,userId:sampleOwner,canOperate:false}}else data=await workspaceData(session,section==="overview")}catch{return <main className="content"><Link className="logo" href="/">eezy<span>.</span></Link><h1>Workspace unavailable</h1><p>Sign in and complete your business setup, or contact support if the database is not configured.</p><Link className="button" href="/start">Account setup</Link></main>}
 const {business,subscription,canOperate}=session,day=nairobiDate(),now=Date.now(),today=data.appointments.filter(a=>dateOf(a.starts_at)===day&&!["cancelled","no_show"].includes(a.status));
 const next=section==="overview"?today.find(a=>["requested","confirmed"].includes(a.status)&&Date.parse(a.starts_at)>=now):undefined;
 const nextService=next?data.details.find(d=>d.appointment_id===next.id)?.service_name:undefined;
 const visible=section==="overview"?today:data.appointments;
 const messages:Record<string,string>={saved:"Changes saved.",rescheduled:"Appointment moved successfully.",reschedule_failed:"Unable to move the appointment. Check the technician availability and selected time.",restricted:"Your subscription is inactive. Contact EEZY to renew.",failed:"Unable to save. Check your details, subscription and whether this time overlaps another appointment."};
 const message=!preview&&query.message?messages[query.message]:"";
 return <main className={s.shell} data-preview={preview}><MobileNav active={section} sample={preview}/><Sidebar name={business.name} section={section} sample={preview}/><section className={s.body}>
 {preview&&<aside className={s.previewNotice} role="status"><div><strong>Sample data · Preview only</strong><p>Fictional records for design review. No real bookings, customers or payments are changed. Calendar and other business tools open the live account.</p></div><Link className={s.quiet} href={root}>Exit preview</Link></aside>}{query.preview==="sample"&&!preview&&<p role="status" className={s.notice}>The temporary sample preview is unavailable for this account or has expired. Showing your real workspace.</p>}
 {section==="overview"?<header className={s.hero}><div><p className={s.heroLabel}>{business.name}</p><h1>Overview</h1><p>{shortDate(new Date().toISOString())} · EAT</p></div><div className={s.heroActions}><span className={s.subscription}>{preview?"Sample":canOperate?title(subscription?.status??"active"):"Read-only"}</span><Link href={sampleHref(href("appointments",canOperate?"#new-appointment":""),preview)}><Icon name={canOperate?"plus":"bookings"} size={19}/>{canOperate?"New booking":"View bookings"}</Link></div></header>:
 <header className={s.pageHeader}><div><p className={s.overline}>{business.name}</p><h1>{labels[section]}</h1><p>{descriptions[section]}</p></div><div className={s.headerActions}>{section==="appointments"&&canOperate&&<Link className={s.button} href="#new-appointment"><Icon name="plus" size={18}/>New booking</Link>}<Link className={s.quiet} href={sampleHref(root,preview)}>Overview</Link></div></header>}
 {!canOperate&&!preview&&<p className={s.notice}>Read-only access. Renew your subscription to make changes. Your existing records remain accessible. <Link className={s.editLink} href="/start/billing">Manage subscription</Link></p>}{message&&<p role="status" className={s.notice} data-success={query.message==="saved"||query.message==="rescheduled"}>{message}</p>}
 {(section==="overview"||section==="finances")&&<Metrics totals={data.totals}/>}
 {section==="overview"&&<div className={s.overviewGrid}><SchedulePanel data={data} session={session} visible={visible} day={day} overview preview={preview}/><div className={s.sideStack}>{next&&<section className={s.panel+" "+s.next}><p className={s.overline}>Next appointment</p><h3>{nextService??"Appointment"}</h3><p>{clock(next.starts_at)+" · "+(next.status==="requested"?"Pending confirmation":"Confirmed")}</p>{!preview&&<Link className={s.quiet} href="/start/schedule"><Icon name="calendar" size={16}/> View calendar</Link>}</section>}<QuickActions/></div></div>}
 {section==="appointments"&&<><SchedulePanel data={data} session={session} visible={visible} day={day} overview={false} preview={preview}/>{canOperate&&<NewBooking data={data} day={day}/>}</>}
 {section==="clients"&&<ClientsPanel data={data} canOperate={canOperate}/>}
 {section==="services"&&<ServicesPanel data={data} canOperate={canOperate}/>}
 {section==="finances"&&<MoneyPanel data={data} canOperate={canOperate} day={day}/>}
 {section==="settings"&&<SettingsPanel data={data} canOperate={canOperate} day={day}/>}
 </section></main>
}
