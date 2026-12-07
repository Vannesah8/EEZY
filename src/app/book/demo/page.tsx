"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock3, MapPin } from "lucide-react";

const services = [
  {name:"Classic manicure",duration:"45 min",price:1000},
  {name:"Gel manicure",duration:"60 min",price:1500},
  {name:"Acrylic extensions",duration:"90 min",price:2500},
  {name:"Nail art",duration:"30 min",price:700},
];
export default function DemoBooking() {
  const [service,setService] = useState(0);
  const [slot,setSlot] = useState("11:30");
  const [preview,setPreview] = useState(false);
  return <main className="container" style={{maxWidth:740,paddingBottom:65}}>
    <div className="topbar"><Link href="/" className="brand">eezy.<span>by Venn Tech</span></Link><Link href="/dashboard" className="btn btn-outline"><ArrowLeft size={15}/> Dashboard</Link></div>
    <div className="demo-note" style={{margin:"25px 0"}}><strong>Illustrative booking page.</strong> This example cannot reserve real appointment slots or take payments.</div>
    <div style={{textAlign:"center",margin:"38px 0"}}>
      <div style={{width:80,height:80,borderRadius:"50%",background:"linear-gradient(130deg,#f6dfe6,#bd8499)",margin:"auto",display:"grid",placeItems:"center",color:"#804c5c",fontFamily:"Georgia,serif",fontSize:32}}>JN</div>
      <span className="eyebrow" style={{display:"block",marginTop:22}}>Independent nail artist</span>
      <h1 style={{fontFamily:"Georgia,serif",fontSize:44,fontWeight:500,margin:"10px 0"}}>Jane&apos;s Nail Studio</h1>
      <p style={{color:"#806c74"}}>Beautiful nails, thoughtful details, just for you.</p>
      <span className="muted"><MapPin size={14} style={{display:"inline",verticalAlign:"middle"}}/> Nairobi, Kenya</span>
    </div>
    <div className="panel"><h3>Choose your service</h3>{services.map((s,i)=><button key={s.name} type="button" onClick={()=>{setService(i);setPreview(false)}} className="service-card" style={{width:"100%",textAlign:"left",background:service===i?"#f9edf1":"white",borderColor:service===i?"#b86f84":"#eadce0"}} aria-pressed={service===i}>
      <span><strong>{s.name}</strong><br/><span className="muted"><Clock3 size={12} style={{display:"inline"}}/> {s.duration}</span></span><strong>KES {s.price.toLocaleString("en-KE")}</strong>
    </button>)}</div>
    <div className="panel" style={{marginTop:18}}><h3>Choose a sample time</h3><p className="muted">Monday, 7 December 2026 · Demonstration only</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>{["09:00","11:30","14:00","16:00"].map(time=><button type="button" className={slot===time?"btn":"btn btn-outline"} key={time} onClick={()=>{setSlot(time);setPreview(false)}}>{time}</button>)}</div>
      <button type="button" className="btn" style={{width:"100%",marginTop:26}} onClick={()=>setPreview(true)}><CalendarCheck size={16}/> Preview booking request</button>
      {preview&&<div className="demo-note" style={{marginTop:20,background:"#edf7ef",borderColor:"#b7d9bf",color:"#376d48"}} role="status"><CheckCircle2 size={18} style={{display:"inline",verticalAlign:"middle",marginRight:8}}/><strong>Preview only — no booking was sent.</strong><br/>{services[service].name} at {slot}, 7 December 2026. In the real product, customers will confirm contact details and receive an appointment confirmation.</div>}
    </div>
  </main>;
}
