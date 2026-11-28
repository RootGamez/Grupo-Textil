# F&A Grupo Textil — Plataforma web + back-office

## Problem Statement

F&A Grupo Textil es un negocio familiar de Pisco (Ica, Perú) que fabrica y confecciona ropa y ofrece servicios de bordado, sublimado, estampado y confección deportiva en tres puestos de mercado. Hoy cotizan de palabra y en papel, no registran las ventas de forma centralizada y no tienen inventario. Los dueños no saben qué se vende, cuándo, en qué puesto ni cuánto le deben los clientes por pedidos a medias. El costo es dinero que no se puede rastrear, errores en los precios, pedidos olvidados y ninguna base para decidir qué producir.

## Evidence

- Cotizan "hablando y en papelito"; no hay ningún registro formal de cotizaciones (dueño, vía nieta).
- Varios empleados venden en puestos distintos y no hay trazabilidad de qué se vende ni cuándo (dueño).
- El regateo es habitual: un polo de lista S/ 25 se vende a S/ 23. Hoy esa diferencia no queda registrada en ningún lado.
- Venden a todo tipo de público: personas, empresas y colegios.
- El HTML actual (`PERSONAL F&A GRUPO TEXTIL.html`) es un catálogo estático con un cotizador manual donde el cliente escribe sus propios precios y nada se guarda.
- Volumen de ventas, ticket promedio y número de pedidos por mes: **suposición. Hay que validarlo con un mes de registro real.**

## Proposed Solution

Una plataforma en dos caras, construida sobre la arquitectura probada de Pizzería Sabor Llanero (monorepo pnpm sobre Cloudflare). La parte pública tiene landing, catálogo de productos con precio menor/mayor, catálogo de servicios y un cotizador que calcula un precio **aproximado** y envía la cotización completa por WhatsApp, con vista previa (imagen) por producto. La parte interna es un back-office pensado para celular: POS por puesto con precio real por línea, pedidos con abonos y saldo pendiente, inventario por puesto, nota de venta imprimible con RUC, gastos y reportes mensuales. Se eligió construirlo propio y no usar un POS comercial (Loyverse, Bsale) porque ninguno combina escalas menor/mayor, regateo por línea, pedidos de servicios con adelanto y cotizador web conectado a WhatsApp. Además, el 70% del código ya existe en la pizzería o en Jaw-Project.

## Key Hypothesis

Creemos que un POS en celular con pedidos, abonos e inventario por puesto dará a los dueños trazabilidad completa de las ventas de sus 3 puestos.
Sabremos que funciona cuando el 100% de las ventas de cada puesto se registre en el sistema durante un mes completo y el cierre mensual cuadre con la caja real.

## What We're NOT Building

- **Pago online o con tarjeta en la web**: la venta web se cierra por WhatsApp, como en la pizzería.
- **Facturación electrónica SUNAT**: solo una nota de venta interna con RUC (ver Decisions Log).
- **Cuentas de cliente, puntos y sorteo**: existen en la pizzería, pero no se pidieron.
- **Envíos y tracking a provincia**: no se pidió.
- **Modo offline del POS**: los puestos tienen internet. Se deja preparado (`client_uuid` en ventas) por si se necesita después.
- **Dominio propio en v1**: se usa la URL que genera Cloudflare (`*.workers.dev` / `*.pages.dev`).

## Success Metrics

| Metric | Target | How Measured |
|--------|--------|--------------|
| Ventas registradas en el sistema | 100% de las ventas de los 3 puestos durante 1 mes | Cierre de caja diario vs. efectivo/Yape real |
| Cuadre mensual | Diferencia ≤ 2% entre sistema y caja | Reporte mensual vs. conteo del dueño |
| Cotizaciones web recibidas por WhatsApp | TBD (línea base el primer mes) | Evento `quote_sent` en la API |
| Pedidos con saldo pendiente sin seguimiento | 0 | Dashboard de pedidos pendientes |
| Exactitud del inventario | ≥ 95% en conteo físico mensual | Ajustes de inventario registrados |

## Open Questions

