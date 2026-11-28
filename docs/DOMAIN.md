# F&A Grupo Textil — Contrato de dominio

Fuente de verdad para API (`apps/api`), CMS (`apps/cms`) y web (`apps/web`). Esquema: `apps/api/migrations/0001_init.sql` (personas, puestos, catálogo y web), `0002_operations.sql` (operación) y `0003_reference_data.sql` (datos que necesita cualquier entorno) y `0004_settings.sql` (ajustes del negocio). Datos de ejemplo: `apps/api/seed.sql`. Lógica pura y tipos: `@fa/shared`.

## 1. Reglas globales

- **Dinero**: céntimos `INTEGER` (`*_cents`) en todas las tablas y DTOs. Para mostrarlo usa `formatPEN(cents)`. Para convertir lo que tipea el usuario usa `toCents(soles)`. No uses `REAL`.
- **Tiempo**: se guarda en UTC con `datetime('now')` (`YYYY-MM-DD HH:MM:SS`). El día de Lima (UTC-5 fijo) se calcula al leer: en SQL `date(created_at, '-5 hours')` y en TS `localDate()`. Para rangos usa `localDayRangeUtc(day)`. `expenses.date` y `orders.due_date` ya son días locales.
- **SQL**: D1/SQLite sin ORM, consultas parametrizadas, booleans 0/1. Las escrituras de varias tablas van en `DB.batch` (una transacción).
- **No se borra lo que tiene historial**. Ventas y abonos se anulan (`voided_at` + `voided_by` + `void_reason`). Pedidos se cancelan. Productos, variantes, servicios, puestos y usuarios se desactivan (`is_active = 0`). Las FK desde ventas y movimientos son `RESTRICT`.
- **Idempotencia**: `sales`, `orders` y `order_payments` llevan `client_uuid` UNIQUE, generado por el cliente. Si un reintento choca con UNIQUE, la API responde 200 con el registro que ya existe y no un 409.
- **Precios**: el cliente nunca manda precios de lista. La API los recalcula siempre. Solo acepta el precio REAL cobrado por línea en el POS y en pedidos.
- Textos de UI en español neutro con tuteo.

## 2. Roles

| Rol | Puede |
|---|---|
| `owner` | Todo + gestionar usuarios (no se puede borrar ni degradar al último owner). |
| `admin` | Todo el negocio: catálogo, inventario, todos los puestos, gastos, reportes, pedidos. |
| `seller` | Solo SU puesto (`users.location_id`, obligatorio por CHECK): abrir/cerrar caja, vender, anular ventas de su caja abierta, crear pedidos, registrar abonos, cambiar estados de pedidos, ver stock e ingresos del día de su puesto. No ve gastos, reportes, inventario de otros puestos ni el catálogo del CMS. |

`isAdminRole(role)` = owner o admin. Si `users.is_active = 0` el login se rechaza y los JWT vigentes se invalidan (sube `token_version`).

## 3. Tablas

**Personas y puestos**
- `locations`: los 3 puestos (vienen en 0003): `pisco-comercial` (retail, NV01), `pisco-servicios` (services, NV02) y `san-clemente` (mixed, NV03). `kind` es solo una pista para el POS: indica qué pestañas mostrar y no bloquea ventas. `receipt_series` tiene 4 caracteres A-Z0-9 y `receipt_next_number` es el próximo correlativo.
- `users`: `role` ∈ owner|admin|seller, `location_id`, `is_active`, `token_version` y `last_login_at`. `password_reset_tokens` guarda solo el hash SHA-256, tiene un solo uso y vida corta.
- `business_settings` (0004): ajustes del negocio, fila única `id = 1`. Hoy solo `max_seller_discount_bp` (tope de regateo del vendedor).
- `customers`: CRM básico con `name`, `phone`, `document_number` (DNI de 8 o RUC de 11, opcional), `organization`, `type` ∈ persona|empresa|colegio|equipo y `notes`.

