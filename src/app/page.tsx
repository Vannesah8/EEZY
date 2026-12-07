import Link from "next/link";
import { ArrowRight, CalendarDays, ChartNoAxesCombined, Gift, HeartHandshake, MessageCircleMore, Sparkles, WalletCards } from "lucide-react";

const benefits = [
  { icon: CalendarDays, title: "Bookings without back-and-forth", description: "Share one link with clients to showcase services and appointment options." },
  { icon: WalletCards, title: "Know your numbers", description: "Record money received, expenses and what your business actually earns." },
  { icon: MessageCircleMore, title: "Made for WhatsApp", description: "Stay in touch with regulars using easy click-to-send messages." },
];
const plans = [
  {name:"Starter",price:"Free",tag:"For getting started",description:"A personal page, basic client notes and up to 20 bookings each month."},
  {name:"Graduate",price:"KES 200",tag:"For verified new graduates",description:"Unlimited bookings, client history and financial insights. Introductory offer; verification required."},
  {name:"Pro",price:"KES 599",tag:"For growing independents",description:"Retention tools, performance insights and enhanced storefront branding."},
  {name:"Studio",price:"KES 1,999",tag:"For small teams",description:"Plan for multiple professionals, reporting and staff scheduling."},
];
export default function Home() {
  return <main>
    <div className="container"><header className="topbar">
      <Link href="/" className="brand" aria-label="Eezy home">eezy.<span>by Venn Tech</span></Link>
      <nav className="nav" aria-label="Main navigation">
        <a href="#features">Features</a><a href="#pricing">Pricing</a><Link href="/dashboard" className="btn">Explore demo <ArrowRight size={15}/></Link>
      </nav>
    </header></div>
    <section className="container hero">
      <div>
        <span className="eyebrow">Made for Kenyan beauty professionals</span>
        <h1>Make more time for <em>your magic.</em></h1>
        <p>A simpler way to manage appointments, remember your clients and understand your earnings. Your talent runs the show. Let Eezy handle the details.</p>
        <div className="actions"><Link href="/dashboard" className="btn">Explore the dashboard <ArrowRight size={17}/></Link><Link href="/book/demo" className="btn btn-outline">See a booking page</Link></div>
        <p className="muted" style={{fontSize:12,marginTop:19}}>Early-stage product preview · No live payments or bookings yet</p>
      </div>
      <div className="visual" aria-label="Illustrative dashboard preview">
        <div className="mock">
          <span className="pill"><Sparkles size={12} style={{display:"inline",marginRight:5}}/> Your business, looking good</span>
          <h3>Good morning, Jane!</h3><span className="muted">A little peek at your day</span>
          <div style={{background:"#f9edf1",borderRadius:15,padding:18,marginTop:19}}>
            <div className="muted">Money received this month</div>
            <div style={{fontFamily:"Georgia,serif",fontSize:32,color:"#854b60",marginTop:8}}>KES 50,000</div>
            <span className="muted">Illustrative sample</span>
          </div>
          <div className="mock-row"><span><span className="dot"/>Upcoming bookings</span><strong>4</strong></div>
          <div className="mock-row"><span><span className="dot"/>Regular clients</span><strong>28</strong></div>
          <div className="mock-row" style={{border:0}}><span><span className="dot"/>Business goals</span><strong>On track</strong></div>
        </div>
      </div>
    </section>
    <section style={{background:"white"}} id="features"><div className="container section">
      <span className="eyebrow">A little less admin, a lot more you</span>
      <h2>Everything you need to grow, <em style={{color:"#a46176"}}>beautifully.</em></h2>
      <div className="tiles">{benefits.map(({icon:Icon,title,description})=><div className="tile" key={title}><Icon size={28} strokeWidth={1.5} color="#a46176"/><h3>{title}</h3><p>{description}</p></div>)}</div>
    </div></section>
    <section className="container section" id="pricing">
      <span className="eyebrow">Grow at your own pace</span><h2>Simple plans for every chapter.</h2>
      <p style={{color:"#806c74",maxWidth:740,lineHeight:1.7}}>We believe new beauty graduates deserve a head start. The KES 200 graduate offer is a proposed introductory plan; eligibility, duration and included features will be finalised after pilot testing.</p>
      <div className="prices">{plans.map(plan=><div className="price" key={plan.name}><span className="pill">{plan.tag}</span><h3>{plan.name}</h3><strong>{plan.price}</strong><span className="muted">{plan.price==="Free"?"":"/ month"}</span><p>{plan.description}</p></div>)}</div>
    </section>
    <section className="container section" style={{textAlign:"center",paddingTop:25}}>
      <Gift size={30} color="#a46176"/><h2>Your clients. Your craft. Your future.</h2>
      <p style={{color:"#806c74",maxWidth:580,margin:"0 auto 24px",lineHeight:1.7}}>Eezy is being developed with independent beauty professionals in mind. Explore our demonstration and help shape what comes next.</p>
      <Link href="/dashboard" className="btn">See how Eezy works <ArrowRight size={17}/></Link>
    </section>
    <footer className="footer"><div className="container" style={{display:"flex",gap:16,flexWrap:"wrap",justifyContent:"space-between"}}><span>© 2026 Eezy · A Venn Tech product</span><span><HeartHandshake size={13} style={{display:"inline",verticalAlign:"middle"}}/> Made for beauty entrepreneurs in Kenya</span></div></footer>
  </main>;
}
