"use client";
import {useRef,useState} from "react";
import type {publicLocation} from "../../lib/location-links";
import s from "./location-actions.module.css";

type Props={location:NonNullable<ReturnType<typeof publicLocation>>;label?:string};
export default function LocationActions({location,label="Get directions"}:Props){
 const input=useRef<HTMLInputElement>(null),[status,setStatus]=useState("");
 async function copy(){
  try{await navigator.clipboard.writeText(location.destination);setStatus("Destination copied.");}
  catch{input.current?.focus();input.current?.select();setStatus("Destination selected. Copy it, then open your app.");}
 }
 return <details className={s.menu}>
  <summary>{label}<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></summary>
  <div className={s.panel}>
   <p>Open location with</p>
   <div className={s.links}>
    <a href={location.maps} target="_blank" rel="noreferrer noopener">Google Maps</a>
    <a href={location.uber} target="_blank" rel="noreferrer noopener">Uber</a>
    <a href={location.bolt} target="_blank" rel="noreferrer noopener">Bolt</a>
   </div>
   <label>Destination<input ref={input} readOnly value={location.destination}/></label>
   <button type="button" onClick={copy}>Copy destination</button>
   <small>Paste the destination into {location.uberPrefilled?"Bolt":"Uber or Bolt"}. Check the destination before requesting a ride.</small>
   <span aria-live="polite" className={s.status}>{status}</span>
  </div>
 </details>
}
