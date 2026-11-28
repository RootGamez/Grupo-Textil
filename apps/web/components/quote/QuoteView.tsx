"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { estimateQuote, formatPEN, NAME_MAX, NOTES_MAX, QUOTE_DISCLAIMER } from "@fa/shared";
import { LoadingBlock, MessageBlock } from "@/components/catalog/AsyncState";
import { WhatsAppIcon } from "@/components/fabric/icons";
import { Cosido } from "@/components/fabric/Cosido";
import { WovenButton } from "@/components/fabric/WovenButton";
import { QuoteLines } from "@/components/quote/QuoteLines";
import { createQuote, fetchWhatsappConfig } from "@/lib/catalogApi";
import { trackQuoteClick } from "@/lib/events";
import { useQuote } from "@/lib/quote";
import { sendQuote, type SendQuoteResult } from "@/lib/quoteSend";
import { toQuoteLineInputs } from "@/lib/quoteStore";
import { siteConfig } from "@/lib/siteConfig";
import { useFieldErrors } from "@/lib/useFieldErrors";

const PHONE_REGEX = /^\+?[0-9(][0-9\s().-]*$/;
const PHONE_MAX_LENGTH = 20;
const NAME_MIN_LENGTH = 2;

const FALLBACK_TEMPLATE = "¡Hola! Soy [cliente] y quisiera cotizar lo siguiente.";

function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN_LENGTH) return "Escribe tu nombre para que sepamos quién eres";
  if (trimmed.length > NAME_MAX) return `Máximo ${NAME_MAX} caracteres`;
  return null;
}

function validatePhone(phone: string): string | null {
  const trimmed = phone.trim();
  if (trimmed === "") return null;
  if (trimmed.length > PHONE_MAX_LENGTH || !PHONE_REGEX.test(trimmed)) return "Revisa tu teléfono (solo números, espacios o +)";
  return null;
}

export function QuoteView() {
  const uid = useId();
  const { items, hydrated, setQuantity, remove, clear } = useQuote();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SendQuoteResult | null>(null);

  const ids = { name: `${uid}-name`, phone: `${uid}-phone`, note: `${uid}-note` };
  const fields = useFieldErrors({
    [ids.name]: validateName(name),
    [ids.phone]: validatePhone(phone),
  });

  const quote = useMemo(() => estimateQuote(toQuoteLineInputs(items)), [items]);
  const anyPriced = quote.lines.some((line) => line.unitPriceCents !== null);

  if (!hydrated) return <LoadingBlock label="Cargando tu cotización…" />;

  if (result) {
    return (
      <Cosido className="cot-done" thread="hilo-navy">
        <h1 className="cat-message-title">{result.saved ? "¡Cotización lista!" : "Te dejamos el mensaje listo"}</h1>
        {result.code && (
          <p className="m-0">
            Tu código es <b className="cot-code">{result.code}</b>. Menciónalo cuando nos escribas.
          </p>
        )}
        {!result.saved && (
          <p className="ayuda m-0">No pudimos guardarla en línea, pero el mensaje con todo el detalle ya está armado.</p>
        )}
        <WovenButton href={result.whatsappUrl} external block>
          <WhatsAppIcon />
          Abrir WhatsApp
        </WovenButton>
        <WovenButton
          variant="hilo"
          block
          onClick={() => {
            clear();
            setResult(null);
          }}
        >
          Empezar otra cotización
        </WovenButton>
        <p className="ayuda m-0">{QUOTE_DISCLAIMER}. Tu cotización sigue guardada aquí por si quieres ajustarla.</p>
      </Cosido>
    );
  }

  if (items.length === 0) {
    return (
      <MessageBlock
        title="Tu cotización está vacía"
        hint="Elige productos o servicios del catálogo y agrégalos para ver cuánto te saldría."
        actionLabel="Ver catálogo"
        actionHref="/catalogo/"
      />
    );
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !fields.validate()) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await sendQuote(
        { items, customerName: name.trim(), phone: phone.trim(), note: note.trim() },
        {
          createQuote,
          fetchWhatsappConfig: () => fetchWhatsappConfig(),
          fallbackContact: { phoneNumber: siteConfig.whatsapp.number, messageTemplate: FALLBACK_TEMPLATE },
          siteUrl: window.location.origin,
        },
      );
      for (const item of items) trackQuoteClick(item.kind === "product" ? { productId: item.productId } : { serviceId: item.serviceId });
      setResult(sent);
      // Si el navegador bloquea la ventana, el botón "Abrir WhatsApp" queda a la vista.
      window.open(sent.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No pudimos enviar tu cotización. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="sec-title cat-title">
        Mi cotización <small>aproximada</small>
      </h1>

      <QuoteLines items={items} estimated={quote.lines} onQuantity={setQuantity} onRemove={remove} />

      <Cosido className="cot-total" thread="hilo-navy">
        <p className="cot-total-label">{quote.hasUnpricedLines && anyPriced ? "Total aproximado (sin las líneas por confirmar)" : "Total aproximado"}</p>
        <p className="cot-total-amount" aria-live="polite">
          {anyPriced ? formatPEN(quote.totalCents) : "Por confirmar"}
        </p>
        <p className="ayuda m-0">{QUOTE_DISCLAIMER}. El precio final te lo confirmamos por WhatsApp.</p>
      </Cosido>

      <form className="cotizador cot-form" onSubmit={handleSubmit} noValidate>
        <h2 className="cat-message-title">¿A nombre de quién la enviamos?</h2>
        <div className="campo">
          <label htmlFor={ids.name}>Tu nombre</label>
          <Cosido className="bolsillo">
            <input
              id={ids.name}
              name={ids.name}
              autoComplete="name"
              maxLength={NAME_MAX}
              value={name}
              aria-invalid={Boolean(fields.error(ids.name))}
              aria-describedby={fields.error(ids.name) ? `${ids.name}-err` : undefined}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => fields.touch(ids.name)}
            />
          </Cosido>
          {fields.error(ids.name) && (
            <p id={`${ids.name}-err`} className="cat-error" role="alert">
              {fields.error(ids.name)}
            </p>
          )}
        </div>
        <div className="campo">
          <label htmlFor={ids.phone}>Teléfono (opcional)</label>
          <Cosido className="bolsillo">
            <input
              id={ids.phone}
              name={ids.phone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={PHONE_MAX_LENGTH}
              value={phone}
              aria-invalid={Boolean(fields.error(ids.phone))}
              aria-describedby={fields.error(ids.phone) ? `${ids.phone}-err` : undefined}
              onChange={(event) => setPhone(event.target.value)}
              onBlur={() => fields.touch(ids.phone)}
            />
          </Cosido>
          {fields.error(ids.phone) && (
            <p id={`${ids.phone}-err`} className="cat-error" role="alert">
              {fields.error(ids.phone)}
            </p>
          )}
        </div>
        <div className="campo">
          <label htmlFor={ids.note}>Nota (opcional)</label>
          <Cosido className="bolsillo">
            <textarea
              id={ids.note}
              name={ids.note}
              rows={3}
              maxLength={NOTES_MAX}
              placeholder="Colores, logo, fecha que lo necesitas…"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Cosido>
        </div>

        {error && (
          <p className="cat-error" role="alert">
            {error}
          </p>
        )}
        <WovenButton type="submit" block disabled={busy}>
          <WhatsAppIcon />
          {busy ? "Preparando…" : "Enviar por WhatsApp"}
        </WovenButton>
        <p className="ayuda m-0">Se abre WhatsApp con tu cotización lista para enviar.</p>
      </form>
    </div>
  );
}
