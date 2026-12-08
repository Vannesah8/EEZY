import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"Eezy | Beauty business made easy",description:"Booking and client management for independent beauty professionals."};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>;}
