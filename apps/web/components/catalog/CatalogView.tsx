"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import type { CatalogSection, ProductCard, ServiceCard } from "@fa/shared";
import { Cosido } from "@/components/fabric/Cosido";
import { LoadingBlock, MessageBlock } from "@/components/catalog/AsyncState";
import { ProductCardView, ServiceCardView } from "@/components/catalog/CatalogCards";
import { countItems, filterSections } from "@/lib/catalogFilter";
import { fetchCatalog } from "@/lib/catalogApi";
import { useAsync } from "@/lib/useAsync";

type Tab = "productos" | "servicios";

const TABS: readonly { id: Tab; label: string }[] = [
  { id: "productos", label: "Productos" },
  { id: "servicios", label: "Servicios" },
];

function readHashTab(): Tab {
  try {
    return window.location.hash === "#servicios" ? "servicios" : "productos";
  } catch {
    return "productos";
  }
}

interface SectionsProps<T extends ProductCard | ServiceCard> {
  sections: readonly CatalogSection<T>[];
  render: (item: T, categoryName: string) => ReactNode;
}

function Sections<T extends ProductCard | ServiceCard>({ sections, render }: SectionsProps<T>) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.category.id} aria-labelledby={`cat-${section.category.id}`} className="cat-section">
          <h2 id={`cat-${section.category.id}`} className="sec-title">
            {section.category.name}
          </h2>
          <ul className="cat-grid">{section.items.map((item) => render(item, section.category.name))}</ul>
        </section>
      ))}
    </>
  );
}

export function CatalogView() {
  const uid = useId();
  const { data, loading, error, retry } = useAsync(fetchCatalog);
  const [tab, setTab] = useState<Tab>("productos");
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setTab(readHashTab());
  }, []);

  const changeTab = (next: Tab) => {
    setTab(next);
    setCategory(null);
    try {
      window.history.replaceState(null, "", next === "servicios" ? "#servicios" : window.location.pathname);
    } catch {
      // sin history API: la pestaña igual cambia
    }
  };

  const productSections = data?.products;
  const serviceSections = data?.services;
  const resetFilters = () => {
    setQuery("");
    setCategory(null);
  };

  const sourceCount = tab === "productos" ? (productSections?.length ?? 0) : (serviceSections?.length ?? 0);
  const visibleProducts = useMemo(
    () => filterSections(productSections ?? [], category, query),
    [productSections, category, query],
  );
  const visibleServices = useMemo(
    () => filterSections(serviceSections ?? [], category, query),
    [serviceSections, category, query],
  );
  const total = countItems(tab === "productos" ? visibleProducts : visibleServices);
  const chips: readonly CatalogSection<ProductCard | ServiceCard>[] =
    (tab === "productos" ? productSections : serviceSections) ?? [];

  return (
    <div>
      <h1 className="sec-title cat-title">
        Catálogo <small>más llevas, menos pagas</small>
      </h1>

      <div role="tablist" aria-label="Tipo de catálogo" className="cat-tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${uid}-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`${uid}-panel`}
            className="cat-tab"
            onClick={() => changeTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${tab}`}>
        <div className="campo cat-search">
          <label htmlFor={`${uid}-q`}>Buscar</label>
          <Cosido className="bolsillo">
            <input
              id={`${uid}-q`}
              type="search"
              inputMode="search"
              autoComplete="off"
              placeholder={tab === "productos" ? "Polo, buzo, gorra…" : "Bordado, sublimado…"}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </Cosido>
        </div>

        {chips.length > 1 && (
          <div role="group" aria-label="Filtrar por categoría" className="cat-chips">
            <button type="button" className="cat-chip" aria-pressed={category === null} onClick={() => setCategory(null)}>
              Todo
            </button>
            {chips.map((section) => (
              <button
                key={section.category.id}
                type="button"
                className="cat-chip"
                aria-pressed={category === section.category.slug}
                onClick={() => setCategory(section.category.slug)}
              >
                {section.category.name}
              </button>
            ))}
          </div>
        )}

        {loading && <LoadingBlock label="Cargando el catálogo…" />}
        {error && !loading && (
          <MessageBlock
            title="No pudimos cargar el catálogo"
            hint="Revisa tu conexión e inténtalo de nuevo."
            actionLabel="Reintentar"
            onAction={retry}
          />
        )}
        {data && !error && (
          <>
            <p className="ayuda cat-count" role="status" aria-live="polite">
              {total} {total === 1 ? "resultado" : "resultados"}
            </p>
            {total === 0 ? (
              <MessageBlock
                title={sourceCount === 0 ? "Aún no hay nada publicado aquí" : "No encontramos nada con eso"}
                hint={sourceCount === 0 ? "Escríbenos por WhatsApp y te ayudamos." : "Prueba con otra palabra o mira todo el catálogo."}
                actionLabel={sourceCount === 0 ? undefined : "Ver todo"}
                onAction={resetFilters}
              />
            ) : tab === "productos" ? (
              <Sections
                sections={visibleProducts}
                render={(item, categoryName) => <ProductCardView key={item.id} product={item} categoryName={categoryName} />}
              />
            ) : (
              <Sections
                sections={visibleServices}
                render={(item, categoryName) => <ServiceCardView key={item.id} service={item} categoryName={categoryName} />}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
