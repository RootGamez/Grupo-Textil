import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { QuoteProvider } from "@/lib/quote";
import { siteConfig } from "@/lib/siteConfig";
import "./globals.css";

// Fuentes autoalojadas (app/fonts, subset latin de @fontsource, licencia OFL).
// No se usa next/font/google: descarga de Google en cada build y en Cloudflare
// Workers Builds Google devolvió para Caveat una URL sin extensión que rompe
// el loader de Next. Así el build no depende de la red.
const barlowCondensed = localFont({
  src: [
    { path: "./fonts/barlow-condensed-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-condensed-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/barlow-condensed-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/barlow-condensed-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const barlow = localFont({
  src: [
    { path: "./fonts/barlow-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/barlow-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/barlow-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-barlow",
  display: "swap",
});

const caveat = localFont({
  src: [
    { path: "./fonts/caveat-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/caveat-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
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

const OG_IMAGE = {
  url: "/og/og-web.jpg",
  width: 1200,
  height: 630,
  alt: "F&A Grupo Textil: bordado, sublimado y confección en Pisco, Ica",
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
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: siteConfig.description,
    images: [OG_IMAGE.url],
  },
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
