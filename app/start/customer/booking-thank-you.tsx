"use client";
import {useEffect,useRef} from "react";
import type {Reservation} from "../../../lib/booking-api";
import s from "./booking-thank-you.module.css";
type Props={name:string;reservation:Reservation};
const date=new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",weekday:"long",day:"numeric",month:"long",year:"numeric"});
const time=new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",hour:"numeric",minute:"2-digit",hour12:true});
const kes=(value:number)=>"KES "+new Intl.NumberFormat("en-KE").format(value);
export default function BookingThankYou({name,reservation:r}:Props){
 const dialog=useRef<HTMLDialogElement>(null),key="eezy-booking-thanks-"+r.id;
 const pending=r.status==="requested";
 useEffect(()=>{
  try{if(sessionStorage.getItem(key))return}catch{}
  if(dialog.current&&!dialog.current.open)dialog.current.showModal();
 },[key]);
 function dismiss(){
  try{sessionStorage.setItem(key,"dismissed")}catch{}
  const row=document.getElementById("appointment-"+r.id);
  if(row){row.focus({preventScroll:true});row.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})}
 }
 return <dialog ref={dialog} className={s.dialog} aria-labelledby="booking-thanks-title" aria-describedby="booking-thanks-desc" onClose={dismiss}>
  <header className={s.header}><p className={s.eyebrow}>{pending?"Booking request saved":"Appointment confirmed"}</p><button type="button" className={s.close} aria-label="Close booking confirmation" onClick={()=>dialog.current?.close()}>Close</button></header>
  <h2 id="booking-thanks-title">Thank you, {name}.</h2>
  <p id="booking-thanks-desc" className={s.intro}>{pending?<>Your booking request has been sent to <strong>{r.business}</strong>. It is awaiting confirmation.</>:<>Your appointment with <strong>{r.business}</strong> is confirmed.</>}</p>
  <dl className={s.details}><div><dt>Treatment</dt><dd>{r.service_name}</dd></div><div><dt>Date</dt><dd>{date.format(new Date(r.starts_at))}</dd></div><div><dt>Time</dt><dd>{time.format(new Date(r.starts_at))} – {time.format(new Date(r.ends_at))} EAT</dd></div><div><dt>Service price</dt><dd>{kes(r.price_kes)}</dd></div>{pending&&r.required_deposit_kes>0&&<div><dt>Required deposit</dt><dd>{kes(r.required_deposit_kes)}</dd></div>}<div><dt>Status</dt><dd className={pending?s.pending:s.confirmed}>{pending?"Pending confirmation":"Confirmed"}</dd></div></dl>
  {pending&&<p className={s.note}>{r.required_deposit_kes>0?"Contact the business for deposit instructions. ":""}Unconfirmed requests without approved payment may expire after two hours or at the appointment start, whichever comes first.</p>}
  <button type="button" className={s.primary} onClick={()=>dialog.current?.close()}>View my appointment</button>
 </dialog>
}
