import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, Caveat } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { QuoteProvider } from "@/lib/quote";
import { siteConfig } from "@/lib/siteConfig";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  weight: ["500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const barlow = Barlow({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
});

const caveat = Caveat({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
});

// Color de la barra del navegador (= --navy).
export const viewport: Viewport = {
  themeColor: "#0a6aa8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const TITLE = `${siteConfig.fullName} | Bordado, sublimado y confección en Pisco, Ica`;

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  appleWebApp: {
    capable: true,
    title: "F&A Grupo Textil",
    statusBarStyle: "default",
  },
  title: { default: TITLE, template: `%s | ${siteConfig.fullName}` },
  description: siteConfig.description,
  keywords: [
    "bordado Pisco",
    "sublimado Pisco",
    "estampado Pisco",
    "uniformes personalizados Pisco",
    "ropa deportiva a medida",
    "F&A Grupo Textil",
    "confección Ica",
  ],
  openGraph: {
    type: "website",
    locale: "es_PE",
    url: siteConfig.url,
    siteName: siteConfig.fullName,
    title: TITLE,
    description: siteConfig.description,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: siteConfig.description },
  robots: { index: true, follow: true },
};

/** JSON-LD Schema.org tipo LocalBusiness para SEO local. */
function buildBusinessJsonLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: siteConfig.fullName,
    description: siteConfig.description,
    url: siteConfig.url,
    telephone: siteConfig.phone,
    areaServed: ["Pisco", "Ica"],
    logo: `${siteConfig.url}${siteConfig.media.logo}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: siteConfig.address.street,
      addressLocality: siteConfig.address.locality,
      addressRegion: siteConfig.address.region,
      addressCountry: siteConfig.address.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: siteConfig.geo.latitude,
      longitude: siteConfig.geo.longitude,
    },
    sameAs: siteConfig.socials.map((s) => s.url),
  });
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es-PE"
      className={`${barlowCondensed.variable} ${barlow.variable} ${caveat.variable}`}
    >
      <body>
        <QuoteProvider>{children}</QuoteProvider>
        <ServiceWorkerRegister />
        <script
          type="application/ld+json"
          // JSON-LD para Google: datos estructurados del negocio
          dangerouslySetInnerHTML={{ __html: buildBusinessJsonLd() }}
        />
      </body>
    </html>
  );
}