- [ ] **Escalas de precio reales**: rangos de cantidad y precio por producto (ej. 1–11 / 12–49 / 50+). ¿Varían por talla? ¿Hay mínimo por mayor? (Bloquea solo la carga de datos, no el desarrollo.)
- [ ] **Fórmula del cotizador de servicios**: ¿qué variables usan para calcular? Propuesta: prenda base + técnica + tamaño/ubicación + escala por cantidad.
- [ ] **Inventario de insumos** (tela por metro/kilo, hilos, vinil): ¿entra en el inventario o solo prendas terminadas? El catálogo de telas del HTML ¿se vende o solo se elige para confeccionar?
- [ ] **CRM de clientes**: ¿guardar clientes (nombre, teléfono, colegio/empresa) con su historial y deuda?
- [ ] **Producción**: cuando fabrican prendas, ¿registran el ingreso al inventario del puesto, o hay un taller/almacén central?
- [ ] **Métodos de pago** usados (efectivo, Yape, Plin, transferencia, tarjeta).
- [ ] **RUC, razón social y dirección** que irán en la nota de venta.
- [ ] Fotos de productos, logo y colores definitivos (el HTML usa azul `#1687cf` / navy `#073b70`).

---

## Users & Context

**Primary User — Vendedor de puesto**
- **Who**: Empleado en uno de los 3 puestos, usa el celular.
- **Current behavior**: Vende, regatea y anota (o no) en papel.
- **Trigger**: Un cliente compra o deja un pedido con adelanto.
- **Success state**: Registra la venta en segundos con el precio real cobrado y entrega una nota de venta.

**Secondary User — Administrador** (4 personas: abuelos, nieta y otra)
- **Who**: Los dueños y la familia que gestionan el negocio.
- **Current behavior**: No saben qué se vendió ni qué deben los clientes.
- **Trigger**: Fin del día o del mes, o cuando un cliente pregunta por su pedido.
- **Success state**: Ven desde el celular ventas por puesto, pedidos pendientes, saldos, stock y el resumen del mes.

**Tertiary User — Cliente final** (personas, empresas, colegios)
- **Trigger**: Necesita polos, uniformes o un bordado y quiere saber cuánto le cuesta.
- **Success state**: Arma su cotización en la web, ve un precio aproximado y la envía por WhatsApp en un toque.

**Job to Be Done**
When cierro el día o el mes, I want to ver cuánto vendió cada puesto, qué deben los clientes y qué stock queda, so I can decidir qué producir y no perder plata.

**Non-Users**
Compradores que esperan pagar online y recibir por courier. Contadores que necesitan comprobantes SUNAT.

**Visión**
Que los abuelos sepan cada día cuánto vendió cada puesto, qué deben los clientes y qué producir, desde el celular.

---

## Solution Detail

### Contexto operativo

| Puesto | Ubicación | Qué hace |
|---|---|---|
| Comercial | Mercado de Pisco | Solo venta de ropa |
| Servicios | Mercado de Pisco | Bordado, sublimado, estampado, confección |
| San Clemente | San Clemente | TBD (¿mixto?) |

~10 usuarios: 4 administradores + ~6 vendedores. Uso casi 100% en celular, con internet disponible.

### Core Capabilities (MoSCoW)

| Priority | Capability | Rationale |
|----------|------------|-----------|
| Must | Landing con información del negocio (puestos, horarios, servicios, contacto) | Presencia y confianza |
| Must | Catálogo de productos con variantes (talla/color) y **escalas de precio por cantidad** (menor/mayor) | Así es su modelo de precios |
| Must | Catálogo de servicios (bordado, sublimado, estampado, confección) y de telas | Es la mitad de su oferta |
| Must | **Cotizador web**: precio aproximado con fórmula + aviso "aproximado" + envío por WhatsApp | Requisito explícito; el vendedor puede mejorar el precio |
| Must | Link por producto con **vista previa en WhatsApp** (imagen, nombre, precio) | Requisito explícito, igual a la pizzería |
| Must | CMS: CRUD de productos, servicios, variantes, escalas de precio y orden/visibilidad en la web | Requisito explícito |
| Must | Roles: **admin** (todo) y **vendedor** (POS + ingresos del día de su puesto) | ~10 usuarios, 4 admins |
| Must | **POS por puesto** en celular: precio de lista sugerido + **precio real editable por línea** | El regateo es la norma |
| Must | **Pedidos con abonos**: adelanto, pagos parciales, saldo, estados (pendiente → en producción → listo → entregado) | Servicios y confección se pagan en partes |
| Must | Dashboard de pedidos pendientes y saldos por cobrar | Requisito explícito |
| Must | **Nota de venta** imprimible/compartible con RUC y leyenda no tributaria | Requisito explícito (ver decisión SUNAT) |
| Must | **Inventario por puesto** de todos los productos: ingresos de producción, ventas, traslados entre puestos, ajustes por conteo | "Inventario completo" pedido por el dueño |
| Must | Reporte mensual: qué se vendió, cuánto, en qué puesto, descuentos por regateo | Dolor principal: "saber qué se vende al mes" |
| Should | Cierre de caja diario por puesto | Viene casi gratis de la pizzería |
| Should | Gastos (registro y categorías) y utilidad en el dashboard | Mencionado ("gastos"); reutilizable |
| Should | Guardar cotizaciones web en D1 (para medir conversión) | Da la métrica de cotizaciones |
| Could | CRM: ficha de cliente (colegio/empresa) con historial y deuda | Pendiente de confirmar |
| Could | Inventario de insumos (tela, hilos, vinil) | Pendiente de confirmar |
| Could | Alertas de stock bajo | Fácil una vez que existe el inventario |
| Won't | Pago online, SUNAT, cuentas de cliente/puntos, envíos, offline | Ver "What We're NOT Building" |

