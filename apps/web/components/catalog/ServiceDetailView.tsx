"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatPEN,
  resolveServiceOptions,
  resolveTier,
  surchargeTotal,
  type OptionGroupForSelection,
  type ServiceDetail,
} from "@fa/shared";
import { ChipGroup, type ChipOption } from "@/components/catalog/ChipGroup";
import { Breadcrumb, Gallery, PriceSummary, TiersBlock } from "@/components/catalog/DetailParts";
import { LoadingBlock, MessageBlock } from "@/components/catalog/AsyncState";
import { QuantityPicker } from "@/components/catalog/QuantityPicker";
import { HangTag } from "@/components/fabric/HangTag";
import { WovenButton } from "@/components/fabric/WovenButton";
import { fetchService } from "@/lib/catalogApi";
import { trackQuoteClick, trackView } from "@/lib/events";
import { useQuote } from "@/lib/quote";
import { quantityInQuote, serviceItemKey, type ServiceQuoteItem } from "@/lib/quoteStore";
import { useAsync } from "@/lib/useAsync";
import { useRouteSlug } from "@/lib/useRouteSlug";

function ServiceDetailBody({ service }: { service: ServiceDetail }) {
  const { items, add, hydrated } = useQuote();
  const [selected, setSelected] = useState<ReadonlyMap<number, readonly number[]>>(new Map());
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => trackView({ serviceId: service.id }), [service.id]);

  const groups = useMemo<OptionGroupForSelection[]>(
    () =>
      [...service.optionGroups]
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((group) => ({
          id: group.id,
          name: group.name,
          selection: group.selection,
          isRequired: group.isRequired,
          options: [...group.options].filter((o) => o.isActive).sort((a, b) => a.displayOrder - b.displayOrder),
        }))
        .filter((group) => group.options.length > 0),
    [service.optionGroups],
  );

  const optionIds = useMemo(() => [...selected.values()].flat(), [selected]);
  const resolution = useMemo(() => resolveServiceOptions(groups, optionIds), [groups, optionIds]);
  const chosenOptions = resolution.ok ? resolution.options : [];
  // Recargos de lo ya elegido aunque falte un grupo obligatorio (para ir viendo el precio).
  const surcharge = useMemo(() => {
    const chosen = new Set(optionIds);
    return surchargeTotal(
      groups.flatMap((group) =>
        group.options.filter((o) => chosen.has(o.id)).map((o) => ({ optionId: o.id, groupName: group.name, label: o.label, surchargeCents: o.surchargeCents })),
      ),
    );
  }, [groups, optionIds]);

  const alreadyQuoted = hydrated ? quantityInQuote(items, { serviceId: service.id }) : 0;
  const totalQty = alreadyQuoted + quantity;
  const base = resolveTier(service.tiers, totalQty)?.unitPriceCents ?? null;
  const unitCents = base === null ? null : base + surcharge;

  const toggle = (group: OptionGroupForSelection, optionId: number) => {
    setError(null);
    setAdded(false);
    setSelected((current) => {
      const next = new Map(current);
      const previous = current.get(group.id) ?? [];
      const has = previous.includes(optionId);
      if (group.selection === "single") next.set(group.id, has ? [] : [optionId]);
      else next.set(group.id, has ? previous.filter((id) => id !== optionId) : [...previous, optionId]);
      return next;
    });
  };

  const handleAdd = () => {
    if (!resolution.ok) {
      setError(resolution.error);
      return;
    }
    const item: ServiceQuoteItem = {
      kind: "service",
      key: serviceItemKey(service.id, optionIds),
      serviceId: service.id,
      optionIds,
      options: resolution.options,
      slug: service.slug,
      name: service.name,
      quantity,
      tiers: service.tiers,
    };
    add(item);
    trackQuoteClick({ serviceId: service.id });
    setAdded(true);
  };

  const detail = base !== null && surcharge > 0 ? `base ${formatPEN(base)} + opciones ${formatPEN(surcharge)}` : undefined;

  return (
    <article className="cat-detail">
      <Breadcrumb category={service.category.name} />
      <div className="cat-detail-grid">
        <Gallery media={service.media} name={service.name} categoryId={service.categoryId} />
        <div className="cat-detail-info">
          <HangTag name={service.name} subtitle={service.category.name}>
            <TiersBlock tiers={service.tiers} totalQty={totalQty} label={`Precio por cantidad de ${service.name}`} />
          </HangTag>
          {alreadyQuoted > 0 && (
            <p className="cat-hint">
              Ya tienes {alreadyQuoted} {alreadyQuoted === 1 ? "unidad" : "unidades"} de este servicio en tu cotización: la escala las cuenta juntas.
            </p>
          )}
          {service.description && <p className="cat-desc">{service.description}</p>}

          <form
            className="cat-form"
            onSubmit={(event) => {
              event.preventDefault();
              handleAdd();
            }}
          >
            {groups.map((group) => {
              const options: ChipOption[] = group.options.map((option) => ({
                id: option.id,
                label: option.label,
                hint: option.surchargeCents > 0 ? `+${formatPEN(option.surchargeCents)} c/u` : undefined,
              }));
              return (
                <ChipGroup
                  key={group.id}
                  legend={group.selection === "multiple" ? `${group.name} (puedes elegir varias)` : group.name}
                  type={group.selection === "single" ? "radio" : "checkbox"}
                  required={group.isRequired}
                  options={options}
                  selected={new Set(selected.get(group.id) ?? [])}
                  onToggle={(id) => toggle(group, Number(id))}
                />
              );
            })}
            <QuantityPicker value={quantity} onChange={setQuantity} />
            <PriceSummary unitCents={unitCents} quantity={quantity} detail={detail} />
            {chosenOptions.length > 0 && <p className="ayuda m-0">Elegiste: {chosenOptions.map((o) => o.label).join(", ")}.</p>}
            {error && (
              <p role="alert" className="cat-error">
                {error}.
              </p>
            )}
            <WovenButton type="submit" block>
              Agregar a mi cotización
            </WovenButton>
            {added && (
              <p className="cat-added" role="status">
                Agregado. <a href="/cotizacion/">Ver mi cotización</a> o <a href="/catalogo/#servicios">seguir mirando</a>.
              </p>
            )}
          </form>
        </div>
      </div>
    </article>
  );
}

export function ServiceDetailView() {
  const slug = useRouteSlug("s");
  const { data, loading, error, retry } = useAsync((signal) => fetchService(slug ?? "", signal), typeof slug === "string");

  if (slug === null) {
    return <MessageBlock title="No encontramos ese servicio" actionLabel="Ver catálogo" actionHref="/catalogo/#servicios" />;
  }
  if (slug === undefined || loading) return <LoadingBlock label="Cargando el servicio…" />;
  if (error || !data) {
    return (
      <MessageBlock
        title="No pudimos cargar este servicio"
        hint="Puede que ya no esté disponible o que tu conexión falle."
        actionLabel="Reintentar"
        onAction={retry}
      />
    );
  }
  return <ServiceDetailBody service={data} />;
}
