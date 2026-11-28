/**
 * Llamadas del catálogo (contrato real de apps/api: categories.ts, products.ts, catalog-items.ts,
 * service-options.ts, catalog-media.ts, fabrics.ts):
 *   · GET /categories?kind=   → CategoryWithCount[] (con `itemCount`; incluye inactivas)
 *   · GET /products, /services → PaginatedResult<ProductCard> (pageSize ≤ 100; filtros search, categoryId, active=1|0)
 *   · DELETE de producto/servicio → 204 si se borró, 200 `{ deactivated: true }` si tenía historial
 *   · POST /products/:id/variants con matriz → `{ created, variants }`; con una variante → ProductVariant
 *   · Las variantes y los puestos no se borran: se desactivan con `isActive: false`
 */
import type {
  Category,
  CategoryInput,
  CategoryKind,
  CategoryUpdateInput,
  Fabric,
  FabricInput,
  FabricUpdateInput,
  MediaItem,
  OptionGroupInput,
  OptionGroupUpdateInput,
  PriceTier,
  ProductCard,
  ProductDetail,
  ProductInput,
  ProductUpdateInput,
  ProductVariant,
  ServiceCard,
  ServiceDetail,
  ServiceInput,
  ServiceOption,
  ServiceOptionGroup,
  ServiceOptionInput,
  ServiceOptionUpdateInput,
  ServiceUpdateInput,
  VariantInput,
  VariantMatrixInput,
  VariantUpdateInput,
} from '@fa/shared';
import { api, buildQuery, fetchAllPages, type DeactivatedResponse } from './api';

/** Categoría + cantidad de productos/servicios que tiene (no se borra si es > 0). */
export type CategoryWithCount = Category & { itemCount: number };

/** Respuesta de añadir una matriz talla × color. */
export interface VariantMatrixResult {
  created: number;
  variants: ProductVariant[];
}

/** Resultado de un DELETE: `undefined` = borrado (204); `{ deactivated: true }` = tenía historial y quedó inactivo. */
export type DeleteResult = DeactivatedResponse | undefined;

/** Recurso con medios y escalas propias: productos o servicios. */
export type CatalogResource = 'products' | 'services';

const MEDIA_PATH: Record<CatalogResource, string> = {
  products: 'product-media',
  services: 'service-media',
};

export const categoriesApi = {
  list: (kind?: CategoryKind) => api.get<CategoryWithCount[]>(`/categories${buildQuery({ kind })}`),
  create: (input: CategoryInput) => api.post<CategoryWithCount>('/categories', input),
  update: (id: number, input: CategoryUpdateInput) => api.patch<CategoryWithCount>(`/categories/${id}`, input),
  remove: (id: number) => api.delete<void>(`/categories/${id}`),
  uploadBanner: (id: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<CategoryWithCount>(`/categories/${id}/banner`, form);
  },
  removeBanner: (id: number) => api.delete<void>(`/categories/${id}/banner`),
};

export interface CatalogListParams {
  search?: string;
  categoryId?: number;
  /** '1' = solo activos, '0' = solo inactivos; sin valor = todos. */
  active?: '1' | '0';
}

export const productsApi = {
  list: (params: CatalogListParams = {}) => fetchAllPages<ProductCard>('/products', { ...params }),
  get: (id: number) => api.get<ProductDetail>(`/products/${id}`),
  create: (input: ProductInput) => api.post<ProductDetail>('/products', input),
  update: (id: number, input: ProductUpdateInput) => api.patch<ProductDetail>(`/products/${id}`, input),
  remove: (id: number) => api.delete<DeleteResult>(`/products/${id}`),
  /** Reemplaza TODAS las escalas ([] = sin precio). */
  putTiers: (id: number, tiers: PriceTier[]) => api.put<PriceTier[]>(`/products/${id}/tiers`, tiers),
  /** Una variante suelta o una matriz talla × color (las existentes se omiten). */
  addVariants: (id: number, input: VariantInput | VariantMatrixInput) =>
    api.post<VariantMatrixResult | ProductVariant>(`/products/${id}/variants`, input),
  updateVariant: (variantId: number, input: VariantUpdateInput) =>
    api.patch<ProductVariant>(`/variants/${variantId}`, input),
};

export const servicesApi = {
  list: (params: CatalogListParams = {}) => fetchAllPages<ServiceCard>('/services', { ...params }),
  get: (id: number) => api.get<ServiceDetail>(`/services/${id}`),
  create: (input: ServiceInput) => api.post<ServiceDetail>('/services', input),
  update: (id: number, input: ServiceUpdateInput) => api.patch<ServiceDetail>(`/services/${id}`, input),
  remove: (id: number) => api.delete<DeleteResult>(`/services/${id}`),
  putTiers: (id: number, tiers: PriceTier[]) => api.put<PriceTier[]>(`/services/${id}/tiers`, tiers),
  addOptionGroup: (serviceId: number, input: OptionGroupInput) =>
    api.post<ServiceOptionGroup>(`/services/${serviceId}/option-groups`, input),
  updateOptionGroup: (groupId: number, input: OptionGroupUpdateInput) =>
    api.patch<ServiceOptionGroup>(`/option-groups/${groupId}`, input),
  removeOptionGroup: (groupId: number) => api.delete<void>(`/option-groups/${groupId}`),
  addOption: (groupId: number, input: ServiceOptionInput) =>
    api.post<ServiceOption>(`/option-groups/${groupId}/options`, input),
  updateOption: (optionId: number, input: ServiceOptionUpdateInput) =>
    api.patch<ServiceOption>(`/service-options/${optionId}`, input),
  removeOption: (optionId: number) => api.delete<void>(`/service-options/${optionId}`),
};

export const mediaApi = {
  upload: (resource: CatalogResource, itemId: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<MediaItem>(`/${resource}/${itemId}/media`, form);
  },
  setOrder: (resource: CatalogResource, mediaId: number, displayOrder: number) =>
    api.patch<MediaItem>(`/${MEDIA_PATH[resource]}/${mediaId}`, { displayOrder }),
  remove: (resource: CatalogResource, mediaId: number) => api.delete<void>(`/${MEDIA_PATH[resource]}/${mediaId}`),
};

export const fabricsApi = {
  list: () => api.get<Fabric[]>('/fabrics'),
  create: (input: FabricInput) => api.post<Fabric>('/fabrics', input),
  uploadImage: (id: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<Fabric>(`/fabrics/${id}/image`, form);
  },
  update: (id: number, input: FabricUpdateInput) => api.patch<Fabric>(`/fabrics/${id}`, input),
  remove: (id: number) => api.delete<void>(`/fabrics/${id}`),
};