**Catálogo**
- `categories`: `kind` ∈ product|service, `slug` UNIQUE, `name`, `description`, `display_order`, `banner_image_key` e `is_active`. Un producto va solo en una categoría `product` y un servicio solo en una `service`; lo valida la API.
- `products`: `slug` UNIQUE, `name`, `description`, `is_active`, `is_featured`, `show_price_on_web` y `display_order`.
- `product_variants`: talla × color. Es la unidad que tiene stock. `''` significa "única", así que un producto sin tallas tiene una variante `('', '')`. `sku` es opcional y UNIQUE. Hay UNIQUE(product_id, size, color).
- `product_media` y `service_media`: claves R2 bajo `products/` y `services/`. La portada es la de menor `display_order`.
- `price_tiers` y `service_price_tiers`: `(item_id, min_qty, unit_price_cents)` con UNIQUE(item_id, min_qty). Se reemplazan completas: DELETE + INSERT en un batch.
- `services`: igual que `products`, pero sin variantes ni stock.
- `service_option_groups`: `name` libre ("Técnica", "Tamaño", "Ubicación"…), `selection` ∈ single|multiple e `is_required`. `service_options` tiene `label` y `surcharge_cents` ≥ 0 POR UNIDAD.
- `fabrics`: catálogo de telas, solo para exhibir. Las 12 del HTML legacy vienen en 0003.

**Web**
- `whatsapp_config`: una sola fila (`id = 1`) con `phone_number` en dígitos (`51…`) y `message_template` (el encabezado, que admite `[cliente]` y `[codigo]`).
- `quotes`: cotizaciones enviadas desde la web. Campos: `code` UNIQUE (6 caracteres), `customer_name`, `phone`, `note`, `items_json` (= `EstimatedQuoteLine[]` recalculadas por la API), `estimated_total_cents`, `has_unpriced_lines` y `status` ∈ new|contacted|won|lost.
- `events`: `type` ∈ view|quote_click, con exactamente uno de `product_id`/`service_id`.

**Operación**
- `payment_methods`: `key` es la PK y vale efectivo|yape|plin|transferencia|tarjeta. `is_cash` indica si cuenta para el efectivo esperado.
- `cash_sessions`: **una abierta por puesto** (índice único parcial `location_id WHERE closed_at IS NULL`). Al cerrar se llenan `expected_cash_cents`, `counted_cash_cents` y `close_snapshot_json` (`CashCloseSnapshot`, inmutable).
- `sales`: `location_id`, `session_id`, `receipt_series`, `receipt_seq`, `receipt_number` UNIQUE (un CHECK exige que valga `formatReceiptNumber(series, seq)`), `customer_id`/`customer_name`/`customer_document` (snapshot), `list_total_cents`, `total_cents`, `payment_method`, `cash_received_cents` (≥ total), `client_uuid` y los campos de anulación. Cada venta usa UN método de pago.
- `sale_items` y `order_items` (mismas columnas): `line_kind` ∈ product|service|custom. Si es product, `variant_id` es obligatorio. Si es service, lo es `service_id`. Si es custom, los dos son NULL y no hay stock. También guardan `description` y `variant_label` (snapshot), `options_json` (`SelectedServiceOption[]`), `note`, `quantity`, `list_unit_price_cents`, `unit_price_cents` (REAL) y `line_total_cents`. Un CHECK exige `line_total_cents = unit × qty`. En las líneas custom, lista = real.
- `orders`: `number` UNIQUE y `code` = `formatOrderCode(number)` (CHECK), por ejemplo `PED-000045`. Además: `location_id`, `customer_id` + `customer_name`/`customer_phone`, `quote_id`, `status`, `list_total_cents`, `total_cents`, `due_date`, `notes`, `client_uuid`, más `delivered_at/by` y `cancelled_at/by/cancel_reason`. Los CHECK atan cada estado final a sus columnas.
- `order_payments`: los abonos. Campos: `order_id`, `location_id` (donde se cobró), `cash_session_id` (obligatorio si el método es efectivo; lo exige la API), `amount_cents` > 0, `payment_method`, `client_uuid` y los campos de anulación.
- `inventory_movements`: **libro mayor append-only**. Hay triggers que bloquean UPDATE y DELETE. Los movimientos que corrigen algo son movimientos nuevos.
- `inventory_levels`: PK (variant_id, location_id) y `quantity`. **La mantiene SOLO el trigger `trg_inventory_movements_apply`**, en la misma transacción que el INSERT del movimiento. La API **nunca** escribe esta tabla; si lo hace, el stock se cuenta dos veces.
- `expense_categories`: dos niveles con `parent_id`. `expenses` tiene `date` local, `location_id` (NULL = gasto general), `paid_from_register` (exige `session_id`) y borrado lógico con `deleted_at`.

