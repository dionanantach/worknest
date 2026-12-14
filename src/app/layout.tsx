import type { Metadata } from "next";
import localFont from "next/font/local";
import { brand } from "@/config/brand";
import "./globals.css";
import {PwaRegistration} from '@/components/pwa-registration';
import {LanguageProvider} from "@/components/language-provider";
import {shellPreferences} from "@/server/workspace/shell.mjs";

const noto = localFont({ src: "../assets/NotoSans.ttf", weight: "300 500", display: "swap", variable: "--font-noto" });
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: brand.name, description: brand.description, icons: { icon: "/worknest/icons/favicon.ico", apple: "/worknest/icons/icon-192.png" } };
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const prefs=await shellPreferences();
  return <html data-appearance={prefs.appearance??"light"} lang={prefs.locale==='en-US'?'en':'id'} className={noto.variable}><body><PwaRegistration/><LanguageProvider locale={prefs.locale}>{children}</LanguageProvider></body></html>;
}
