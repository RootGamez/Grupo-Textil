import { siteConfig } from "@/lib/siteConfig";

// Placeholder: la landing se rediseña desde cero.
export default function HomePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6 text-center">
      <h1 className="font-display text-3xl tracking-wide text-ink">
        {siteConfig.fullName} — en construcción
      </h1>
    </main>
  );
}
