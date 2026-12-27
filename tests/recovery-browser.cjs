// Local-only HTTPS fixture against the real production UI. No live email or account writes.
const assert=require("node:assert/strict"),{chromium}=require("playwright-core"),{spawn,spawnSync}=require("node:child_process"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),https=require("node:https"),http=require("node:http");
const {setTimeout:delay}=require("node:timers/promises");
const port=4204,securePort=4205,origin="https://localhost:"+securePort;
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"eezy-recovery-"));
 const key=path.join(dir,"key.pem"),cert=path.join(dir,"cert.pem");
 assert.equal(spawnSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-keyout",key,"-out",cert],{stdio:"ignore"}).status,0);
 const server=spawn(process.execPath,["--require",path.join(__dirname,"fixtures/recovery-api.cjs"),require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,EEZY_AUTH_SITE_URL:origin},stdio:["ignore","ignore","inherit"]});
 const proxy=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},(req,res)=>{
  const upstream=http.request({hostname:"127.0.0.1",port,method:req.method,path:req.url,headers:{...req.headers,"x-forwarded-host":req.headers.host,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
  upstream.on("error",()=>{res.statusCode=502;res.end()});req.pipe(upstream)
 }).listen(securePort);
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch("http://127.0.0.1:"+port)).ok)break}catch{}await delay(200)}
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:375,height:830},isMobile:true,hasTouch:true,serviceWorkers:"block"});
  await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const page=await ctx.newPage();await page.goto(origin+"/recover");
  await page.getByLabel("Registered email").fill("test@example.invalid");await page.getByRole("button",{name:"Send reset email"}).click();
  await page.getByRole("heading",{name:"Check your email."}).waitFor();
  await page.getByRole("link",{name:"Request another email"}).click();
  await page.getByLabel("Registered email").fill("test@example.invalid");await page.getByRole("button",{name:"Send reset email"}).click();
  await page.getByRole("alert").filter({hasText:"Please wait a minute"}).waitFor();
  await page.goto(origin+"/recover/callback?code=fixture-code");await page.getByRole("heading",{name:"Confirm your reset."}).waitFor();
  await page.goto(origin+"/recover/callback?code=fixture-code");await page.getByRole("heading",{name:"Confirm your reset."}).waitFor();
  await page.getByRole("button",{name:"Continue to new password"}).click();
  await page.getByRole("heading",{name:"Choose a new password."}).waitFor();
  await page.goto(origin+"/recover?error=expired");await page.getByRole("heading",{name:"Choose a new password."}).waitFor();
  await page.getByLabel("New password (at least 10 characters)").fill("Example-only-password123");await page.getByLabel("Confirm password").fill("Example-only-password123");
  await page.getByRole("button",{name:"Save new password"}).click();await page.getByText("Your password has been reset. Log in with your new password.").waitFor();
  await ctx.close();
  const separate=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:375,height:830},serviceWorkers:"block"});
  await separate.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await separate.newPage();await p.goto(origin+"/recover/callback?code=fixture-code");await p.getByRole("alert").filter({hasText:"different browser"}).waitFor();
  await p.getByRole("link",{name:"Already have a reset code?"}).click();await p.getByLabel("Registered email").fill("test@example.invalid");await p.getByLabel("One-time reset code").fill("000000");await p.getByRole("button",{name:"Verify code"}).click();await p.getByRole("alert").filter({hasText:"invalid or expired"}).waitFor();
  await p.getByLabel("Registered email").fill("test@example.invalid");await p.getByLabel("One-time reset code").fill("123456");await p.getByRole("button",{name:"Verify code"}).click();await p.getByRole("heading",{name:"Choose a new password."}).waitFor();
  await p.getByLabel("New password (at least 10 characters)").fill("Example-only-password123");await p.getByLabel("Confirm password").fill("Example-only-password123");await p.getByRole("button",{name:"Save new password"}).click();await p.getByText("Your password has been reset. Log in with your new password.").waitFor();
  assert.equal((await separate.cookies()).some(c=>c.name==="eezy_recovery_session"),false);
  await separate.close();
  console.log("PASS: mobile request → rate-limit preserve → repeat link → new password → login; separate browser OTP and stale/malformed link recovery.");
 }finally{if(browser)await browser.close();proxy.close();server.kill();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