## 4. Precios (`@fa/shared/pricing.ts`)

- **Escala**: se aplica la escala con mayor `min_qty` que sea ≤ cantidad. La escala de `min_qty = 1` es el precio por menor y es obligatoria si el ítem tiene escalas. El precio no puede subir al subir la cantidad. Si no hay escalas, el ítem no tiene precio ("A consultar").
- **La cantidad que decide la escala es la TOTAL del producto o servicio** en la cotización, venta o pedido, sumando todas sus variantes. Por ejemplo, 6 polos M + 6 polos L reciben el precio de 12.
- **Servicio**: precio unitario = escala(cantidad total) + Σ recargos de las opciones elegidas.
- **`show_price_on_web = 0`**: la API pública devuelve `tiers: []` para ese ítem, así que en la web su línea queda "precio a confirmar". El POS sí ve las escalas.
- **Regateo**: descuento de la línea = (lista − real) × cantidad. Puede ser negativo si se cobró por encima de la lista. El descuento de una venta es `list_total_cents − total_cents`. Además de medirse, tiene un **tope para el vendedor**, descrito abajo.
- **Tope de regateo (solo seller)**: `business_settings.max_seller_discount_bp` (puntos básicos, default 2000 = 20 %, rango 0..10000). Si quien vende es un seller, cada línea CON precio de lista debe cumplir `unitPriceCents >= ceil(listUnitCents × (10000 − bp) / 10000)` (aritmética entera, `minSellerUnitCents` en `@fa/shared`). Si no, la API responde **422** "El precio mínimo para … es S/ X (tope de regateo 20%)". Aplica en `POST /sales`, `POST /orders` y `PUT /orders/:id/lines`; la lista siempre la recalcula la API (escala por cantidad total, con recargos de servicio). Admin y owner no tienen tope. **Sin tope**: las líneas libres (`custom`, lista = real) y los ítems sin precio de lista (el precio es obligatorio y no hay con qué comparar). Cobrar por encima de la lista siempre se permite. El POS lee el tope con `GET /settings` para avisar en la línea y bloquear el cobro, pero la API es la autoridad.
- **Tope de total**: el total (y el total de lista) de una venta o pedido no puede superar `MAX_CENTS` (S/ 999 999,99); si lo supera, 422. Aplica a ventas, creación de pedidos y `PUT /orders/:id/lines`.
- **Pedido con abonos**: un seller no puede bajar el total de un pedido con abonos vigentes (no anulados) con `PUT /orders/:id/lines` (nuevo total < total actual y abonado > 0 → 403 "Solo un administrador puede bajar el total de un pedido con abonos"). Mantener o subir el total sí puede. Un admin puede bajarlo, siempre que el nuevo total sea ≥ lo abonado (si no, 409).

## 5. Flujos de escritura (patrón de la API)