### Modelo de precios (núcleo del dominio)

- **Producto** → tiene **variantes** (talla, color) y **escalas de precio**: `[{ minQty: 1, price }, { minQty: 12, price }, …]`. El precio menor es la escala con `minQty = 1`. Se pueden definir escalas por producto (y opcionalmente override por variante: TBD).
- **Servicio** → precio base por técnica + modificadores (tamaño/ubicación) + escalas por cantidad. La fórmula exacta queda TBD; el modelo se diseña genérico (reglas configurables desde el CMS).
- **Cotización web** = líneas de producto y/o servicio. Calcula `aproximado = Σ precio(escala según cantidad)` y se muestra con la etiqueta "Precio aproximado, sujeto a confirmación".
- **Venta POS** = cada línea guarda `precio_lista` (sugerido) y `precio_real` (cobrado). La diferencia es el **descuento por regateo**, medible en reportes.
- Dinero en **céntimos INTEGER** y zona horaria `America/Lima` (decisiones heredadas de la pizzería).

### MVP Scope

Una versión que permita registrar durante un mes **todas** las ventas de los 3 puestos, con precio real, pedidos con abonos, stock por puesto y un reporte mensual, más la web pública con catálogo y cotizador por WhatsApp.

### User Flows

**Cliente cotiza en la web**
Catálogo → elige producto (talla/color, cantidad) y/o servicio → el cotizador muestra el aproximado con escala aplicada → "Enviar por WhatsApp" → mensaje con todas las líneas + total aproximado + links con vista previa.

**Vendedor vende en el puesto**
Login → POS de su puesto → agrega producto/variante → ve el precio de lista → edita el precio real si hubo regateo → método de pago → se descuenta stock del puesto → nota de venta (compartir o imprimir).

**Pedido con adelanto (servicio o confección)**
POS → "Nuevo pedido" → cliente + detalle + total + adelanto → estado *pendiente*. Abonos posteriores → saldo. Cambios de estado hasta *entregado*. El admin lo ve en el dashboard de pendientes.

**Admin revisa el mes**
Dashboard → filtro por mes/puesto → ventas, top productos, descuentos por regateo, saldos por cobrar, stock actual.

---

## Technical Approach

**Feasibility**: HIGH

**Architecture Notes**
- **Base**: plantilla limpia del monorepo de Sabor Llanero (`apps/web` Next.js export, `apps/api` Hono + D1 + R2, `apps/cms` React + Vite, `packages/shared`). Scope `@fa/*`. Se excluyen los módulos de pizza (sabores, promos de N pizzas, mesas, fidelización) y los importadores (Aronium, HomeBank).
- **Cuenta Cloudflare propia del negocio**: D1, R2 y Workers nuevos; URLs `*.workers.dev`/`*.pages.dev` al inicio.
- **Reutilizable casi tal cual**: auth/JWT/roles, usuarios, media R2, `worker.ts` con Open Graph para WhatsApp, POS, cierres de caja, gastos, dashboard/reportes, comprobante (`receiptData.ts`) → nota de venta con RUC.
- **Nuevo**:
  - `locations` (puestos). La caja pasa de "una abierta a la vez" a **una por puesto**. Cada vendedor queda asignado a un puesto.
  - `products`, `product_variants` (base: `product_variants` de Jaw-Project), `price_tiers`.
  - `services` + reglas de cotización.
  - `inventory_levels` (variante × puesto) + `inventory_movements` (producción, venta, traslado, ajuste, devolución), como libro mayor append-only.
  - `sale_items.list_price_cents` + `unit_price_cents` (precio real).
  - `orders` (pedidos) con estados de producción + `order_payments` (abonos).
  - `quotes` web (Should).
- El stock se mueve **solo por movimientos** (nunca un UPDATE directo), así cada unidad tiene trazabilidad.

