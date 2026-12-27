import Link from "next/link";
import {businessSetup} from "../lib/auth-intent";
import s from "./beauty.module.css";

const photo=(id:number,width:number)=>"https://images.pexels.com/photos/"+id+"/pexels-photo-"+id+".jpeg?auto=compress&cs=tinysrgb&w="+width;
const businessSignup="/signup?next="+encodeURIComponent(businessSetup);
export default function Home(){
 return <main className={s.site}>
  <header className={s.top}>
   <Link className={s.brand} href="/" aria-label="Eezy home">eezy<span>.</span></Link>
   <nav className={s.links} aria-label="Main navigation">
    <Link href="/discover">Find a salon</Link><a href="#features">Features</a><a href="#how">How it works</a><a href="#pricing">Pricing</a>
   </nav>
   <div className={s.navActions}><Link href="/login">Log in</Link><Link className={s.primary} href={businessSignup}>Get started <span aria-hidden="true">↗</span></Link></div>
  </header>

  <section className={s.hero}>
   <div className={s.heroText}>
    <p className={s.kicker}><span/> FOR BEAUTY PROFESSIONALS IN KENYA</p>
    <h1>Beauty bookings,<br/><em>made easy.</em></h1>
    <p className={s.intro}>Manage appointments, clients and earnings from your phone.</p>
    <div className={s.actions}>
     <Link className={s.primary} href={businessSignup}>Start free trial <span aria-hidden="true">↗</span></Link>
     <Link className={s.secondary} href="/discover">Find a beauty professional ↗</Link>
    </div>
    <p className={s.fine}>14-day business trial. No card required.</p>
   </div>
   <div className={s.heroVisual}><img src={photo(7755665,1800)} alt="A nail technician and her client in a manicure salon" fetchPriority="high" width={1200} height={1200}/></div>
  </section>

  <section id="features" className={s.featureSection}>
   <div className={s.sectionHead}><h2>Manage your <em>business.</em></h2></div>
   <div className={s.editorial}>
    <article className={s.editorialMain}>
     <img src={photo(9718365,1200)} alt="Nail professional applying polish during a manicure" width={800} height={900} loading="lazy"/>
     <div><h3>Online bookings</h3><p>Set working hours and share your booking link.</p></div>
    </article>
    <div className={s.stack}>
     <article className={s.clientFeature}>
      <img src={photo(3736313,900)} alt="Hands choosing from a nail colour palette" width={700} height={420} loading="lazy"/>
      <div><h3>Client records</h3><p>Keep preferences and appointment history.</p></div>
     </article>
     <article className={s.cashFeature}><h3>Income and expenses</h3><p>Record payments, deposits and business costs.</p></article>
    </div>
   </div>
  </section>

  <section id="how" className={s.how}>
   <div><h2>Get started in three steps.</h2></div>
   <ol>
    <li><span>01</span><div><h3>Create your business account.</h3></div></li>
    <li><span>02</span><div><h3>Add services and availability.</h3></div></li>
    <li><span>03</span><div><h3>Share your booking link.</h3></div></li>
   </ol>
  </section>

  <section id="pricing" className={s.pricing}>
   <div><h2>Simple pricing.</h2><p>Try EEZY for 14 days. No automatic charges.</p></div>
   <article className={s.plan}>
    <span>STANDARD PLAN</span>
    <div className={s.price}><b>KES 500</b><small>/ month</small></div>
    <p>Bookings, client records and finances.</p>
    <Link className={s.primary} href={businessSignup}>Start free trial ↗</Link>
    <small className={s.fine}>Graduate plan: KES 200/month for eligible, approved accounts.</small>
   </article>
  </section>

  <footer className={s.footer}><Link className={s.brand} href="/">eezy<span>.</span></Link><p><Link href="/install">Install EEZY</Link></p><Link href="/login">Log in</Link><Link href="/discover">Discover</Link></footer>
 </main>
}