**Venta (POST /sales)**, todo en un solo `DB.batch`:
1. Valida con `createSaleSchema`. Resuelve el puesto: un seller usa siempre el suyo; un admin debe indicar `locationId`. Lee la caja abierta del puesto (si no hay, 409 "Abre la caja").
2. Arma las líneas. Valida los servicios con `resolveServiceOptions`. Calcula la lista con `estimateQuote` (escala por cantidad total). El precio real es `unitPriceCents` o, si falta, el de lista. Totales con `summarizeLines`.
3. `INSERT INTO sales (...) SELECT cs.location_id, cs.id, l.receipt_series, l.receipt_next_number, l.receipt_series || '-' || printf('%08d', l.receipt_next_number), ... FROM cash_sessions cs JOIN locations l ON l.id = cs.location_id WHERE cs.id = ? AND cs.closed_at IS NULL`. Si `changes = 0`, la caja se cerró entre medio. El trigger `trg_sales_advance_receipt` avanza el correlativo.
4. Las líneas se insertan con `INSERT … SELECT s.id … FROM sales s WHERE s.client_uuid = ?`.
5. Por cada línea de producto: `inventory_movements(type 'sale', qty_delta = signedQty('sale', qty), sale_id)`.
6. Si un UNIQUE choca en `client_uuid`, se devuelve la venta existente. Si choca en `receipt_series, receipt_seq`, se reintenta (hasta 4 veces).

**Anular venta (POST /sales/:id/void)**, con `voidSchema`: un seller solo puede anular ventas de su caja abierta; un admin, cualquiera. En el mismo batch: UPDATE de los campos void (con `WHERE voided_at IS NULL`) y un movimiento `sale_void` (+qty) por cada línea de producto. Si la caja ya cerró, su snapshot no cambia.

**Pedido**:
- **Crear** (`createOrderSchema`): `number = COALESCE(MAX(number), 0) + 1` y `code = formatOrderCode(number)`, con reintento si choca. Las líneas se calculan igual que en una venta y `total_cents` es la suma de las reales. Si trae `initialPayment`, se inserta el primer abono en el mismo batch.
- **No mueve stock hasta la entrega.**
- **Abono**: valida con `paymentAmountError(total, pagado, monto)`. No se aceptan abonos en pedidos cerrados (`isOrderClosed`). Si es en efectivo, exige la caja abierta del puesto donde se cobra y llena `cash_session_id`.
- **Estados**: valida con `canTransitionOrder(from, to)`. Pasar a `delivered` llena `delivered_at/by` e inserta movimientos `order_delivery` (−qty, `order_id`) en `location_id` del pedido, por cada línea de producto, en el mismo batch. Pasar a `cancelled` exige motivo. Los abonos que se devuelvan al cliente se anulan uno por uno.
- **Entregar con saldo pendiente**: solo admin/owner (la UI muestra el saldo). Un seller recibe 409 "Cobra el saldo antes de entregar".
- **Editar líneas**: solo si el pedido está abierto (`replaceOrderLinesSchema`), con DELETE + INSERT y recálculo de totales. El nuevo total debe ser ≥ lo ya pagado.
- **Saldo**: `orderBalance(total, payments)`. Siempre es derivado y nunca se guarda.

**Inventario** (solo admin/owner, salvo lectura):
- **Producción** (`productionSchema`): un movimiento `production` +qty por ítem.
- **Traslado** (`transferSchema`): `transfer_id = crypto.randomUUID()` y, por ítem, `transfer_out` (−qty, origen) + `transfer_in` (+qty, destino) en un solo batch. Es inmediato: no hay "en tránsito".
- **Ajuste** (`adjustmentSchema`): por variante, `delta = adjustmentDelta(stockActual, contado)`. Si delta es 0 se omite. Tipo `adjustment` con nota obligatoria.
- **Devolución** (`returnSchema`): `return` +qty, con `sale_id` opcional. El dinero se devuelve anulando la venta, o se registra como gasto si fue parcial.
- **Stock negativo PERMITIDO**: vender nunca se bloquea por falta de stock. Los negativos se listan en un reporte (`NegativeStockRow`) para corregirlos con un ajuste.
- Invariante: `inventory_levels.quantity = Σ qty_delta` para cada (variante, puesto).

