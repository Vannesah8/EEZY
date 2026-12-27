import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import Link from "next/link";
import PwaRegister from "./pwa-register";
import legal from "./legal/legal.module.css";
export const metadata: Metadata = {title:"EEZY | Beauty bookings made easy",description:"Manage appointments, clients and earnings. Find beauty professionals in Kenya.",manifest:"/manifest.webmanifest",appleWebApp:{capable:true,title:"EEZY",statusBarStyle:"default"},icons:{apple:"/app-icon/180"}};
export const viewport:Viewport={themeColor:"#064b37",width:"device-width",initialScale:1,viewportFit:"cover"};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body><PwaRegister/>{children}<footer className={legal.footer}><span>EEZY by VENN TECH</span><Link href="/legal/privacy">Privacy notice (draft)</Link><Link href="/legal/terms">Terms (draft)</Link><Link href="/legal/cancellations">Cancellation policy (draft)</Link></footer></body></html>;}
