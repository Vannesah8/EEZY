import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
// Sandbox callbacks are untrusted notifications. Never update a subscription, receipt,
// or payment state from this public endpoint. Verification uses the authenticated STK query.
export async function POST(){return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"},{headers:{"Cache-Control":"no-store"}})}
