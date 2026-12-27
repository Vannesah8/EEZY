// Run after npm run build. This test uses only local fixtures, never database API writes.
const {chromium}=require("playwright-core"),assert=require("node:assert/strict"),{spawn}=require("node:child_process"),path=require("node:path"),{setTimeout:delay}=require("node:timers/promises");
const port=Number(process.env.EEZY_PROVIDER_TEST_PORT||4195),origin="http://127.0.0.1:"+port;
assert(Number.isInteger(port)&&port>=1024&&port<=65535);
let tomorrow=new Date(Date.parse(new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())+"T00:00:00Z")+86400000).toISOString().slice(0,10);
if(new Date(tomorrow+"T00:00:00Z").getUTCDay()===0)tomorrow=new Date(Date.parse(tomorrow+"T00:00:00Z")+86400000).toISOString().slice(0,10);
(async()=>{
 const server=spawn(process.execPath,["--require",path.join(__dirname,"fixtures/provider-calendar-api.cjs"),require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{stdio:["ignore","ignore","inherit"]});
 let browser;
 try{
  let ready=false;for(let i=0;i<40;i++){try{if((await fetch(origin,{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await delay(250)}
  assert(ready,"Local fixture server did not start");
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  for(const width of [320,375,430,768,1280,1600]){
   const ctx=await browser.newContext({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:"block"});
   try{
    await ctx.addCookies([{name:"eezy_technician_session",value:"qa-provider-test",url:origin}]);
    await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const page=await ctx.newPage(),route=origin+"/start/schedule?day="+tomorrow;
    assert.equal((await page.goto(route,{waitUntil:"domcontentloaded"})).status(),200);
    await page.getByText("Hair braiding",{exact:true}).waitFor();
    assert.equal(await page.getByText("Pedicure",{exact:true}).count(),1,"Second appointment is present despite one-row API cap");
    assert(await page.getByText("Pending",{exact:true}).count()>=1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Day overflow "+width);
    if(width===375){
     const nav=page.getByRole("navigation",{name:"Mobile primary navigation"});
     assert.equal(await nav.getByRole("link",{name:"Calendar",exact:true}).getAttribute("aria-current"),"page");
     assert.equal(await nav.getByRole("link",{name:"Bookings",exact:true}).count(),1);
     await page.getByRole("link",{name:"+ Book time",exact:true}).first().click();
     await page.getByRole("heading",{name:"New appointment",exact:true}).waitFor();
     assert.equal(await page.getByLabel("Start time (EAT)").last().inputValue(),"09:00");
     await page.getByRole("button",{name:"Save appointment",exact:true}).click();
     await page.getByRole("status").filter({hasText:"Schedule saved"}).waitFor();
    }
    await page.getByRole("link",{name:"Week",exact:true}).click();
    await page.getByText("Hair braiding",{exact:true}).waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Week overflow "+width);
    if(width===375){
     await page.getByLabel("Beauty provider").selectOption("22222222-2222-4222-8222-222222222222");
     await page.getByRole("button",{name:"Apply",exact:true}).click();
     await page.getByRole("heading",{name:"Calendar unavailable",exact:true}).waitFor();
     assert.equal(await page.getByText("Free time",{exact:true}).count(),0);
    }
    console.log("Provider day/week passed "+width+"px");
   }finally{await ctx.close()}
  }
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
