"use client";
import {useState} from "react";
import Link from "next/link";
import type {Roster,Slot} from "../../../../lib/booking-api";
import {dateLabel,groupSlots,slotLabel,validSelectedSlot} from "../../../../lib/customer-calendar";
import {requestBooking} from "./actions";
import styles from "./calendar.module.css";

const time=(starts:string)=>new Intl.DateTimeFormat("en-KE",{hour:"numeric",minute:"2-digit",hour12:true,timeZone:"Africa/Nairobi"}).format(new Date(starts));
const money=(amount:number)=>"KES "+amount.toLocaleString("en-KE");
type Props={slug:string;day:string;chosen:Roster;lookId?:string;slots:Slot[];initialStarts:string;authenticated:boolean;lookTitle?:string;returnPath:string};
export default function SlotPicker({slug,day,chosen,lookId,slots,initialStarts,authenticated,lookTitle,returnPath}:Props){
 const [selection,setSelection]=useState(initialStarts);
 const current=validSelectedSlot(slots,selection);
 const end=current?new Date(Date.parse(current)+chosen.minutes*60000).toISOString():null;
 const open=slots.filter(s=>s.state==="open").length;
 const nextPath=returnPath+(current?"&starts="+encodeURIComponent(current):"");
 return <form className={styles.bookingForm} action={requestBooking} aria-label="Book an appointment">
  <input type="hidden" name="slug" value={slug}/>
  <input type="hidden" name="roster" value={chosen.id}/>
  <input type="hidden" name="day" value={day}/>
  <input type="hidden" name="look" value={lookId??""}/>
  <fieldset className={styles.slotField}>
   <legend className={styles.srOnly}>Choose a start time</legend>
   {groupSlots(slots).map(group=><div key={group.label} className={styles.period}>
    <h3>{group.label}<span>{group.slots.filter(s=>s.state==="open").length} open</span></h3>
    <div className={styles.slotGrid}>{group.slots.map(slot=><label key={slot.starts} className={styles.slot} data-state={slot.state} data-selected={current===slot.starts}>
     <input type="radio" name="starts" value={slot.starts} checked={current===slot.starts} onChange={()=>setSelection(slot.starts)} disabled={slot.state!=="open"} required={slot.state==="open"}/>
     <span className={styles.slotTime}>{time(slot.starts)}</span>
     <span className={styles.slotState}>{slotLabel(slot.state)}</span>
    </label>)}</div>
   </div>)}
  </fieldset>
  {!open?<div className={styles.empty} role="status"><b>No available starts for this date.</b><p>Choose another date or try another treatment or technician.</p></div>:<>
   <div className={styles.selection} aria-live="polite">
    <div className={styles.selectionMark} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>
    <div><small>Selected appointment</small><b>{current?dateLabel(day,{weekday:"short",day:"numeric",month:"short"})+" · "+time(current)+" – "+time(end!):"Choose an available time"}</b><span>{chosen.service} · {chosen.minutes} min · {chosen.name}{lookTitle?" · "+lookTitle:""}</span></div>
    <strong>{money(chosen.price)}</strong>
   </div>
   {authenticated?<div className={styles.details}>
    <div className={styles.stepHeader}><span>03</span><h2>Your details</h2></div>
    <div className={styles.fieldGrid}>
     <label>Your name<input name="name" required maxLength={100} autoComplete="name"/></label>
     <label>Phone (international format)<input name="phone" type="tel" required placeholder="+254..." pattern={"\\+[1-9][0-9]{7,14}"} autoComplete="tel"/></label>
    </div>
    <label className={styles.consent}><input type="checkbox" name="consent" required/> Share my name and phone with this business to arrange my appointment.</label>
    <button className={styles.primary} disabled={!current}>Request appointment <span aria-hidden="true">→</span></button>
    <p className={styles.note}>The request reserves your time pending confirmation from the business. {chosen.deposit>0?"The salon must approve the deposit before confirming. ":""}No payment is collected online.</p>
   </div>:<div className={styles.guest}>
    <div className={styles.stepHeader}><span>03</span><h2>Confirm your booking</h2></div>
    <p>Sign in to send your request. We’ll recheck your selected time before reserving it.</p>
    <div className={styles.guestActions}><Link className={styles.primary} href={"/login?next="+encodeURIComponent(nextPath)} prefetch={false}>Log in to book <span aria-hidden="true">→</span></Link><Link className={styles.secondary} href={"/signup?next="+encodeURIComponent(nextPath)} prefetch={false}>Create an account</Link></div>
   </div>}
  </>}
 </form>;
}
