import "server-only";

// Keep fixtures opt-in for local development and tests only. No hosted Vercel
// environment (including Preview) can enable them accidentally.
export function localDemoEnabled(env:NodeJS.ProcessEnv=process.env){
 return env.EEZY_LOCAL_DEMO_ENABLED==="true"&&!env.VERCEL&&!env.VERCEL_ENV&&!env.VERCEL_URL;
}

// M-Pesa and optional Paystack simulations use the same designated account.
// A successful workspace lookup is not, by itself, permission to run a test.
export function paymentSandboxTester(user:{id:string;email?:string}|null,expectedUserId:string){
 const expected=process.env.EEZY_DARAJA_TESTER_EMAIL?.trim().toLowerCase();
 return !!expected&&!!user&&!!expectedUserId&&user.id===expectedUserId&&user.email?.trim().toLowerCase()===expected;
}
