/**
 * Llamadas administrativas: usuarios, puestos, WhatsApp y cotizaciones web.
 * Contrato real de apps/api: GET /users (owner) → User[]; GET /locations → Location[] (un seller
 * recibe solo el suyo); GET /quotes?status= → PaginatedResult<QuoteRecord>. Usuarios: DELETE archiva o
 * borra; el CMS usa PATCH `isActive` para desactivar.
 */
import type {
  BusinessSettings,
  CreateUserInput,
  Location,
  LocationInput,
  LocationUpdateInput,
  QuoteRecord,
  QuoteStatus,
  SettingsUpdateInput,
  UpdateUserInput,
  User,
  WhatsappConfig,
  WhatsappUpdateInput,
} from '@fa/shared';
import { api, fetchAllPages } from './api';
import { cached } from './cache';

export const usersApi = {
  list: () => api.get<User[]>('/users'),
  create: (input: CreateUserInput) => api.post<User>('/users', input),
  update: (id: number, input: UpdateUserInput) => api.patch<User>(`/users/${id}`, input),
};

export const locationsApi = {
  list: () => api.get<Location[]>('/locations'),
  create: (input: LocationInput) => api.post<Location>('/locations', input),
  update: (id: number, input: LocationUpdateInput) => api.patch<Location>(`/locations/${id}`, input),
};

export const whatsappApi = {
  get: () => api.get<WhatsappConfig>('/whatsapp'),
  update: (input: WhatsappUpdateInput) => api.patch<WhatsappConfig>('/whatsapp', input),
};

export const settingsApi = {
  get: () => cached('settings', 60_000, () => api.get<BusinessSettings>('/settings')),
  update: (input: SettingsUpdateInput) => api.patch<BusinessSettings>('/settings', input),
};

export const quotesApi = {
  list: (status?: QuoteStatus) => fetchAllPages<QuoteRecord>('/quotes', { status }),
  setStatus: (id: number, status: QuoteStatus) => api.patch<QuoteRecord>(`/quotes/${id}`, { status }),
};
