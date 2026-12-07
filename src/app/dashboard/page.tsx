"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChartColumnIncreasing, Heart, Home, Settings, Users, Wallet } from "lucide-react";
import { demoEntries, demoBookings } from "@/lib/demo-data";
import { groupMonthlyIncome, inPeriod, kes, summarize, type Entry, type Period } from "@/lib/finance";

const periods: {key:Period,label:string}[] = [
  {key:"today",label:"Today"},{key:"week",label:"Week"},{key:"month",label:"Month"},{key:"year",label:"Year"},{key:"all",label:"All time"}
];
const anchorNow = "2026-12-07T17:00:00+03:00"; // Stable reference for the reproducible sample.
export default function Dashboard() {
  const [period,setPeriod] = useState<Period>("month");
  const [entries,setEntries] = useState<Entry[]>(demoEntries);
  const [showEntry,setShowEntry] = useState(false);
  const [label,setLabel] = useState("");
  const [kind,setKind] = useState<"income"|"expense">("income");
  const [amount,setAmount] = useState("");
  const totals = summarize(entries,period,anchorNow);
  const chart = groupMonthlyIncome(entries);
  const max = Math.max(...chart.map(x=>x[1]),1);
  const filtered = entries.filter(x=>inPeriod(x.occurredAt,period,anchorNow)).slice().sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
  function record(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cents = Math.round(Number(amount)*100);
    if (!label.trim() || !Number.isSafeInteger(cents) || cents<=0) return;
    setEntries(previous=>[{id:"demo-"+Date.now(),kind,label:label.trim(),amountCents:cents,occurredAt:anchorNow},...previous]);
    setLabel("");setAmount("");setShowEntry(false);
  }
  return <div className="dashboard-layout">
    <aside className="sidebar"><Link href="/" className="brand">eezy.<span>by Venn Tech</span></Link>
      <Link className="side-link active" href="/dashboard"><Home size={17} style={{display:"inline",marginRight:12}}/>Overview</Link>
      <a className="side-link" href="#appointments"><CalendarDays size={17} style={{display:"inline",marginRight:12}}/>Appointments</a>
      <a className="side-link" href="#finance"><Wallet size={17} style={{display:"inline",marginRight:12}}/>Finances</a>
      <Link className="side-link" href="/book/demo"><Users size={17} style={{display:"inline",marginRight:12}}/>Booking page</Link>
      <div style={{marginTop:55,background:"#f9eaf0",padding:16,borderRadius:18}}>
        <Heart size={18} color="#ae7186"/><p style={{fontSize:13,lineHeight:1.6}}>Your talent deserves a business that grows with you.</p>
        <span className="muted">Eezy pilot preview</span>
      </div>
    </aside>
    <main className="main">
      <div className="dashboard-head"><div><span className="eyebrow">Your business overview</span><h1>Hey, Jane <span aria-hidden="true">✳</span></h1><p className="muted">Here is how your business is doing.</p></div><Link href="/book/demo" className="btn btn-outline">Preview booking page <ArrowRight size={15}/></Link></div>
      <p className="demo-note"><strong>Demo environment.</strong> All names, appointments and amounts are fictional. Any entries you add exist only in this open page and are not saved or collected. Reporting is anchored to 7 December 2026 for consistent demonstration.</p>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginTop:30}}>
        <h2 style={{fontFamily:"Georgia,serif",fontSize:26,margin:0,fontWeight:500}}>Financial overview</h2>
        <div className="periods" role="group" aria-label="Financial reporting period">{periods.map(p=><button type="button" key={p.key} className={period===p.key?"selected":""} onClick={()=>setPeriod(p.key)} aria-pressed={period===p.key}>{p.label}</button>)}</div>
      </div>
      <section className="stats" id="finance" aria-label="Financial summary">
        <div className="stat primary"><span>Net recorded earnings</span><strong>{kes(totals.netCents)}</strong><small>Money received less recorded expenses</small></div>
        <div className="stat"><span>Total money received</span><strong>{kes(totals.incomeCents)}</strong><small>Actual recorded inflows, not future bookings</small></div>
        <div className="stat"><span>Recorded expenses</span><strong>{kes(totals.expenseCents)}</strong><small>Business spending recorded</small></div>
      </section>
      <div className="two">
        <section className="panel" aria-label="Monthly money received"><h3>How your income is growing</h3><span className="muted">Fictional monthly revenue · KES</span>
          <div className="bar-chart">{chart.map(([month,value])=><div className="bar-col" key={month}><div className="bar" style={{height:Math.max(3,(value/max)*142)}} title={kes(value)}/><span>{month.slice(5)}</span></div>)}</div>
        </section>
        <section className="panel" id="appointments"><h3>Today&apos;s appointments</h3><span className="muted">Illustrative schedule</span>{demoBookings.map(b=><div key={b.time} className="booking-row"><span><strong>{b.time}</strong><br/>{b.name}<br/><span className="muted">{b.service}</span></span><span className="pill" style={{height:"fit-content"}}>{b.status}</span></div>)}</section>
      </div>
      <section className="panel" style={{marginTop:18}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><h3>Income & expense activity</h3><span className="muted">Record payments and spending separately to avoid counting deposits twice.</span></div><button className="btn" onClick={()=>setShowEntry(x=>!x)}>{showEntry?"Cancel":"+ Add entry"}</button></div>
        {showEntry&&<form onSubmit={record} style={{maxWidth:460,paddingTop:12}}>
          <div className="field"><label htmlFor="kind">Entry type</label><select id="kind" value={kind} onChange={e=>setKind(e.target.value as "income"|"expense")}><option value="income">Money received</option><option value="expense">Expense paid</option></select></div>
          <div className="field"><label htmlFor="label">Description</label><input required id="label" maxLength={120} value={label} onChange={e=>setLabel(e.target.value)} placeholder="e.g. Gel manicure payment"/></div>
          <div className="field"><label htmlFor="amount">Amount (KES)</label><input required id="amount" type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></div>
          <button className="btn" type="submit">Add to this demo</button>
        </form>}
        {filtered.slice(0,8).map(e=><div key={e.id} className="booking-row"><span>{e.label}<br/><span className="muted">{new Date(e.occurredAt).toLocaleDateString("en-KE",{timeZone:"Africa/Nairobi",day:"numeric",month:"short",year:"numeric"})}</span></span><strong style={{color:e.kind==="income"?"#37755b":"#a65a67"}}>{e.kind==="income"?"+":"−"} {kes(e.amountCents)}</strong></div>)}
        {filtered.length===0&&<p className="muted">No financial entries in this period.</p>}
      </section>
      <p className="muted" style={{marginTop:26}}>The financial summary is an operating estimate, not an audited profit statement. Taxes, unpaid bills and other adjustments are not included. <Settings size={12} style={{display:"inline"}}/> <ChartColumnIncreasing size={12} style={{display:"inline"}}/></p>
    </main>
  </div>;
}