**Caja**:
- **Abrir**: `openSessionSchema`. Si el UNIQUE parcial choca, responde 409 "Ya hay una caja abierta en este puesto".
- **Efectivo esperado** = apertura + Σ ventas no anuladas en métodos `is_cash` + Σ abonos no anulados en efectivo con ese `cash_session_id` − Σ gastos `paid_from_register` de la sesión. Nunca baja de 0.
- **Cerrar**: `closeSessionSchema`. El cierre guarda el snapshot.

**Cotización web (POST /public/quotes)**: valida con `createQuoteSchema`. Carga escalas y opciones activas (si `show_price_on_web = 0`, escalas vacías), valida con `resolveServiceOptions`, calcula con `estimateQuote`, genera el código con `generateQuoteCode()` (reintenta si choca) y guarda en `quotes`. Responde `CreateQuoteResponse` con `message = buildQuoteMessage(...)` y `whatsappUrl = buildWhatsappUrl(config.phoneNumber, message)`. Aplica rate limit por IP.

## 6. Ingresos y reportes

- **Ingresos** = Σ `sales.total_cents` (con `voided_at IS NULL`) + Σ `order_payments.amount_cents` (con `voided_at IS NULL`). Cada parte se agrupa por su `created_at` y por su `location_id`. **Un pedido nunca genera una venta**, así que no hay doble conteo: el dinero de un pedido entra solo por sus abonos.
- **Utilidad** = ingresos − gastos (`deleted_at IS NULL`, agrupados por `date`).
- **Descuento por regateo** = Σ (`list_total_cents − total_cents`) de las ventas no anuladas. Se reporta por puesto y por vendedor (`created_by`).
- **Saldos por cobrar**: pedidos en pending|in_production|ready con saldo > 0 (`ReceivablesReport`, `OrderSummaryRow`).
- Los tipos están en `reports.ts`. Los períodos rápidos y la comparación con el período anterior están en `reportPeriods.ts`, y la proyección del mes en `reportProjection.ts`.

## 7. `@fa/shared`: funciones clave

```ts
// pricing.ts
resolveTier(tiers: readonly PriceTier[], qty: number): PriceTier | null      // RangeError si qty no es entero ≥ 1
resolveTierPrice(tiers, qty): number | null
retailPriceCents(tiers): number | null;  nextTier(tiers, qty): PriceTier | null;  sortTiers(tiers): PriceTier[]
tiersError(tiers): string | null                     // [] válido; exige min_qty 1, sin duplicados, precio no creciente, ≤ 10
resolveServiceOptions(groups: OptionGroupForSelection[], optionIds: number[]): {ok:true; options: SelectedServiceOption[]} | {ok:false; error}
surchargeTotal(options): number
estimateQuote(lines: QuoteLineInput[]): EstimatedQuote   // {lines: EstimatedQuoteLine[], totalCents, hasUnpricedLines}
lineDiscountCents(line: PricedLine): number;  summarizeLines(lines): {listTotalCents, totalCents, discountCents}
discountPercent(listCents, realCents): number | null
// orders.ts
ORDER_TRANSITIONS; canTransitionOrder(from, to); nextOrderStatuses(from); isOrderClosed(status); ORDER_STATUS_LABELS
orderBalance(totalCents, payments: {amountCents, voidedAt}[]): {paidCents, balanceCents, isPaid}
paymentAmountError(totalCents, paidCents, amountCents): string | null;  formatOrderCode(n): 'PED-000045'
// receipt.ts
formatReceiptNumber(series, seq): 'NV01-00000123';  parseReceiptNumber(text); isValidReceiptSeries(s)
RECEIPT_TITLE = 'NOTA DE VENTA';  RECEIPT_LEGEND = 'Documento interno. No válido como comprobante tributario.'
// inventory.ts
signedQty(type, qty): number;  adjustmentDelta(systemQty, countedQty): number;  movementDeltaError(type, delta)
MOVEMENT_DIRECTION; MOVEMENT_TYPE_LABELS
// whatsapp.ts
buildQuoteMessage({quote, customerName?, code?, note?}, {messageTemplate}, {siteUrl?}): string
buildWhatsappUrl(phone, message): string;  generateQuoteCode(): string;  QUOTE_DISCLAIMER
productPath(slug) = '/catalogo/p/{slug}'  (ruta con OG para la vista previa);  servicePath(slug) = '/catalogo/s/{slug}'
productUrl(siteUrl, slug); serviceUrl(siteUrl, slug)
// catalog.ts
slugify(text); isValidSlug(s); compareSizes(a, b) (para sort de tallas); variantLabel({size, color}): 'M / Blanco'
// genéricos
toCents, fromCents, formatPEN, MAX_CENTS (money) · localDate, todayLocal, localDayRangeUtc, addLocalDays (localDate)
evaluateAmountExpression (gastos "12+10") · buildExpenseSummaryText · media: ALLOWED_MEDIA_MIME, PUBLIC_MEDIA_PREFIXES, isPublicMediaKey
BRAND (brand.ts: nombre, lema, colores #1687cf/#073b70, RUC/dirección/teléfono = TODO)
```

