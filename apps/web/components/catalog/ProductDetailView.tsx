"use client";

import { useEffect, useMemo, useState } from "react";
import { compareSizes, resolveTier, variantLabel, type ProductDetail, type ProductVariant } from "@fa/shared";
import { ChipGroup, type ChipOption } from "@/components/catalog/ChipGroup";
import { Breadcrumb, Gallery, PriceSummary, TiersBlock } from "@/components/catalog/DetailParts";
import { LoadingBlock, MessageBlock } from "@/components/catalog/AsyncState";
import { QuantityPicker } from "@/components/catalog/QuantityPicker";
import { HangTag } from "@/components/fabric/HangTag";
import { WovenButton } from "@/components/fabric/WovenButton";
import { fetchProduct } from "@/lib/catalogApi";
import { trackQuoteClick, trackView } from "@/lib/events";
import { useQuote } from "@/lib/quote";
import { productItemKey, quantityInQuote, type ProductQuoteItem } from "@/lib/quoteStore";
import { useAsync } from "@/lib/useAsync";
import { useRouteSlug } from "@/lib/useRouteSlug";

const SINGLE_LABEL = "Única";

const unique = (values: readonly string[]): string[] => [...new Set(values)];

function chipOptions(values: readonly string[], isDisabled: (value: string) => boolean): ChipOption[] {
  return values.map((value) => ({ id: value, label: value === "" ? SINGLE_LABEL : value, disabled: isDisabled(value) }));
}

function ProductDetailBody({ product }: { product: ProductDetail }) {
  const { items, add, hydrated } = useQuote();
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [needsChoice, setNeedsChoice] = useState(false);

  useEffect(() => trackView({ productId: product.id }), [product.id]);

  const variants = useMemo<ProductVariant[]>(
    () => product.variants.filter((variant) => variant.isActive).sort((a, b) => a.displayOrder - b.displayOrder),
    [product.variants],
  );
  const sizes = useMemo(() => unique(variants.map((v) => v.size)).sort(compareSizes), [variants]);
  const colors = useMemo(() => unique(variants.map((v) => v.color)), [variants]);
  const showSizes = sizes.some((value) => value !== "");
  const showColors = colors.some((value) => value !== "");

  const effectiveSize = size ?? (sizes.length === 1 ? (sizes[0] ?? null) : null);
  const effectiveColor = color ?? (colors.length === 1 ? (colors[0] ?? null) : null);
  const variant =
    effectiveSize !== null && effectiveColor !== null
      ? variants.find((v) => v.size === effectiveSize && v.color === effectiveColor)
      : undefined;

  const hasVariant = (s: string | null, c: string | null): boolean =>
    variants.some((v) => (s === null || v.size === s) && (c === null || v.color === c));

  const alreadyQuoted = hydrated ? quantityInQuote(items, { productId: product.id }) : 0;
  const totalQty = alreadyQuoted + quantity;
  const unitCents = resolveTier(product.tiers, totalQty)?.unitPriceCents ?? null;

  const chooseSize = (value: string | number) => {
    const next = String(value);
    setSize(next);
    if (color !== null && !hasVariant(next, color)) setColor(null);
    setNeedsChoice(false);
  };
  const chooseColor = (value: string | number) => {
    setColor(String(value));
    setNeedsChoice(false);
  };

  const handleAdd = () => {
    if (!variant) {
      setNeedsChoice(true);
      return;
    }
    const item: ProductQuoteItem = {
      kind: "product",
      key: productItemKey(variant.id),
      productId: product.id,
      variantId: variant.id,
      variantLabel: variantLabel(variant),
      slug: product.slug,
      name: product.name,
      quantity,
      tiers: product.tiers,
    };
    add(item);
    trackQuoteClick({ productId: product.id });
    setAdded(true);
  };

  const missing = [showSizes && effectiveSize === null ? "la talla" : null, showColors && effectiveColor === null ? "el color" : null]
    .filter(Boolean)
    .join(" y ");

  return (
    <article className="cat-detail">
      <Breadcrumb category={product.category.name} />
      <div className="cat-detail-grid">
        <Gallery media={product.media} name={product.name} categoryId={product.categoryId} />
        <div className="cat-detail-info">
          <HangTag name={product.name} subtitle={product.category.name}>
            <TiersBlock tiers={product.tiers} totalQty={totalQty} label={`Precio por cantidad de ${product.name}`} />
          </HangTag>
          {alreadyQuoted > 0 && (
            <p className="cat-hint">
              Ya tienes {alreadyQuoted} {alreadyQuoted === 1 ? "unidad" : "unidades"} de este producto en tu cotización: la escala cuenta todas sus tallas y colores juntos.
            </p>
          )}
          {product.description && <p className="cat-desc">{product.description}</p>}

          {variants.length === 0 ? (
            <MessageBlock title="Por ahora no hay variantes disponibles" hint="Escríbenos por WhatsApp y lo vemos." actionLabel="Ver catálogo" actionHref="/catalogo/" />
          ) : (
            <form
              className="cat-form"
              onSubmit={(event) => {
                event.preventDefault();
                handleAdd();
              }}
            >
              {showSizes && (
                <ChipGroup
                  legend="Talla"
                  type="radio"
                  required
                  options={chipOptions(sizes, (value) => effectiveColor !== null && !hasVariant(value, effectiveColor))}
                  selected={new Set(effectiveSize === null ? [] : [effectiveSize])}
                  onToggle={chooseSize}
                />
              )}
              {showColors && (
                <ChipGroup
                  legend="Color"
                  type="radio"
                  required
                  options={chipOptions(colors, (value) => effectiveSize !== null && !hasVariant(effectiveSize, value))}
                  selected={new Set(effectiveColor === null ? [] : [effectiveColor])}
                  onToggle={chooseColor}
                />
              )}
              <QuantityPicker value={quantity} onChange={setQuantity} />
              <PriceSummary unitCents={unitCents} quantity={quantity} />
              {needsChoice && missing && (
                <p role="alert" className="cat-error">
                  Elige {missing} para agregar.
                </p>
              )}
              <WovenButton type="submit" block>
                Agregar a mi cotización
              </WovenButton>
              {added && (
                <p className="cat-added" role="status">
                  Agregado. <a href="/cotizacion/">Ver mi cotización</a> o <a href="/catalogo/">seguir mirando</a>.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductDetailView() {
  const slug = useRouteSlug("p");
  const { data, loading, error, retry } = useAsync((signal) => fetchProduct(slug ?? "", signal), typeof slug === "string");

  if (slug === null) {
    return <MessageBlock title="No encontramos ese producto" actionLabel="Ver catálogo" actionHref="/catalogo/" />;
  }
  if (slug === undefined || loading) return <LoadingBlock label="Cargando el producto…" />;
  if (error || !data) {
    return (
      <MessageBlock
        title="No pudimos cargar este producto"
        hint="Puede que ya no esté disponible o que tu conexión falle."
        actionLabel="Reintentar"
        onAction={retry}
      />
    );
  }
  return <ProductDetailBody product={data} />;
}
