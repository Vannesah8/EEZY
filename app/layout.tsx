import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import legal from "./legal/legal.module.css";
export const metadata: Metadata = {title:"Eezy | Beauty business made easy",description:"Booking and client management for independent beauty professionals."};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}<footer className={legal.footer}><span>EEZY by VENN TECH</span><Link href="/legal/privacy">Privacy notice (draft)</Link><Link href="/legal/terms">Terms (draft)</Link><Link href="/legal/cancellations">Cancellation policy (draft)</Link></footer></body></html>;}
