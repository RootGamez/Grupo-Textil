import type { Metadata, Viewport } from "next";
import { Bangers, Poppins } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { CartProvider } from "@/lib/cart";
import { siteConfig } from "@/lib/siteConfig";
import "./globals.css";

const bangers = Bangers({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bangers",
  display: "swap",
});

const poppins = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
});

// Color de la barra del navegador / splash de la app instalada (= --color-brand-blue).
export const viewport: Viewport = {
  themeColor: "#00247d",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  // iOS: al "Añadir a pantalla de inicio" abre sin barra de Safari y con este nombre.
  appleWebApp: {
    capable: true,
    title: "F&A Grupo Textil",
    statusBarStyle: "default",
  },
  title: {
    default: `${siteConfig.fullName} | Ropa, bordado y sublimado en Pisco, Ica`,
    template: `%s | ${siteConfig.fullName}`,
  },
  description: siteConfig.description,
  keywords: [
    "ropa Pisco",
    "bordado Pisco",
    "sublimado Pisco",
    "uniformes personalizados Pisco",
    "F&A Grupo Textil",
    "confección Ica",
  ],
  openGraph: {
    type: "website",
    locale: "es_PE",
    url: siteConfig.url,
    siteName: siteConfig.fullName,
    title: `${siteConfig.fullName} | Ropa, bordado y sublimado en Pisco, Ica`,
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.fullName} | Ropa, bordado y sublimado en Pisco, Ica`,
    description: siteConfig.description,
  },
  robots: { index: true, follow: true },
};

/** JSON-LD Schema.org tipo LocalBusiness para SEO local */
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
    <html lang="es" className={`${bangers.variable} ${poppins.variable}`}>
      <body>
        <CartProvider>{children}</CartProvider>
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
