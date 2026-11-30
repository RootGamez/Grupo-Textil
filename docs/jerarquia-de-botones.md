# Jerarquía de botones (CMS)

El color del botón dice **qué hace**; el relleno dice **qué tan importante es**.
Así, desde el celular, se sabe dónde presionar sin leer.

Componente: `apps/cms/src/components/ui/Button.tsx`. Tokens: `apps/cms/src/index.css`
(`--success`, `--warning`, `--destructive`, `--primary`; sus `-hover`, `-soft`, `-foreground`).

## Variantes

| Variante | Color | Significa | Ejemplos |
|---|---|---|---|
| `success` | verde, relleno | Confirmar, guardar, agregar, dinero | Guardar, Crear producto, Cobrar, Confirmar cobro, Registrar abono, Marcar listo, Entregar, Nuevo gasto |
| `primary` | celeste de marca, relleno | Avanzar o navegar sin dinero ni confirmación | Ver, Siguiente, Buscar, Imprimir, Vender (ir al POS), Ticket (n) |
| `danger` | rojo, relleno | Destructivo, paso final de eliminar/anular/cancelar | Eliminar (en el diálogo de confirmación), Anular abono, Confirmar anulación, Cancelar pedido (confirmar) |
| `warning` | ámbar, relleno | Reversible pero delicado | (usar con moderación; normalmente va como `warning-outline`) |
| `success-outline` | verde, sin relleno | Agregar/guardar de segunda importancia | Agregar escala, Agregar otra, Guardar cliente, + subcategoría |
| `danger-outline` | rojo, sin relleno | Iniciar una acción destructiva (aún pide confirmación) | Eliminar (papelera), Quitar, Anular, Vaciar, Cancelar pedido |
| `warning-outline` | ámbar, sin relleno | Volver atrás o ajustar | Volver a pendiente, Desactivar usuario, Conteo (ajuste), Devolución |
| `outline` | navy, sin relleno | Neutro, baja jerarquía | Cancelar y Cerrar en diálogos, Editar, Anterior/Siguiente en paginación |
| `secondary` | blanco con costura | Neutro con más presencia | Traslado, Subir foto |
| `ghost` / `link` | sin borde | Acciones mínimas dentro de listas, selectores | Hoy, Borrar, Limpiar |
| `accent` | = `primary` | Alias histórico, no usar en código nuevo | — |

## Reglas

1. **Un solo botón relleno dominante por pantalla o diálogo** (`success`, `primary` o `danger`).
   Todo lo demás va en `*-outline`, `outline` o `ghost`.
2. **Verde = dinero o confirmación.** Si el botón guarda, crea, cobra o registra, es `success`.
   Si solo lleva a otra pantalla, es `primary`.
3. **Rojo se reserva para lo destructivo.** Iniciar la acción (papelera, "Anular") es `danger-outline`;
   el botón que la ejecuta en el diálogo de confirmación es `danger` relleno.
4. **Ámbar = reversible pero delicado** (volver un pedido a pendiente, ajustar stock, desactivar).
5. **Descartar siempre es neutro** (`outline`): "Cancelar" de un diálogo nunca es rojo
   (no confundir con "Cancelar pedido", que sí es destructivo y va en rojo).
6. El color nunca va solo: todo botón tiene texto o `aria-label`; los de solo ícono usan
   `size="icon"` con un `aria-label` descriptivo.
7. `ConfirmDialog` usa `tone="danger"` (rojo) por defecto para eliminar; con otro `tone` el
   botón de confirmar es verde. `FormDialog` usa verde para guardar y `outline` para cancelar.

## Orden dentro de un grupo de acciones

Verde (avanzar) → neutro → ámbar (volver) → rojo (cancelar/eliminar), con el rojo al final
y separado del resto. Ejemplo, detalle de pedido: `Marcar listo` (verde) · `Volver a pendiente`
(ámbar) · `Cancelar pedido` (rojo).

## Accesibilidad (WCAG 2.2 AA)

Contraste texto sobre fondo del botón (calculado con la fórmula de luminancia relativa de WCAG):

| Par | Ratio |
|---|---|
| `success` blanco sobre `#1f7a4d` | 5.32 : 1 (hover 7.47) |
| `primary` blanco sobre `#0a6aa8` | 5.77 : 1 (hover 8.52) |
| `danger` blanco sobre `#b42318` | 6.57 : 1 (hover 9.00) |
| `warning` `#3b2600` sobre `#f2b01e` | 7.52 : 1 (hover 6.24) |
| `success-outline` texto `#1f7a4d` sobre blanco / sobre `#e4f4ea` | 5.32 / 4.67 |
| `danger-outline` texto `#b42318` sobre blanco / sobre `#fbe3e0` | 6.57 / 5.37 |
| `warning-outline` texto `#7a4a00` sobre blanco / sobre `#fff3d1` | 7.48 / 6.77 |

- Foco visible: contorno de 3 px a 2 px del botón; en cada tono usa el color del propio botón
  (verde, ámbar oscuro, rojo) o celeste, siempre ≥ 3:1 sobre el fondo blanco.
- Deshabilitado: `disabled` real, 50 % de opacidad y cursor `not-allowed`; no recibe clics.
- Alto mínimo de 44 px (`size="icon"` es 44 × 44).
- No se transmite el significado solo con el color: hay texto/ícono en cada botón.

## Insignias (`Badge`)

`success` (verde), `danger` (rojo), `caution` (ámbar, texto oscuro), `info`/`accent` (celeste),
`muted` (neutro). Mismos significados que los botones.