**Technical Risks**

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Inventario descuadrado (ventas sin registrar, traslados olvidados) | H | Libro de movimientos + ajuste por conteo físico mensual + reporte de diferencias |
| Fórmula de servicios no definida retrasa el cotizador | M | Modelo de reglas genérico; v1 con precio base + escala; refinar con el dueño |
| Usar el nombre "boleta" sin SUNAT | M | Llamarlo "Nota de venta" con leyenda "No válido como comprobante tributario" |
| Vendedores con poca práctica en el celular | M | POS de pocos toques (patrón de la pizzería) + capacitación + E2E en móvil |
| Regateo sin control (precio real muy bajo) | M | Reporte de descuentos por vendedor; límite opcional configurable (TBD) |
| Concurrencia de stock entre puestos | L | `DB.batch` atómico al vender y trasladar (patrón de `sale-create.ts`) |

---

## Implementation Phases

| # | Phase | Description | Status | Parallel | Depends | PRP Plan |
|---|-------|-------------|--------|----------|---------|----------|
| 1 | Scaffolding | Monorepo limpio desde la plantilla de la pizzería, scope `@fa/*`, Cloudflare propio | pending | - | - | - |
| 2 | Dominio compartido | `shared`: tipos, Zod, escalas de precio, cotizador, dinero, roles, puestos | pending | - | 1 | - |
| 3 | API catálogo | Productos, variantes, escalas, servicios, telas, media, usuarios/roles/puestos | pending | - | 2 | - |
| 4 | Web pública | Landing + catálogo + cotizador → WhatsApp + vista previa OG | pending | with 5 | 3 | - |
| 5 | CMS catálogo | CRUD de productos/servicios/escalas/visibilidad + usuarios | pending | with 4 | 3 | - |
| 6 | Inventario | Stock por puesto, movimientos, ingresos de producción, traslados, ajustes | pending | - | 3 | - |
| 7 | POS + nota de venta | POS por puesto, precio real por línea, caja por puesto, nota con RUC | pending | - | 6 | - |
| 8 | Pedidos y abonos | Pedidos con estados, abonos, saldo, dashboard de pendientes | pending | with 9 | 7 | - |
| 9 | Gastos y reportes | Gastos, reporte mensual, dashboard por puesto, descuentos por regateo | pending | with 8 | 7 | - |
| 10 | Deploy y validación | Recursos Cloudflare, E2E en móvil, carga de catálogo real, capacitación | pending | - | 4, 5, 8, 9 | - |

### Phase Details

**Phase 1: Scaffolding**
- **Goal**: Base limpia y desplegable.
- **Scope**: Copiar estructura (Makefile, tsconfig, eslint, apps vacías funcionales), quitar módulos de pizza, renombrar scope, `wrangler` apuntando a la cuenta nueva.
- **Success signal**: `make dev` levanta las 3 apps; `make typecheck` en verde.

**Phase 2: Dominio compartido**
- **Goal**: El contrato de negocio en un solo lugar.
- **Scope**: Tipos y Zod de productos, variantes, `price_tiers`, servicios, cotización, puestos, roles `admin`/`vendedor`; `resolveTierPrice()` y `estimateQuote()` puros con tests.
- **Success signal**: Tests de escalas y cotización ≥ 80% de cobertura.

**Phase 3: API catálogo**
- **Goal**: Backend del catálogo y de los usuarios.
- **Scope**: Migraciones, rutas CRUD, endpoint público del catálogo con escalas resueltas, media R2, usuarios con puesto asignado.
- **Success signal**: Tests de rutas; catálogo público responde con escalas.

**Phase 4: Web pública**
- **Goal**: El cliente ve el catálogo y cotiza.
- **Scope**: Landing (diseño nuevo, colores de marca), catálogo de productos/servicios/telas, cotizador con aviso de "aproximado", mensaje WhatsApp, `worker.ts` con OG por producto.
- **Success signal**: Un link de producto en WhatsApp muestra imagen y precio; la cotización llega completa.

**Phase 5: CMS catálogo**
- **Goal**: El negocio controla su catálogo.
- **Scope**: Formularios de producto (variantes, escalas), servicio, telas, visibilidad/orden en la web, usuarios y roles.
- **Success signal**: Un admin crea un producto con 3 escalas y aparece en la web.

**Phase 6: Inventario**
- **Goal**: Stock confiable por puesto.
- **Scope**: `inventory_levels`, `inventory_movements`, pantallas de ingreso de producción, traslado entre puestos, conteo/ajuste, vista de stock.
- **Success signal**: Un traslado mueve stock entre puestos y queda en el historial.

**Phase 7: POS + nota de venta**
- **Goal**: Toda venta queda registrada con su precio real.
- **Scope**: POS móvil por puesto, precio real editable, métodos de pago, descuento de stock atómico, caja por puesto, nota de venta con RUC (PNG/compartir/imprimir).
- **Success signal**: Venta de polo de lista 25 a 23 → stock −1, nota emitida, descuento visible en el reporte.