Esquemas Zod (request):
- `validation.ts`: login, usuarios (seller ⇒ locationId), perfil, contraseñas, `locationSchema`/`locationUpdateSchema` y `customerSchema`/`customerUpdateSchema`. También las primitivas `centsSchema`, `safeText`, `idSchema`, `slugSchema`, `localDateSchema` y `clientUuidSchema`.
- `catalogSchemas.ts`: categoría, producto (con `tiers` y `variants` opcionales en el alta), `variantSchema`, `variantMatrixSchema` (tallas × colores), `priceTiersSchema`, servicio, `optionGroupSchema`, `serviceOptionSchema`, `fabricSchema`, `whatsappUpdateSchema`, `registerEventSchema`, `createQuoteSchema` y `quoteStatusSchema`.
- `backoffice.ts`: caja (abrir/cerrar), `lineInputSchema`/`linesSchema` (una variante por línea), `createSaleSchema`, `voidSchema`, pedidos (`createOrderSchema`, `orderUpdateSchema`, `replaceOrderLinesSchema`, `orderStatusSchema`, `orderPaymentSchema`), inventario (`productionSchema`, `transferSchema`, `adjustmentSchema`, `returnSchema`) y gastos.

Los DTO de respuesta están en `dto.ts`: `ProductDetail`, `ProductCard`, `ServiceDetail`, `PublicCatalog`, `VariantStock`, `StockRow`, `SaleDetail`, `OrderDetail`, `OrderSummaryRow`, `CreateQuoteResponse`, `QuoteRecord`, `CashSessionSummary`, `CashCloseSnapshot`, `ExpenseListResult`, `MeResponse`, `PaginatedResult`.

## 8. Endpoints sugeridos (prefijo `/api`)

