import type { Hono } from 'hono';
import type { AppEnv } from '../env';
// Autenticación y personas
import { authRoutes } from './auth';
import { userRoutes } from './users';
import { locationRoutes } from './locations';
import { customerRoutes } from './customers';
// Catálogo, web y media
import { categoryRoutes } from './categories';
import { productRoutes, variantRoutes } from './products';
import { serviceRoutes } from './services';
import { optionGroupRoutes, serviceOptionGroupRoutes, serviceOptionRoutes } from './service-options';
import {
  productMediaAttachRoutes,
  productMediaRoutes,
  serviceMediaAttachRoutes,
  serviceMediaRoutes,
} from './catalog-media';
import { fabricRoutes } from './fabrics';
import { whatsappRoutes } from './whatsapp';
import { settingsRoutes } from './settings';
import { quoteRoutes } from './quotes';
import { publicRoutes } from './public';
import { publicQuoteRoutes } from './public-quotes';
import { eventRoutes } from './events';
import { mediaRoutes } from './media';
// POS, inventario y datos de referencia
import { posRoutes } from './pos';
import { inventoryRoutes } from './inventory';
import { paymentMethodRoutes } from './payment-methods';

/**
 * Rutas de personas, catálogo, web, POS e inventario. Caja, ventas, pedidos,
 * gastos y reportes (operación) se montan aparte en `src/index.ts`.
 * Varios routers comparten prefijo (CRUD + media + variantes/opciones): Hono los fusiona por orden.
 */
export function mountCoreRoutes(app: Hono<AppEnv>): void {
  app.route('/auth', authRoutes);
  app.route('/users', userRoutes);
  app.route('/locations', locationRoutes);
  app.route('/customers', customerRoutes);

  app.route('/categories', categoryRoutes);
  app.route('/products', productRoutes);
  app.route('/products', productMediaAttachRoutes); // POST /products/:id/media
  app.route('/variants', variantRoutes);
  app.route('/product-media', productMediaRoutes);
  app.route('/services', serviceRoutes);
  app.route('/services', serviceOptionGroupRoutes); // POST /services/:id/option-groups
  app.route('/services', serviceMediaAttachRoutes); // POST /services/:id/media
  app.route('/option-groups', optionGroupRoutes);
  app.route('/service-options', serviceOptionRoutes);
  app.route('/service-media', serviceMediaRoutes);
  app.route('/fabrics', fabricRoutes);
  app.route('/whatsapp', whatsappRoutes);
  app.route('/settings', settingsRoutes);
  app.route('/quotes', quoteRoutes);

  app.route('/public', publicRoutes);
  app.route('/public/quotes', publicQuoteRoutes);
  app.route('/public/events', eventRoutes);
  app.route('/media', mediaRoutes);

  app.route('/pos', posRoutes);
  app.route('/inventory', inventoryRoutes);
  app.route('/payment-methods', paymentMethodRoutes);
}
