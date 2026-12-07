import type { Entry } from "./finance";

// Fictional data. Never use this to imply a real business received payments.
export const demoEntries: Entry[] = [
  {id:"1",occurredAt:"2026-07-13T10:00:00+03:00",kind:"income",amountCents:3500000,label:"Nail appointments",paymentMethod:"mpesa"},
  {id:"2",occurredAt:"2026-08-13T10:00:00+03:00",kind:"income",amountCents:4800000,label:"Nail appointments",paymentMethod:"mpesa"},
  {id:"3",occurredAt:"2026-09-13T10:00:00+03:00",kind:"income",amountCents:4300000,label:"Nail appointments",paymentMethod:"mpesa"},
  {id:"4",occurredAt:"2026-10-13T10:00:00+03:00",kind:"income",amountCents:7000000,label:"Nail appointments",paymentMethod:"mpesa"},
  {id:"5",occurredAt:"2026-11-13T10:00:00+03:00",kind:"income",amountCents:8600000,label:"Nail appointments",paymentMethod:"mpesa"},
  {id:"6",occurredAt:"2026-12-01T11:00:00+03:00",kind:"income",amountCents:2700000,label:"Appointments",paymentMethod:"mpesa"},
  {id:"7",occurredAt:"2026-12-05T16:00:00+03:00",kind:"income",amountCents:1800000,label:"Appointments",paymentMethod:"cash"},
  {id:"8",occurredAt:"2026-12-07T10:00:00+03:00",kind:"income",amountCents:450000,label:"Gel manicure",paymentMethod:"mpesa"},
  {id:"9",occurredAt:"2026-12-07T13:00:00+03:00",kind:"expense",amountCents:80000,label:"Nail supplies",paymentMethod:"cash"},
  {id:"10",occurredAt:"2026-12-02T10:00:00+03:00",kind:"expense",amountCents:420000,label:"Products and transport",paymentMethod:"mpesa"},
  {id:"11",occurredAt:"2026-12-06T10:00:00+03:00",kind:"expense",amountCents:130000,label:"Rent share",paymentMethod:"mpesa"},
  {id:"12",occurredAt:"2026-12-07T15:00:00+03:00",kind:"income",amountCents:150000,label:"Acrylic infill",paymentMethod:"cash"}
];
export const demoBookings = [
  {time:"09:00",name:"Amina W.",service:"Classic manicure",status:"Completed"},
  {time:"11:30",name:"Faith N.",service:"Gel extensions",status:"Confirmed"},
  {time:"14:00",name:"Mercy K.",service:"Acrylic infill",status:"Confirmed"},
  {time:"16:00",name:"Lydia M.",service:"Nail art",status:"Pending"},
];