**Phase 8: Pedidos y abonos**
- **Goal**: Ningún saldo se pierde.
- **Scope**: Pedido con cliente, detalle, total, adelanto; abonos; estados de producción; dashboard de pendientes y saldos.
- **Success signal**: Un pedido con 2 abonos muestra el saldo correcto y pasa a *entregado* al pagarse.

**Phase 9: Gastos y reportes**
- **Goal**: Saber qué se vende al mes.
- **Scope**: Gastos, reporte mensual por puesto/producto/vendedor, descuentos por regateo, utilidad.
- **Success signal**: El reporte del mes cuadra con la suma de los cierres.

**Phase 10: Deploy y validación**
- **Goal**: En uso real.
- **Scope**: D1/R2/Workers en la cuenta del negocio, secrets, migraciones remotas, E2E Playwright en viewport móvil, carga del catálogo real, capacitación.
- **Success signal**: Primer mes con 100% de ventas registradas.

### Parallelism Notes

- **4 ∥ 5**: la web y el CMS consumen la misma API de catálogo y no comparten código de UI.
- **6** va antes del POS porque cada venta descuenta stock.
- **8 ∥ 9**: pedidos y reportes leen las ventas, pero no se pisan.

---

## Decisions Log

| Decision | Choice | Alternatives | Rationale |
|----------|--------|--------------|-----------|
| Arquitectura | Plantilla de Sabor Llanero en Cloudflare | POS comercial (Loyverse/Bsale), WordPress | ~70% reutilizable; los POS comerciales no cubren escalas + regateo + pedidos con abonos + cotizador |
| Comprobante | "Nota de venta" con RUC, no tributaria | "Boleta" sin SUNAT; facturación SUNAT | Llamarla boleta sin SUNAT es riesgoso; SUNAT queda fuera del alcance |
| Precio en el POS | Lista sugerido + precio real editable por línea | Solo descuento al total (como la pizzería) | El regateo es por prenda; hay que medir el descuento |
| Precio en la web | Aproximado + envío por WhatsApp | Precio cerrado; sin precio | El vendedor puede mejorar el precio; el cliente igual tiene referencia |
| Venta web | Redirige a WhatsApp | Checkout online | Igual que la pizzería; sin pasarela |
| Roles | admin (4) y vendedor (asignado a puesto) | Más roles | Basta para ~10 usuarios |
| Caja | Una por puesto | Una global (pizzería) | 3 puestos venden a la vez |
| Inventario | En v1, completo, por puesto, con libro de movimientos | Postergarlo a v2 | Pedido explícito del dueño |
| Offline | No en v1 | Cola IndexedDB | Los puestos tienen internet |
| Hosting | Cuenta Cloudflare personal del negocio, URLs `*.workers.dev`/`*.pages.dev` | Cuenta del desarrollador; dominio propio | El negocio controla todo |
| Dinero/zona | Céntimos INTEGER, `America/Lima` | REAL | Heredado de la pizzería; evita errores de redondeo |

---

## Research Summary

**Market Context**
- En Perú, uniformes y bordados se cotizan con formulario o WhatsApp (prenda, cantidad, fecha) y precio posterior ([kom.pe](https://kom.pe/tienda-virtual-uniformes-corporativos-escolares-peru/)).
- Para catálogos textiles se recomienda mostrar precio por docena y rangos de cantidad claros ([kom.pe Gamarra](https://kom.pe/catalogo-virtual-textiles-confecciones-gamarra-peru/)).
- Loyverse ofrece inventario multi-tienda básico ([loyverse.com](https://loyverse.com/multi-store-pos)); no se encontraron POS que combinen menor/mayor + regateo por línea + pedidos de servicios con abonos.
- No hay datos públicos de precios del rubro: se necesitan los del negocio.

**Technical Context**
- Sabor Llanero aporta: POS, cierres, gastos, dashboard, roles, comprobante interno (`apps/cms/src/lib/receiptData.ts`), OG para WhatsApp (`apps/web/worker.ts`), pedidos con estado (`migrations/0004_loyalty.sql`).
- Jaw-Project aporta: `product_variants` con talla/color/stock (`apps/api/migrations/0001_init.sql:35`).
- Brechas: la caja es única global (D3 de `PLAN_BACKOFFICE.md`); el descuento es solo por venta (D12); no hay inventario (BLUEPRINT req. 4).

---

*Generated: 2026-11-28*
*Status: DRAFT - needs validation*
