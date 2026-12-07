import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eezy — Beauty business made easy",
  description: "Your bookings, clients and earnings in one beautiful place. An early-stage Venn Tech product.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
