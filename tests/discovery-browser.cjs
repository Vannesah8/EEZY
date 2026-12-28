// Run after npm run build: PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium node tests/discovery-browser.cjs
const assert=require("node:assert/strict"),{chromium}=require("playwright-core"),{spawn}=require("node:child_process"),path=require("node:path"),{setTimeout:delay}=require("node:timers/promises");
const port=4199,origin="http://127.0.0.1:"+port;
(async()=>{
 const server=spawn(process.execPath,["--require",path.resolve(__dirname,"fixtures/discovery-preload.cjs"),require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,EEZY_LOCAL_DEMO_ENABLED:"false"},stdio:["ignore","ignore","inherit"]});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(origin)).ok)break}catch{}await delay(200)}
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:["--disable-dev-shm-usage","--no-sandbox"]});
  const context=async(width,token)=>{
   const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block",isMobile:width<500,hasTouch:width<500});
   await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   if(token)await ctx.addCookies([{name:"eezy_technician_session",value:token,domain:"127.0.0.1",path:"/start"}]);return ctx;
  };
  for(const width of [320,375,1280]){
   const ctx=await context(width,"customer");
   try{
    const page=await ctx.newPage();await page.goto(origin+"/start");await page.waitForURL(origin+"/start/discover");
    await page.getByRole("heading",{name:"Find a beauty professional."}).waitFor();
    await page.getByLabel("Service or business").fill("gel pedicure");await page.getByLabel("Location").fill("Kilimani");await page.getByLabel("Category").selectOption("nails");await page.getByRole("button",{name:"Search"}).click();
    await page.getByText("Matching treatments: Gel pedicure").waitFor();await page.getByText("Studio One",{exact:true}).waitFor();
    const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(dims.scroll<=dims.width+1,JSON.stringify(dims));
    if(width<500)await page.getByRole("navigation",{name:"Mobile primary navigation"}).getByRole("link",{name:"Bookings"}).waitFor();
    else await page.getByRole("navigation",{name:"Customer navigation"}).getByRole("link",{name:"Saved"}).waitFor();
    await page.getByLabel("Location").fill("Unknown place");await page.getByRole("button",{name:"Search"}).click();await page.getByText("No matching businesses yet.").waitFor();
   }finally{await ctx.close()}
  }
  for(const [token,heading] of [["legacy","Welcome to EEZY."],["provider","Account"]]){
   const ctx=await context(375,token);try{const page=await ctx.newPage();await page.goto(origin+"/start");await page.getByRole("heading",{name:heading,exact:true}).waitFor();assert.equal(new URL(page.url()).pathname,"/start")}finally{await ctx.close()}
  }
  const guest=await context(375);try{
   const page=await guest.newPage();await page.goto(origin+"/discover?q=gel+pedicure");const href=await page.getByRole("link",{name:"Create account"}).getAttribute("href");
   assert.match(new URLSearchParams(href.split("?")[1]).get("next"),/^\/start\/discover\?/);
   await page.goto(origin+"/signup?next="+encodeURIComponent("/start/book/fixture-studio?day=2027-01-02"));await page.getByRole("button",{name:"Create customer account"}).waitFor();assert.equal(await page.locator('input[name="next"]').first().getAttribute("value"),"/start/book/fixture-studio?day=2027-01-02");
  }finally{await guest.close()}
  console.log("Discovery browser fixtures passed");
 }finally{await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
