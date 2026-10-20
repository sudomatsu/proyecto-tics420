import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AppHeader } from "./components/AppHeader";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Ideator",
  description:
    "Transforma una idea en una especificación de software clara y utilizable.",
  icons: {
    icon: "/ideator-icon.svg",
    apple: "/ideator-icon.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${plusJakarta.variable} ${fraunces.variable} ${ibmPlexMono.variable} h-full antialiased`}
      style={{ colorScheme: "light" }}
    >
      <body className="flex min-h-dvh flex-col text-[var(--foreground)]">
        <ClerkProvider>
          <Suspense
            fallback={
              <header className="h-[65px] border-b border-teal-100 bg-white" />
            }
          >
            <AppHeader />
          </Suspense>
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
