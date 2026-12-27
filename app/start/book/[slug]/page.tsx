import Link from "next/link";
import {storefront,contact} from "../../../../lib/marketplace-api";
import {publicLooks} from "../../../../lib/portfolio-api";
import {roster,availability,customerSession,nairobiDay,slugValid} from "../../../../lib/booking-api";
import type {Slot} from "../../../../lib/booking-api";
import {bookingWeek,confirmedSlots,dateLabel,selectedBookingDay,validSelectedSlot} from "../../../../lib/customer-calendar";
import SlotPicker from "./slot-picker";
import s from "./calendar.module.css";
import {publicLocation} from "../../../../lib/location-links";
import LocationActions from "../../../location/location-actions";
export const dynamic="force-dynamic";
export const metadata={title:"Book an appointment | EEZY"};
export default async function Booking({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{roster?:string;day?:string;look?:string;starts?:string;message?:string}>}){
 const {slug}=await params,q=await searchParams;
 if(!slugValid(slug))return <main className="content"><Link href="/discover">Find a professional</Link></main>;
 const today=nairobiDay(),day=selectedBookingDay(q.day,today),week=bookingWeek(day,today);
 const [profileResult,rosterResult,looksResult,sessionResult]=await Promise.allSettled([storefront(slug),roster(slug),publicLooks(slug),customerSession()]);
 const profile=profileResult.status==="fulfilled"?profileResult.value:undefined;
 const rows=rosterResult.status==="fulfilled"&&Array.isArray(rosterResult.value)?rosterResult.value:[];
 const looks=looksResult.status==="fulfilled"&&Array.isArray(looksResult.value)?looksResult.value:[];
 const session=sessionResult.status==="fulfilled"?sessionResult.value:null;
 const matching=rows.find(r=>r.id===q.roster),chosen=matching??rows[0],rosterChanged=typeof q.roster==="string"&&q.roster.length>0&&!matching,look=looks.find(l=>l.id===q.look),location=profile?publicLocation(profile):null;
 const profileError=profileResult.status==="rejected"||rosterResult.status==="rejected"||(rosterResult.status==="fulfilled"&&!Array.isArray(rosterResult.value));
 const unavailableLook=looksResult.status==="rejected"&&typeof q.look==="string"&&q.look.length>0;
 let slots:Slot[]=[],slotError=false;
 if(profile&&chosen&&!profileError&&!unavailableLook){try{slots=confirmedSlots(await availability(slug,chosen.id,day),day)}catch{slotError=true}}
 const open=slots.filter(t=>t.state==="open").length;
 const route="/start/book/"+slug;
 const dayPath=(date:string)=>route+"?"+new URLSearchParams({roster:chosen?.id??(typeof q.roster==="string"?q.roster:""),day:date,look:look?.id??(unavailableLook&&typeof q.look==="string"?q.look:"")}).toString();
 const services=[...new Set(rows.map(r=>r.service_id))].map(id=>({name:rows.find(r=>r.service_id===id)?.service??"Treatments",rows:rows.filter(r=>r.service_id===id)}));
 return <main className={s.page}>
  <header className={s.top}><Link className="logo" href="/">eezy<span>.</span></Link><Link className={s.back} href={"/studio/"+slug}><span aria-hidden="true">←</span> Studio profile</Link></header>
  <div className={s.heading}><p className={s.kicker}>YOUR NEXT APPOINTMENT</p><h1>{profile?.display_name??"Book a treatment"}</h1>{profile&&(location?<LocationActions location={location} label={"Get directions · "+profile.area+", "+profile.city}/>:<p className={s.location}>{profile.area}, {profile.city}</p>)}</div>
  {profileError?<section className={s.empty} role="alert"><h2>We couldn’t load this booking page.</h2><p>Availability cannot be confirmed right now. Please try again.</p><a className={s.secondary} href={dayPath(day)}>Try again</a></section>:!profile||!chosen?<section className={s.empty}><h2>Online booking is not available yet.</h2><p>This business has not enabled an available treatment and technician. Check their profile for contact details.</p><Link className={s.secondary} href={"/studio/"+slug}>View profile</Link></section>:
  <div className={s.layout}>
   <section className={s.main} aria-label="Booking calendar">
    {rosterChanged&&<p role="alert" className={s.alert}>Your previously selected treatment or technician is no longer available. Please review the choices before booking.</p>}{q.message==="failed"&&<p role="alert" className={s.alert}>That request could not be saved. The slot may have been taken, or your booking limit reached. Please check the calendar and try again.</p>}
    <div className={s.card}>
     <div className={s.stepHeader}><span>01</span><h2>Choose your treatment</h2></div>
     <form className={s.filters} method="get" action={route}>
      <div className={s.fieldGrid}><label>Treatment & technician<select name="roster" defaultValue={chosen.id}>{services.map(group=><optgroup key={group.rows[0].service_id} label={group.name}>{group.rows.map(r=><option key={r.id} value={r.id}>{r.service} · {r.name} · {r.minutes} min · KES {r.price.toLocaleString("en-KE")}</option>)}</optgroup>)}</select></label>
      {looks.length>0&&<label>Portfolio inspiration (optional)<select name="look" defaultValue={look?.id??""}><option value="">No selected look</option>{looks.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label>}</div>
      {unavailableLook&&<input type="hidden" name="look" value={q.look}/>}
      <div className={s.dateFilter}><label>Appointment date<input type="date" name="day" required min={today} max={week.max} defaultValue={day}/></label><button className={s.secondary}>Show availability <span aria-hidden="true">→</span></button></div>
     </form>
     {looksResult.status==="rejected"&&<p className={s.note}>Portfolio looks are temporarily unavailable.{unavailableLook?" Refresh before booking with your selected look.":""}</p>}
    </div>
    <div className={s.card}>
     <div className={s.stepHeader}><span>02</span><h2>Find your time</h2></div>
     <div className={s.calendarHead}><b>{dateLabel(day,{month:"long",year:"numeric"})}</b><div className={s.arrows}>
      {week.previous?<Link href={dayPath(week.previous)} aria-label="Previous 7 days" prefetch={false}>‹</Link>:<span aria-hidden="true">‹</span>}
      {week.next?<Link href={dayPath(week.next)} aria-label="Next 7 days" prefetch={false}>›</Link>:<span aria-hidden="true">›</span>}
     </div></div>
     <nav className={s.dayStrip} aria-label="Appointment dates">
      {week.days.map(date=><Link key={date} href={dayPath(date)} aria-current={date===day?"date":undefined} aria-label={dateLabel(date,{weekday:"long",month:"long",day:"numeric",year:"numeric"})+(date===today?", today":"")} prefetch={false}>
       <span>{dateLabel(date,{weekday:"short"})}</span><b>{dateLabel(date,{day:"numeric"})}</b><small>{date===today?"Today":dateLabel(date,{month:"short"})}</small>
      </Link>)}
     </nav>
     <div className={s.availableHead}><div><b>{dateLabel(day,{weekday:"long",day:"numeric",month:"short"})}</b><span>East Africa Time · {chosen.minutes} min treatment</span></div>{!slotError&&!unavailableLook&&<span className={s.count} data-empty={!open}>{open} available</span>}</div>
     {slotError||unavailableLook?<div className={s.empty} role="alert"><b>Availability couldn’t be confirmed.</b><p>No times can be selected until the calendar reloads.</p><a className={s.secondary} href={dayPath(day)}>Refresh availability</a></div>:<>
      <div className={s.legend} aria-label="Calendar legend"><span><i className={s.openDot}/>Available</span><span><i className={s.hairDot}/>Hair booked</span><span><i className={s.beautyDot}/>Beauty booked</span><span><i className={s.blockedDot}/>Unavailable</span></div>
      <SlotPicker key={chosen.id+":"+day+":"+look?.id+":"+q.starts} slug={slug} day={day} chosen={chosen} lookId={look?.id} lookTitle={look?.title} slots={slots} initialStarts={rosterChanged?"":validSelectedSlot(slots,q.starts)} authenticated={!!session} returnPath={dayPath(day)}/>
     </>}
    </div>
   </section>
   <aside className={s.aside} aria-label="Treatment summary">
    <div className={s.summary}><p className={s.kicker}>APPOINTMENT DETAILS</p><h2>{chosen.service}</h2><dl><div><dt>Technician</dt><dd>{chosen.name}</dd></div><div><dt>Duration</dt><dd>{chosen.minutes} minutes</dd></div></dl>
    <div className={s.total}><span>Treatment price</span><strong>KES {chosen.price.toLocaleString("en-KE")}</strong></div>
    {chosen.deposit>0&&<div className={s.deposit}><b>Deposit: KES {chosen.deposit.toLocaleString("en-KE")}</b><p>Contact the business using its listed contact details for payment instructions.</p>{profile.whatsapp&&<a href={contact(profile,"Hi, I would like to check your official deposit payment instructions for "+chosen.service+".")??"#"} target="_blank" rel="noreferrer">Ask about deposit ↗</a>}</div>}
    {look&&<div className={s.look}><img src={"/portfolio-image/"+look.id} alt={look.title} width={300} height={300}/><span>{look.title}</span></div>}
    <Link className={s.managementLink} href="/start/customer">My appointments ↗</Link>
    </div>
   </aside>
  </div>}
 </main>
}
