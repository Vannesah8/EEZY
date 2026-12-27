const assert=require("node:assert/strict");
const {test}=require("node:test");
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const filename=path.join(__dirname,"../lib/daraja-production-readiness.ts");
const compiled=ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},reportDiagnostics:true,fileName:filename});
assert.equal(compiled.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length??0,0);
const mod={exports:{}};
new Function("module","exports","require",compiled.outputText)(mod,mod.exports,id=>id==="server-only"?{}:(()=>{throw Error("Unexpected import: "+id)})());
const {assessLiveSettlement}=mod.exports;
const intent={environment:"production",provider:"daraja",purpose:"platform_subscription",intentId:"11111111-1111-1111-1111-111111111111",businessId:"22222222-2222-2222-2222-222222222222",checkoutId:"checkout-fixture",merchantRequestId:"merchant-fixture",accountReference:"EZ0000000001",receivingTill:"456789",amountKes:500,currency:"KES"};
const query={ResponseCode:"0",CheckoutRequestID:intent.checkoutId,MerchantRequestID:intent.merchantRequestId,ResultCode:"0"};
const merchant={environment:"production",provider:"daraja",status:"settled",checkoutId:intent.checkoutId,merchantRequestId:intent.merchantRequestId,accountReference:intent.accountReference,receivingTill:intent.receivingTill,amountKes:500,currency:"KES",receipt:"FIXTURE123"};
test("Daraja STK query success cannot settle without independently authenticated merchant evidence",()=>{
 assert.equal(assessLiveSettlement(intent,null,merchant).state,"awaiting_query");
 assert.equal(assessLiveSettlement(intent,query,null).state,"awaiting_merchant_evidence");
 const unsignedCallback={Body:{stkCallback:{ResultCode:0,CheckoutRequestID:intent.checkoutId,MerchantRequestID:intent.merchantRequestId,CallbackMetadata:{Item:[{Name:"Amount",Value:500},{Name:"MpesaReceiptNumber",Value:merchant.receipt}]}}}};
 assert.equal(assessLiveSettlement(intent,query,unsignedCallback).state,"review");
});
test("Daraja refuses other amounts, sandbox and salon/deposit purposes, missing/mismatched IDs and fields",()=>{
 for(const invalid of [{environment:"sandbox"},{purpose:"salon_deposit"},{amountKes:499},{receivingTill:"174379"},{accountReference:"long-reference-123"},{checkoutId:""}]){
   assert.equal(assessLiveSettlement({...intent,...invalid},query,merchant).state,"review");
 }
 for(const incorrect of [{checkoutId:"wrong"},{merchantRequestId:"wrong"},{accountReference:"wrong"},{amountKes:200},{currency:"USD"},{receivingTill:"456780"},{receipt:"?"},{environment:"sandbox"},{provider:"paystack"}]){
   assert.equal(assessLiveSettlement(intent,query,{...merchant,...incorrect}).state,"review");
 }
 assert.deepEqual(assessLiveSettlement(intent,{...query,CheckoutRequestID:"wrong"},merchant),{state:"review",reason:"query_mismatch"});
 assert.deepEqual(assessLiveSettlement(intent,{...query,MerchantRequestID:"wrong"},merchant),{state:"review",reason:"query_mismatch"});
});
test("Daraja review is conservative for unknown, reversed, or contradictory outcomes",()=>{
 for(const code of [null,"","9999","1037",undefined])assert.equal(assessLiveSettlement(intent,{...query,ResultCode:code},null).state,"review");
 assert.equal(assessLiveSettlement(intent,{...query,ResultCode:1032},null).state,"cancelled");
 assert.equal(assessLiveSettlement(intent,{...query,ResultCode:1032},merchant).state,"review");
 assert.equal(assessLiveSettlement(intent,query,{...merchant,status:"reversed"}).state,"review");
});
test("Daraja candidate has stable receipt idempotency key and no payment action",()=>{
 const a=assessLiveSettlement(intent,query,merchant);
 assert.equal(a.state,"candidate");assert.equal(a.amountKes,500);assert.equal(a.idempotencyKey,"daraja:production:FIXTURE123");
 assert.deepEqual(assessLiveSettlement(intent,query,merchant),a);
 assert.equal(assessLiveSettlement({...intent,amountKes:200},query,{...merchant,amountKes:200}).state,"candidate");
});
