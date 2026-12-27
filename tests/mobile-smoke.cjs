// Run after npm run build. Use a locally installed Chromium (or npx playwright-core install chromium).
// Explicitly local; no real customer accounts, payments or external network requests.
const {chromium}=require("playwright-core"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process"),{setTimeout:delay}=require("node:timers/promises");
const port=Number(process.env.EEZY_TEST_PORT||4173);
assert(Number.isInteger(port)&&port>=1024&&port<=65535,"Invalid test port");
const origin="http://127.0.0.1:"+port;
const routes=["/","/signup","/signup?next=%2Fstart%2Fcustomer","/signup?next=%2Fstart%3Fonboarding%3Dbusiness","/login","/recover","/book","/install","/dashboard"];
(async()=>{
 const start=(demo,p)=>spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(p)],{stdio:["ignore","ignore","inherit"],env:{...process.env,EEZY_LOCAL_DEMO_ENABLED:demo?"true":"false"}});
 const server=start(true,port);
 let production;
 let browser;
 try{
  let ready=false;
  for(let i=0;i<40;i++){
   assert.equal(server.exitCode,null,"Local Next.js server stopped");
   try{const response=await fetch(origin,{signal:AbortSignal.timeout(1000)});if(response.ok){ready=true;break}}catch{}
   await delay(250);
  }
  assert(ready,"Local Next.js server did not start");
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:["--disable-dev-shm-usage","--no-sandbox"]});
  const problems=[];let count=0;
  for(const width of [320,375,430,768,1280]){
   const ctx=await browser.newContext({viewport:{width,height:850},deviceScaleFactor:1,isMobile:width<500,hasTouch:width<500,serviceWorkers:"block"});
   try{
    await ctx.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const page=await ctx.newPage();page.on("pageerror",error=>problems.push({width,error:error.message}));
    for(const pathname of routes){
     const res=await page.goto(origin+pathname,{waitUntil:"domcontentloaded"});
     await page.locator("main").waitFor();
     const size=await page.evaluate(async()=>{const font=await document.fonts.load('100 40px "Montserrat Variable"');await document.fonts.ready;const brand=document.querySelector('main .logo, main a[class*="brand"]');const wordmark=brand?await document.fonts.load('400 40px "Bodoni Moda Variable"','EEZY.'):[];return {width:innerWidth,scroll:document.documentElement.scrollWidth,fontLoaded:font.some(face=>face.status==="loaded"),bodyFont:getComputedStyle(document.body).fontFamily,logoFont:brand?getComputedStyle(brand).fontFamily:null,logoLoaded:!brand||wordmark.some(face=>face.status==="loaded")}});
     if(!res||res.status()!==200||size.scroll>size.width+1||!size.fontLoaded||!size.bodyFont.includes("Montserrat Variable")||!size.logoLoaded||(size.logoFont!==null&&!size.logoFont.includes("Bodoni Moda Variable")))problems.push({pathname,width,status:res?.status(),...size});
     count++;
    }
    if(width===375){
     await page.goto(origin+"/signup",{waitUntil:"domcontentloaded"});
     await page.getByRole("link",{name:/I run a beauty business/}).click();
     await page.getByRole("button",{name:"Create business account"}).waitFor();
     await page.getByRole("link",{name:"Change account type"}).click();
     await page.getByRole("link",{name:/I\x27m a customer/}).click();
     await page.getByRole("button",{name:"Create customer account"}).waitFor();
     await page.goto(origin+"/book",{waitUntil:"domcontentloaded"});
     await page.getByRole("textbox",{name:"Fictional name"}).fill("QA local");
     await page.getByRole("button",{name:/, available$/}).first().click();
     await page.getByRole("button",{name:/Request demo appointment/}).click();
     await page.getByRole("status").filter({hasText:"Demo request saved"}).waitFor();
     console.log("375px booking interaction: passed");
    }
   }finally{await ctx.close()}
  }
  // A separate default-mode server must redirect both legacy paths without exposing fixtures.
  const productionPort=port===65535?port-1:port+1,productionOrigin="http://127.0.0.1:"+productionPort;
  production=start(false,productionPort);
  let productionReady=false;
  for(let i=0;i<40;i++){
   assert.equal(production.exitCode,null,"Default-mode Next.js server stopped");
   try{const response=await fetch(productionOrigin,{signal:AbortSignal.timeout(1000)});if(response.ok){productionReady=true;break}}catch{}
   await delay(250);
  }
  assert(productionReady,"Default-mode server did not start");
  for(const [path,target] of [["/book","/discover"],["/dashboard","/start"]]){
   const res=await fetch(productionOrigin+path,{redirect:"manual"});
   assert.equal(res.status,307);assert.equal(res.headers.get("location"),target);
  }
  const ctx=await browser.newContext({serviceWorkers:"block"});
  try{
   await ctx.route("**/*",route=>new URL(route.request().url()).origin===productionOrigin?route.continue():route.abort());
   const page=await ctx.newPage();await page.goto(productionOrigin,{waitUntil:"domcontentloaded"});
   assert.equal(await page.locator('a[href="/book"], a[href="/dashboard"]').count(),0);
   const home=await page.locator("main").innerText();assert.doesNotMatch(home,/Angela|GOOD MORNING, ALICE|EXAMPLE DAILY CASH|KES 4,500|Booking demo/);
   assert.match(home,/Beauty bookings,\s*made easy/);
   assert.match(home,/14-day business trial/);
   assert.match(home,/KES 500/);
   assert.match(home,/KES 200\/month for eligible, approved accounts/);
   assert.doesNotMatch(home,/Click-to-send WhatsApp reminders|YOUR CASH OVERVIEW/);
   assert(home.trim().split(/\s+/).length<=160,"Homepage copy should stay concise");
   await page.getByRole("link",{name:"Start free trial",exact:true}).first().click();
   await page.getByRole("heading",{name:"Start your business account."}).waitFor();
   assert.match(new URL(page.url()).searchParams.get("next")||"",/^\/start\?onboarding=business$/);
   await page.goto(productionOrigin,{waitUntil:"domcontentloaded"});
   await page.getByRole("link",{name:/Find a beauty professional/}).click();
   await page.getByRole("heading",{name:/Find a beauty professional/}).waitFor();

   await page.goto(productionOrigin+"/start",{waitUntil:"domcontentloaded"});
   assert.equal(await page.locator('a[href="/dashboard"]').count(),0);
  }finally{await ctx.close()}
  console.log("Default-mode fixture isolation: passed");
  console.log(JSON.stringify({routeViewportChecks:count,problems},null,2));
  assert.deepEqual(problems,[],"Responsive browser smoke checks failed");
 }finally{if(browser)await browser.close();server.kill();if(production)production.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
