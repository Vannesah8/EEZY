// Run after npm run build: PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium node tests/customer-calendar-browser.cjs
const assert=require("node:assert/strict"),{chromium}=require("playwright-core"),{spawn}=require("node:child_process"),path=require("node:path"),{setTimeout:delay}=require("node:timers/promises");
const port=4197,origin="http://127.0.0.1:"+port,route="/start/book/calendar-fixture";
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dayOffset=n=>new Date(Date.parse(today+"T00:00:00Z")+86400000*n).toISOString().slice(0,10);
const dateName=n=>new Intl.DateTimeFormat("en-KE",{weekday:"long",month:"long",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(dayOffset(n)+"T12:00:00Z"));
const fixture=path.resolve(__dirname,"fixtures/customer-booking-preload.cjs"),second="00000000-0000-4000-8000-000000000002";
(async()=>{
 const server=spawn(process.execPath,["--require",fixture,require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,EEZY_LOCAL_DEMO_ENABLED:"false"},stdio:["ignore","ignore","inherit"]});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(origin)).ok)break}catch{}await delay(200)}
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:["--disable-dev-shm-usage","--no-sandbox"]});
  for(const width of [320,375,768,1280]){
   const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block",isMobile:width<500,hasTouch:width<500});
   try{
    await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(origin+route);await page.getByRole("heading",{name:"Fixture Beauty Studio"}).waitFor();
    assert.equal(await page.locator('input[name="starts"]:enabled').count(),3);
    assert.equal(await page.locator('input[name="starts"]:disabled').count(),3);
    assert.equal(await page.getByText("Hair booked",{exact:true}).count(),2);
    const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(dimensions.scroll<=dimensions.width+1,JSON.stringify({width,...dimensions}));
    await page.locator('label[data-state="open"]').first().click();
    await page.waitForFunction(()=>!!document.querySelector('label[data-selected="true"]'));
    const href=await page.getByRole("link",{name:"Log in to book"}).getAttribute("href");
    assert.ok(new URLSearchParams(href.split("?")[1]).get("next").includes("starts="));
    if(width===375){
     await page.getByText(/Get directions ·/).click();
     assert.match(await page.getByRole("link",{name:"Google Maps",exact:true}).getAttribute("href"),/^https:\/\/www\.google\.com\/maps\/dir\/\?/);
     assert.equal(await page.getByRole("link",{name:"Uber",exact:true}).getAttribute("href"),"https://m.uber.com/");
     assert.equal(await page.getByRole("link",{name:"Bolt",exact:true}).getAttribute("href"),"https://m.bolt.eu/");
     await page.getByText(/Get directions ·/).click();
     await page.getByRole("link",{name:dateName(1),exact:true}).click();
     await page.waitForURL(u=>u.searchParams.get("day")===dayOffset(1));
     await page.locator('input[name="starts"]:enabled').first().waitFor({state:"attached"});
     assert.equal(await page.locator('input[name="starts"]:enabled').count(),2);
     await page.locator('select[name="roster"]').selectOption(second);
     await page.getByRole("button",{name:"Show availability"}).click();
     await page.waitForURL(u=>u.searchParams.get("roster")===second);
     assert.equal(await page.locator('input[name="starts"]:enabled').count(),1);
     const selected=await page.locator('input[name="starts"]:enabled').first().getAttribute("value");
     await page.locator('label[data-state="open"]').first().click();
     const returnUrl=new URLSearchParams((await page.getByRole("link",{name:"Log in to book"}).getAttribute("href")).split("?")[1]).get("next");
     await ctx.addCookies([{name:"eezy_technician_session",value:"fixture-token",url:origin}]);
     await page.goto(origin+returnUrl);
     assert.equal(await page.locator('input[name="starts"]:checked').getAttribute("value"),selected);
     await page.getByLabel("Your name").fill("Local fixture");await page.getByLabel("Phone (international format)").fill("+15550100000");
     await page.getByRole("checkbox").check();
     assert.deepEqual(await page.locator('form[aria-label="Book an appointment"]').evaluate(f=>[...f.elements].filter(e=>!e.validity.valid).map(e=>[e.name,e.validationMessage])),[]);
     await page.getByRole("button",{name:"Request appointment"}).click();
     await page.waitForURL(u=>u.pathname==="/start/customer"&&u.searchParams.get("message")==="requested").catch(async error=>{throw Error("Request did not reach confirmation: "+page.url()+" "+(await page.locator("main").innerText()),{cause:error})});
     await page.getByRole("dialog",{name:"Thank you, Local fixture."}).waitFor();
     assert.equal(await page.getByRole("dialog").getByText("Pending confirmation",{exact:true}).count(),1);
     assert.equal(await page.getByRole("dialog").getByText("Braids",{exact:true}).count(),1);
     await page.getByRole("button",{name:"View my appointment"}).click();
     await page.getByRole("status").filter({hasText:"Request saved."}).waitFor();
     await page.reload();
     assert.equal(await page.getByRole("dialog").count(),0,"Dismissed receipt does not reopen");
     await page.getByRole("heading",{name:"Braids · Fixture Beauty Studio"}).waitFor();
     await page.goto(origin+route+"?day="+dayOffset(2));await page.getByText("Availability couldn’t be confirmed.").waitFor();assert.equal(await page.locator('input[name="starts"]:enabled').count(),0);
     await page.goto(origin+route+"?day="+dayOffset(3));await page.getByText("No available starts for this date.").waitFor();assert.equal(await page.locator('input[name="starts"]:enabled').count(),0);
     await page.getByRole("link",{name:"Next 7 days"}).click();await page.waitForURL(u=>u.searchParams.get("day")===dayOffset(7));
     await page.getByRole("link",{name:"Previous 7 days"}).click();await page.waitForURL(u=>u.searchParams.get("day")===today);
    }
    assert.deepEqual(errors,[]);console.log("Customer booking calendar:",width+"px","passed");
   }finally{await ctx.close()}
  }
 }finally{await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
