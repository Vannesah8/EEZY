// Run after npm run build. Use a locally installed Chromium (or npx playwright-core install chromium).
// Explicitly local; no real customer accounts, payments or external network requests.
const {chromium}=require("playwright-core"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process"),{setTimeout:delay}=require("node:timers/promises");
const port=Number(process.env.EEZY_TEST_PORT||4173);
assert(Number.isInteger(port)&&port>=1024&&port<=65535,"Invalid test port");
const origin="http://127.0.0.1:"+port;
const routes=["/","/signup","/signup?next=%2Fstart%2Fcustomer","/signup?next=%2Fstart%3Fonboarding%3Dbusiness","/login","/recover","/book","/install","/dashboard"];
(async()=>{
 const server=spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{stdio:["ignore","ignore","inherit"]});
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
  console.log(JSON.stringify({routeViewportChecks:count,problems},null,2));
  assert.deepEqual(problems,[],"Responsive browser smoke checks failed");
 }finally{if(browser)await browser.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
