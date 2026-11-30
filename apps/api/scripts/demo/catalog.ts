/** Construye el catálogo de demo (SQL + fotos en R2) con IDs explícitos. */
import { randomUUID } from 'node:crypto';
import {
  CATEGORY_MEDIA_KEY_PREFIX,
  FABRIC_MEDIA_KEY_PREFIX,
  PRODUCT_MEDIA_KEY_PREFIX,
  SERVICE_MEDIA_KEY_PREFIX,
  type PriceTier,
} from '@fa/shared';
import { CATEGORIES, FABRIC_PHOTOS, PRODUCTS, SERVICES, type PhotoRef } from './catalog-data';
import { fetchPhoto, insert, stmt, type PhotoSize, type Stmt } from './util';

export type IdGen = (table: string) => number;

export interface VariantInfo {
  id: number;
  size: string;
  color: string;
}
export interface ProductInfo {
  id: number;
  slug: string;
  name: string;
  featured: boolean;
  active: boolean;
  tiers: PriceTier[];
  variants: VariantInfo[];
}
export interface OptionInfo {
  id: number;
  label: string;
  cents: number;
}
export interface GroupInfo {
  name: string;
  selection: 'single' | 'multiple';
  required: boolean;
  options: OptionInfo[];
}
export interface ServiceInfo {
  id: number;
  slug: string;
  name: string;
  featured: boolean;
  tiers: PriceTier[];
  groups: GroupInfo[];
}
export interface CatalogInfo {
  products: ProductInfo[];
  services: ServiceInfo[];
}

export interface MediaSink {
  cacheDir: string;
  put(key: string, bytes: Uint8Array): Promise<void>;
}

const PRODUCT_SIZE: PhotoSize = { w: 900, h: 1125 };
const BANNER_SIZE: PhotoSize = { w: 1600, h: 700 };
const FABRIC_SIZE: PhotoSize = { w: 700, h: 700 };

async function upload(sink: MediaSink, prefix: string, ownerId: number, photo: PhotoRef, size: PhotoSize): Promise<string> {
  const key = `${prefix}${ownerId}/${randomUUID()}.jpg`;
  await sink.put(key, await fetchPhoto(sink.cacheDir, photo, size));
  return key;
}

const toTiers = (tiers: Array<[number, number]>): PriceTier[] =>
  tiers.map(([minQty, unitPriceCents]) => ({ minQty, unitPriceCents }));

export async function buildCatalog(nextId: IdGen, sink: MediaSink, out: Stmt[]): Promise<CatalogInfo> {
  const categoryIds = new Map<string, number>();
  const order = { product: 0, service: 0 };
  for (const cat of CATEGORIES) {
    const id = nextId('categories');
    categoryIds.set(cat.slug, id);
    const banner = await upload(sink, CATEGORY_MEDIA_KEY_PREFIX, id, cat.banner, BANNER_SIZE);
    out.push(insert('categories', { id, kind: cat.kind, slug: cat.slug, name: cat.name, description: cat.description,
      display_order: ++order[cat.kind], banner_image_key: banner }));
  }

  const products: ProductInfo[] = [];
  const perCat = new Map<string, number>();
  for (const p of PRODUCTS) {
    const id = nextId('products');
    const ord = (perCat.get(p.cat) ?? 0) + 1;
    perCat.set(p.cat, ord);
    out.push(insert('products', { id, category_id: categoryIds.get(p.cat), slug: p.slug, name: p.name, description: p.description,
      is_active: p.active === false ? 0 : 1, is_featured: p.featured ? 1 : 0, show_price_on_web: p.showPrice === false ? 0 : 1,
      display_order: ord }));
    for (const [minQty, cents] of p.tiers) {
      out.push(insert('price_tiers', { product_id: id, min_qty: minQty, unit_price_cents: cents }));
    }
    const variants: VariantInfo[] = [];
    p.sizes.forEach((size, si) => {
      p.colors.forEach(([color, code], ci) => {
        const vid = nextId('product_variants');
        const sku = [p.prefix, size || 'U', code].join('-');
        out.push(insert('product_variants', { id: vid, product_id: id, size, color, sku, display_order: (si + 1) * 10 + ci + 1 }));
        variants.push({ id: vid, size, color });
      });
    });
    for (const [i, photo] of p.photos.entries()) {
      const key = await upload(sink, PRODUCT_MEDIA_KEY_PREFIX, id, photo, PRODUCT_SIZE);
      out.push(insert('product_media', { product_id: id, type: 'image', r2_key: key, display_order: i + 1 }));
    }
    products.push({ id, slug: p.slug, name: p.name, featured: !!p.featured, active: p.active !== false, tiers: toTiers(p.tiers), variants });
    process.stdout.write('.');
  }

  const services: ServiceInfo[] = [];
  perCat.clear();
  for (const s of SERVICES) {
    const id = nextId('services');
    const ord = (perCat.get(s.cat) ?? 0) + 1;
    perCat.set(s.cat, ord);
    out.push(insert('services', { id, category_id: categoryIds.get(s.cat), slug: s.slug, name: s.name, description: s.description,
      is_featured: s.featured ? 1 : 0, show_price_on_web: s.showPrice === false ? 0 : 1, display_order: ord }));
    for (const [minQty, cents] of s.tiers) {
      out.push(insert('service_price_tiers', { service_id: id, min_qty: minQty, unit_price_cents: cents }));
    }
    const groups: GroupInfo[] = [];
    for (const [gi, g] of s.groups.entries()) {
      const gid = nextId('service_option_groups');
      out.push(insert('service_option_groups', { id: gid, service_id: id, name: g.name, selection: g.selection,
        is_required: g.required ? 1 : 0, display_order: gi + 1 }));
      const options = g.options.map((o, oi) => {
        const oid = nextId('service_options');
        out.push(insert('service_options', { id: oid, group_id: gid, label: o.label, surcharge_cents: o.cents, display_order: oi + 1 }));
        return { id: oid, label: o.label, cents: o.cents };
      });
      groups.push({ name: g.name, selection: g.selection, required: g.required, options });
    }
    for (const [i, photo] of s.photos.entries()) {
      const key = await upload(sink, SERVICE_MEDIA_KEY_PREFIX, id, photo, PRODUCT_SIZE);
      out.push(insert('service_media', { service_id: id, type: 'image', r2_key: key, display_order: i + 1 }));
    }
    services.push({ id, slug: s.slug, name: s.name, featured: !!s.featured, tiers: toTiers(s.tiers), groups });
    process.stdout.write('.');
  }
  return { products, services };
}

/** Las telas ya existen (0003_reference_data.sql): solo se les pone foto. */
export async function buildFabricPhotos(fabrics: Array<{ id: number; name: string }>, sink: MediaSink, out: Stmt[]): Promise<void> {
  for (const fabric of fabrics) {
    const photo = FABRIC_PHOTOS[fabric.name];
    if (!photo) continue;
    const key = await upload(sink, FABRIC_MEDIA_KEY_PREFIX, fabric.id, photo, FABRIC_SIZE);
    out.push(stmt('UPDATE fabrics SET image_key = ? WHERE id = ?', key, fabric.id));
  }
}
