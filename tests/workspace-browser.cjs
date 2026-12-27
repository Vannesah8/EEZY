// Test the actual workspace production UI against a local-only mock, never live accounts.
const {chromium}=require("playwright-core"),assert=require("node:assert/strict"),{spawn}=require("node:child_process"),path=require("node:path"),{setTimeout:delay}=require("node:timers/promises");
const port=4208,origin="http://127.0.0.1:"+port,root=origin+"/start/workspace";
(async()=>{
 const server=spawn(process.execPath,["--require",path.join(__dirname,"fixtures/workspace-api.cjs"),require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{stdio:["ignore","ignore","inherit"]});
 let browser;
 try{
  let ready=false;for(let i=0;i<50;i++){try{if((await fetch(origin,{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await delay(200)}
  assert(ready,"Fixture server failed to start");
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
  async function context(width,token="qa-dashboard-owner"){
   const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,serviceWorkers:"block",reducedMotion:"reduce"});
   await ctx.addCookies([{name:"eezy_technician_session",value:token,url:origin}]);
   await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   return ctx
  }
  for(const width of [320,375,430,768,1280,1600]){
   const ctx=await context(width);
   try{
    const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
    for(const [section,heading] of [["overview","Overview"],["appointments","Bookings"],["clients","Clients"],["services","Services"],["finances","Money"],["settings","Working hours"]]){
     await page.goto(root+(section==="overview"?"":"?section="+section));
     await page.getByRole("heading",{name:heading,exact:true,level:1}).waitFor();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),section+" overflow "+width);
     if(section==="overview"){
      if(process.env.EEZY_QA_SNAPSHOT_DIR&&[375,1280].includes(width))await page.screenshot({path:require("node:path").join(process.env.EEZY_QA_SNAPSHOT_DIR,"workspace-"+width+".png"),fullPage:true});
      assert.equal(await page.getByRole("region",{name:"Today's business figures"}).getByText("KES 1,800",{exact:true}).count(),1);
      assert.equal(await page.getByRole("heading",{name:"Today's schedule",exact:true}).count(),1);
      assert.equal(await page.getByRole("heading",{name:"Gel manicure",exact:true}).count(),1);
      assert.equal(await page.getByRole("heading",{name:"Hair braiding",exact:true}).count(),1);
      if(width===375){await page.getByRole("navigation",{name:"Mobile primary navigation"}).getByRole("link",{name:"Bookings",exact:true}).click();await page.getByRole("heading",{name:"Bookings",level:1}).waitFor()}
     }
     if(section==="appointments"&&width===375){
      await page.locator('select[name="client"]').selectOption("44444444-4444-4444-8444-444444444444");
      await page.locator('select[name="service"]').selectOption("55555555-5555-4555-8555-555555555555");
      await page.locator('input[name="time"]').fill("16:00");
      await page.getByRole("button",{name:"Add appointment",exact:true}).click();
      await page.getByRole("status").filter({hasText:"Changes saved."}).waitFor();
      const manage=page.getByText("Manage appointment",{exact:true}).first();await manage.click();await page.getByRole("button",{name:"Save status",exact:true}).first().click();
      await page.getByRole("status").filter({hasText:"Changes saved."}).waitFor();
     }
    }
    await page.goto(origin+"/start");await page.getByRole("heading",{name:"Account",level:1}).waitFor();assert(await page.getByRole("link",{name:"Open dashboard",exact:true}).isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Account overflow "+width);
    assert.deepEqual(errors,[]);
    console.log("Workspace six sections passed "+width+"px")
   }finally{await ctx.close()}
  }
  for(const [token,expected] of [["qa-dashboard-empty","No bookings today"],["qa-dashboard-readonly","Read-only access."]]){
   const ctx=await context(375,token);try{
    const p=await ctx.newPage();await p.goto(root);await p.getByText(expected,{exact:false}).first().waitFor();
    if(token.endsWith("readonly")){assert.equal(await p.getByRole("link",{name:"New booking",exact:true}).count(),0);await p.goto(root+"?section=appointments");assert.equal(await p.getByRole("heading",{name:"New appointment",exact:true}).count(),0)}
   }finally{await ctx.close()}
  }

  const ordinary=await context(375);try{
   const p=await ordinary.newPage();await p.goto(root+"?preview=sample");await p.getByText("The temporary sample preview is unavailable",{exact:false}).waitFor();assert.equal(await p.getByText("Sample data · Preview only",{exact:true}).count(),0);
  }finally{await ordinary.close()}
  if(process.env.EEZY_QA_PREVIEW_UID){
   const preview=await context(375,"qa-dashboard-preview");try{
    const p=await preview.newPage();await p.goto(root+"?preview=sample");
    await p.getByText("Sample data · Preview only",{exact:true}).waitFor();await p.getByText("KES 3,700",{exact:true}).waitFor();if(process.env.EEZY_QA_SNAPSHOT_DIR)await p.screenshot({path:path.join(process.env.EEZY_QA_SNAPSHOT_DIR,"sample-overview.png"),fullPage:true});assert.equal(await p.getByText("Sample Beauty Studio",{exact:true}).last().isVisible(),true);
    assert.equal(await p.getByText("Manage appointment",{exact:true}).count(),0);
    await p.getByRole("navigation",{name:"Mobile primary navigation"}).getByRole("link",{name:"Clients"}).click();await p.getByRole("heading",{name:"Amara M."}).waitFor();
    assert.equal(await p.getByRole("link",{name:"Add client",exact:true}).count(),0);
    await p.getByRole("link",{name:"Exit preview",exact:true}).click();await p.getByRole("heading",{level:1,name:"Overview"}).waitFor();assert.equal(await p.getByText("Sample data · Preview only",{exact:true}).count(),0);
    console.log("Designated owner preview, isolated sample navigation, exit and read-only restrictions passed.")
   }finally{await preview.close()}
  }
  console.log("Empty, read-only and unauthorised preview dashboards verified.");
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