| Recurso | Endpoints | Acceso |
|---|---|---|
| Auth | `POST /auth/login`, `GET /auth/me` (→ `MeResponse`), `PATCH /auth/me`, `POST /auth/change-password`, `POST /auth/forgot-password`, `POST /auth/reset-password` | público / logueado |
| Usuarios | `GET/POST /users`, `PATCH/DELETE /users/:id` | owner |
| Puestos | `GET /locations` (logueado), `POST /locations`, `PATCH /locations/:id` | admin |
| Público | `GET /public/catalog`, `GET /public/products/:slug`, `GET /public/services/:slug`, `GET /public/fabrics`, `GET /public/whatsapp`, `POST /public/quotes`, `POST /public/events`, `GET /media/*` (solo `isPublicMediaKey`) | público (rate limit) |
| Categorías | `GET/POST /categories?kind=`, `PATCH/DELETE /categories/:id` | admin |
| Productos | `GET/POST /products`, `GET/PATCH/DELETE /products/:id`, `PUT /products/:id/tiers`, `POST /products/:id/variants` (una variante o `variantMatrixSchema`), `PATCH /variants/:id`, `POST /products/:id/media`, `PATCH/DELETE /product-media/:id` | admin |
| Servicios | `GET/POST /services`, `GET/PATCH/DELETE /services/:id`, `PUT /services/:id/tiers`, `POST /services/:id/option-groups`, `PATCH/DELETE /option-groups/:id`, `POST /option-groups/:id/options`, `PATCH/DELETE /service-options/:id`, media igual que en productos | admin |
| Telas | `GET/POST /fabrics`, `PATCH/DELETE /fabrics/:id` | admin |
| WhatsApp | `GET/PATCH /whatsapp` | admin |
| Cotizaciones | `GET /quotes?status=`, `PATCH /quotes/:id` (status) | admin |
| Clientes | `GET /customers?search=`, `POST /customers`, `GET /customers/:id` (con ventas, pedidos y saldo) | logueado |
| Clientes (editar) | `PATCH /customers/:id` | admin (seller → 403) |
| Ajustes del negocio | `GET /settings` (→ `BusinessSettings` `{ maxSellerDiscountBp, updatedAt }`), `PATCH /settings` (body `{ maxSellerDiscountBp }`, entero 0..10000) | lectura: logueado; escritura: solo owner |
| POS catálogo | `GET /pos/catalog?locationId=` (productos con escalas + `VariantStock` del puesto, servicios con opciones) | logueado |
| Métodos de pago | `GET /payment-methods` | logueado |
| Caja | `GET /cash-sessions/current?locationId=`, `POST /cash-sessions` (abrir), `POST /cash-sessions/:id/close`, `GET /cash-sessions?locationId=&from=&to=`, `GET /cash-sessions/:id` | seller (su puesto) / admin |
| Ventas | `POST /sales`, `GET /sales?locationId=&from=&to=`, `GET /sales/:id` (→ `SaleDetail` para la nota), `POST /sales/:id/void` | seller (su puesto) / admin |
| Pedidos | `GET /orders?status=&locationId=&open=1`, `POST /orders`, `GET /orders/:id`, `PATCH /orders/:id`, `PUT /orders/:id/lines`, `POST /orders/:id/status`, `POST /orders/:id/payments`, `POST /order-payments/:id/void` | seller / admin |
| Inventario | `GET /inventory/stock?locationId=` (`StockRow[]`), `GET /inventory/movements?variantId=&locationId=`, `POST /inventory/production`, `POST /inventory/transfers`, `POST /inventory/adjustments`, `POST /inventory/returns` | lectura: logueado (seller solo su puesto); escritura: admin |
| Gastos | `GET/POST /expenses`, `PATCH/DELETE /expenses/:id`, `GET /expenses/summary`, `GET/POST /expense-categories`, `PATCH /expense-categories/:id` | admin |
| Reportes | `GET /reports/summary`, `/timeseries`, `/top-products`, `/by-location`, `/discounts-by-seller`, `/receivables`, `/by-payment`, `/by-hour`, `/expenses-by-category`, `/negative-stock` (todos con `from`, `to` y `locationId` opcional) | admin; seller solo `GET /reports/today` de su puesto |

## 9. Pendientes (TBD del negocio)

- Escalas y precios reales, y si el precio varía por talla. Hoy las escalas son por producto; si hace falta un recargo por talla, se agregaría `product_variants.price_delta_cents`.
- Fórmula final de los servicios (hoy: escala + recargos por opción).
- RUC, razón social, dirección, teléfonos y WhatsApp reales: son los `TODO` de `brand.ts` y `0003_reference_data.sql`.
- Inventario de insumos (tela, hilos, vinil): fuera de v1. `fabrics` es solo exhibición.
- Alertas de stock bajo: no implementadas. (El tope de descuento por regateo del vendedor ya está resuelto: ver §4 y `GET/PATCH /settings`.)
