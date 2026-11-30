/** Usuarios y clientes ficticios de la demo. */
import { hashPassword } from '../../src/lib/password';
import type { IdGen } from './catalog';
import { insert, type Stmt } from './util';

export const DEMO_PASSWORD = 'Demo2026!';

export interface LocationRow {
  id: number;
  slug: string;
  kind: 'retail' | 'services' | 'mixed';
  receipt_series: string;
  receipt_next_number: number;
}

export interface Staff {
  ownerId: number;
  adminId: number;
  /** vendedor asignado a cada puesto (location_id → user_id). */
  sellerByLocation: Map<number, number>;
  logins: Array<{ email: string; role: string; name: string }>;
}

const SELLER_BY_SLUG: Record<string, { email: string; name: string }> = {
  'pisco-comercial': { email: 'vendedor.comercial@demo.local', name: 'Rosa Quispe (demo)' },
  'pisco-servicios': { email: 'vendedor.servicios@demo.local', name: 'Luis Huamán (demo)' },
  'san-clemente': { email: 'vendedor.sanclemente@demo.local', name: 'Carmen Ayala (demo)' },
};

export async function buildStaff(nextId: IdGen, locations: LocationRow[], out: Stmt[]): Promise<Staff> {
  const hash = await hashPassword(DEMO_PASSWORD);
  const logins: Staff['logins'] = [];
  const add = (email: string, name: string, role: string, locationId: number | null): number => {
    const id = nextId('users');
    out.push(insert('users', { id, email, password_hash: hash, name, role, location_id: locationId }));
    logins.push({ email, role, name });
    return id;
  };
  const ownerId = add('dueno@demo.local', 'Dueño (demo)', 'owner', null);
  const adminId = add('admin@demo.local', 'Administración (demo)', 'admin', null);
  const sellerByLocation = new Map<number, number>();
  for (const loc of locations) {
    const seller = SELLER_BY_SLUG[loc.slug] ?? { email: `vendedor.${loc.slug}@demo.local`, name: `Vendedor ${loc.slug} (demo)` };
    sellerByLocation.set(loc.id, add(seller.email, seller.name, 'seller', loc.id));
  }
  return { ownerId, adminId, sellerByLocation, logins };
}

export interface CustomerInfo {
  id: number;
  name: string;
  phone: string;
  document: string;
  type: 'persona' | 'empresa' | 'colegio' | 'equipo';
}

const CUSTOMERS: Array<Omit<CustomerInfo, 'id'> & { organization: string; notes: string }> = [
  { name: 'I.E. San Martín de Porres', phone: '956 112 304', document: '20451234561', type: 'colegio', organization: 'I.E. San Martín de Porres', notes: 'Buzos y polos de promoción cada año (octubre).' },
  { name: 'Colegio Nuestra Señora de Guadalupe', phone: '956 228 019', document: '20498877123', type: 'colegio', organization: 'Colegio Guadalupe', notes: 'Pide insignia bordada en todos los polos.' },
  { name: 'Club Deportivo Pisco Juniors', phone: '987 440 120', document: '', type: 'equipo', organization: 'CD Pisco Juniors', notes: 'Camisetas sublimadas con número y nombre.' },
  { name: 'Academia de Vóley Las Gaviotas', phone: '973 551 908', document: '', type: 'equipo', organization: 'Las Gaviotas', notes: '' },
  { name: 'Pesquera Bahía del Sur S.A.C.', phone: '056 532 118', document: '20512345678', type: 'empresa', organization: 'Bahía del Sur', notes: 'Uniformes de planta: polo piqué + casaca polar.' },
  { name: 'Restaurante El Chalán', phone: '945 300 712', document: '10456789012', type: 'empresa', organization: 'El Chalán', notes: 'Mandiles y chaquetas de chef con nombre bordado.' },
  { name: 'Agroexportadora Valle Verde', phone: '956 778 901', document: '20601122334', type: 'empresa', organization: 'Valle Verde', notes: 'Polos para campaña de cosecha (100+ unidades).' },
  { name: 'Hostal Paracas Bay', phone: '991 223 456', document: '20587766554', type: 'empresa', organization: 'Paracas Bay', notes: '' },
  { name: 'Municipalidad de San Clemente', phone: '056 531 400', document: '20148765432', type: 'empresa', organization: 'MDSC', notes: 'Pedidos para eventos; pagan por transferencia.' },
  { name: 'María Fernanda Tasayco', phone: '962 845 120', document: '45879632', type: 'persona', organization: '', notes: 'Cliente frecuente del puesto comercial.' },
  { name: 'Jorge Luis Cabrera', phone: '978 120 455', document: '41236587', type: 'persona', organization: '', notes: '' },
  { name: 'Ana Lucía Pachas', phone: '955 632 001', document: '47852369', type: 'persona', organization: '', notes: 'Revende polos en Chincha.' },
  { name: 'Pedro Hernández Lévano', phone: '983 456 789', document: '40125896', type: 'persona', organization: '', notes: '' },
  { name: 'Lucía Campos Ramos', phone: '951 987 654', document: '46321789', type: 'persona', organization: '', notes: '' },
  { name: 'Promoción 2026 — I.E. José de San Martín', phone: '967 852 314', document: '', type: 'colegio', organization: 'I.E. José de San Martín', notes: 'Casacas bomber con nombre bordado en la manga.' },
  { name: 'Gimnasio Fuerza Pisco', phone: '940 112 233', document: '10741258963', type: 'empresa', organization: 'Fuerza Pisco', notes: '' },
];

export function buildCustomers(nextId: IdGen, out: Stmt[]): CustomerInfo[] {
  return CUSTOMERS.map(({ organization, notes, ...c }) => {
    const id = nextId('customers');
    out.push(insert('customers', { id, name: c.name, phone: `+51 ${c.phone}`, document_number: c.document,
      organization, type: c.type, notes }));
    return { id, ...c, phone: `+51 ${c.phone}` };
  });
}
