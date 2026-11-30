/**
 * Catálogo de DEMOSTRACIÓN: categorías, productos y servicios ficticios con
 * fotos reales de Unsplash (licencia Unsplash, uso libre). Precios en céntimos.
 * Nada de esto es un precio o producto real del negocio.
 */

/** Foto de Unsplash por ID de CDN. `zoom` > 1 acerca el centro (texturas de tela). */
export interface PhotoRef {
  id: string;
  zoom?: number;
}

const ph = (id: string, zoom?: number): PhotoRef => (zoom ? { id: `photo-${id}`, zoom } : { id: `photo-${id}` });

export interface CategoryDef {
  kind: 'product' | 'service';
  slug: string;
  name: string;
  description: string;
  banner: PhotoRef;
}

export const CATEGORIES: CategoryDef[] = [
  { kind: 'product', slug: 'polos', name: 'Polos', description: 'Polos de algodón y piqué para uso diario, promociones y uniformes.', banner: ph('1489987707025-afc232f7ea0f') },
  { kind: 'product', slug: 'poleras-y-buzos', name: 'Poleras y buzos', description: 'Prendas abrigadoras en felpa y French Terry para colegios, equipos y empresas.', banner: ph('1542406775-ade58c52d2e4') },
  { kind: 'product', slug: 'casacas-y-chompas', name: 'Casacas y chompas', description: 'Casacas, cortavientos y chompas para el invierno y la promoción.', banner: ph('1604644401890-0bd678c83788') },
  { kind: 'product', slug: 'ropa-deportiva', name: 'Ropa deportiva', description: 'Camisetas, joggers y conjuntos para entrenar y competir.', banner: ph('1517466787929-bc90951d0974') },
  { kind: 'product', slug: 'uniformes', name: 'Uniformes', description: 'Camisas, mandiles y chaquetas para colegios, empresas y gastronomía.', banner: ph('1577219491135-ce391730fb2c') },
  { kind: 'product', slug: 'pantalones-y-shorts', name: 'Pantalones y shorts', description: 'Jeans, drill y shorts resistentes para todos los días.', banner: ph('1605518216938-7c31b7b14ad0') },
  { kind: 'product', slug: 'gorras-y-accesorios', name: 'Gorras y accesorios', description: 'Gorras listas para bordar o estampar con tu logo.', banner: ph('1575428652377-a2d80e2277fc') },
  { kind: 'service', slug: 'bordados', name: 'Bordados', description: 'Acabados para prendas, uniformes, gorras y accesorios.', banner: ph('1575428652377-a2d80e2277fc') },
  { kind: 'service', slug: 'sublimados', name: 'Sublimados', description: 'Diseños a todo color para prendas de poliéster y artículos compatibles.', banner: ph('1626497764746-6dc36546b388') },
  { kind: 'service', slug: 'estampados', name: 'Estampados', description: 'Aplicación de logotipos, nombres e ilustraciones.', banner: ph('1527719327859-c6ce80353573') },
  { kind: 'service', slug: 'confeccion', name: 'Confección', description: 'Prendas a medida para equipos, empresas y grupos.', banner: ph('1579952363873-27f3bade9f55') },
];

const ADULT = ['S', 'M', 'L', 'XL'];
const ADULT_XXL = ['S', 'M', 'L', 'XL', 'XXL'];
const KIDS = ['6', '8', '10', '12', '14'];
const WAIST = ['28', '30', '32', '34', '36'];
const UNICA = [''];

type Color = readonly [name: string, code: string];
const C = {
  blanco: ['Blanco', 'BLA'],
  negro: ['Negro', 'NEG'],
  marino: ['Azul marino', 'AZM'],
  rojo: ['Rojo', 'ROJ'],
  gris: ['Gris melange', 'GRI'],
  celeste: ['Celeste', 'CEL'],
  verde: ['Verde botella', 'VER'],
  amarillo: ['Amarillo', 'AMA'],
  beige: ['Beige', 'BEI'],
  rosado: ['Rosado', 'ROS'],
  naranja: ['Naranja', 'NAR'],
  azul: ['Azul jean', 'AZJ'],
  vino: ['Vino', 'VIN'],
} satisfies Record<string, Color>;

export interface ProductDef {
  cat: string;
  slug: string;
  name: string;
  description: string;
  prefix: string;
  sizes: string[];
  colors: Color[];
  tiers: Array<[minQty: number, cents: number]>;
  photos: PhotoRef[];
  featured?: boolean;
  showPrice?: boolean;
  active?: boolean;
}

export const PRODUCTS: ProductDef[] = [
  // ── Polos ──
  { cat: 'polos', slug: 'polo-cuello-redondo', name: 'Polo cuello redondo 100% algodón', prefix: 'PCR', featured: true,
    description: 'Polo de jersey 20/1 peinado, 100% algodón. Costuras reforzadas en hombros y cuello rib que no se deforma. Ideal para estampar o bordar.',
    sizes: ADULT_XXL, colors: [C.blanco, C.negro, C.marino, C.rojo, C.gris], tiers: [[1, 2500], [12, 2000], [50, 1700], [100, 1500]],
    photos: [ph('1521572163474-6864f9cf17ab'), ph('1581655353564-df123a1eb820'), ph('1562157873-818bc0726f68')] },
  { cat: 'polos', slug: 'polo-pique-camisero', name: 'Polo piqué camisero', prefix: 'PIQ', featured: true,
    description: 'Polo tipo camisa en tela piqué con cuello y puños tejidos. Perfecto para uniformes de empresa y promociones.',
    sizes: ADULT_XXL, colors: [C.blanco, C.marino, C.verde, C.rojo, C.celeste], tiers: [[1, 3500], [12, 3000], [50, 2700]],
    photos: [ph('1586363104862-3a5e2ab60d99'), ph('1489987707025-afc232f7ea0f')] },
  { cat: 'polos', slug: 'polo-basico-negro', name: 'Polo básico negro', prefix: 'PBN',
    description: 'El básico que nunca falla: jersey 24/1, corte regular y teñido que no destiñe.',
    sizes: ADULT_XXL, colors: [C.negro], tiers: [[1, 2200], [12, 1800], [50, 1500]],
    photos: [ph('1583743814966-8936f5b7be1a'), ph('1618517351616-38fb9c5210c6'), ph('1622519407650-3df9883f76a5')] },
  { cat: 'polos', slug: 'polo-oversize-urbano', name: 'Polo oversize urbano', prefix: 'POV', featured: true,
    description: 'Corte holgado con hombro caído y tela gruesa 20/1. Listo para estampado en pecho o espalda.',
    sizes: ADULT, colors: [C.negro, C.blanco, C.beige], tiers: [[1, 3500], [12, 2900], [50, 2500]],
    photos: [ph('1503341504253-dff4815485f1'), ph('1618453292459-53424b66bb6a'), ph('1503342217505-b0a15ec3261c')] },
  { cat: 'polos', slug: 'polo-estampado-personalizado', name: 'Polo estampado personalizado', prefix: 'PEP',
    description: 'Polo con tu diseño estampado en DTF a todo color. El precio incluye un estampado A4 en el pecho.',
    sizes: ADULT, colors: [C.blanco, C.beige, C.negro], tiers: [[1, 3800], [12, 3000], [50, 2500]],
    photos: [ph('1576566588028-4147f3842f27'), ph('1527719327859-c6ce80353573'), ph('1564859228273-274232fdb516')] },
  { cat: 'polos', slug: 'polo-cuello-v', name: 'Polo cuello V', prefix: 'PCV',
    description: 'Polo cuello en V de jersey 30/1, liviano y fresco para el verano.',
    sizes: ADULT, colors: [C.blanco, C.negro, C.gris], tiers: [[1, 2500], [12, 2100]],
    photos: [ph('1620799139507-2a76f79a2f4d'), ph('1574180566232-aaad1b5b8450')] },
  { cat: 'polos', slug: 'polo-manga-larga', name: 'Polo manga larga', prefix: 'PML',
    description: 'Manga larga con puño rib. Abriga sin pesar; ideal para uniformes de invierno.',
    sizes: ADULT_XXL, colors: [C.negro, C.blanco, C.marino], tiers: [[1, 3000], [12, 2500], [50, 2200]],
    photos: [ph('1614495039153-e9cd13240469')] },
  { cat: 'polos', slug: 'polo-colores-jersey', name: 'Polo jersey 30/1 colores', prefix: 'PJC',
    description: 'Polo económico en 8 colores para campañas, eventos y promociones.',
    sizes: ADULT, colors: [C.rojo, C.amarillo, C.verde, C.celeste, C.naranja, C.negro], tiers: [[1, 1800], [12, 1400], [100, 1100]],
    photos: [ph('1489987707025-afc232f7ea0f'), ph('1576871337622-98d48d1cf531')] },
  { cat: 'polos', slug: 'polo-blanco-clasico', name: 'Polo blanco clásico', prefix: 'PBC',
    description: 'Blanco óptico en algodón peinado. La base perfecta para sublimar o estampar.',
    sizes: ADULT_XXL, colors: [C.blanco], tiers: [[1, 2200], [12, 1800], [50, 1500]],
    photos: [ph('1622445275463-afa2ab738c34'), ph('1586790170083-2f9ceadc732d'), ph('1620799139834-6b8f844fbe61')] },

  // ── Poleras y buzos ──
  { cat: 'poleras-y-buzos', slug: 'polera-con-capucha', name: 'Polera con capucha', prefix: 'PCC', featured: true,
    description: 'Polera de felpa perchada con capucha forrada, bolsillo canguro y puños rib. Abriga de verdad.',
    sizes: ADULT_XXL, colors: [C.gris, C.negro, C.rosado, C.naranja, C.marino], tiers: [[1, 6500], [12, 5500], [50, 4900]],
    photos: [ph('1542406775-ade58c52d2e4'), ph('1556821840-3a63f95609a7'), ph('1565693413579-8ff3fdc1b03b'), ph('1509942774463-acf339cf87d5')] },
  { cat: 'poleras-y-buzos', slug: 'polera-cuello-redondo', name: 'Polera cuello redondo French Terry', prefix: 'PFT',
    description: 'Polera sin capucha en French Terry, suave por dentro. Perfecta para bordar el logo de tu promoción.',
    sizes: ADULT, colors: [C.blanco, C.naranja, C.gris], tiers: [[1, 5500], [12, 4700], [50, 4200]],
    photos: [ph('1620799140408-edc6dcb6d633'), ph('1529374255404-311a2a4f1fd9'), ph('1578587018452-892bacefd3f2')] },
  { cat: 'poleras-y-buzos', slug: 'polera-blanca-sublimacion', name: 'Polera blanca para sublimar', prefix: 'PBS',
    description: 'Polera con capucha en poliéster con tacto algodón, lista para sublimado a todo color.',
    sizes: ADULT, colors: [C.blanco], tiers: [[1, 5800], [12, 4900]],
    photos: [ph('1620799140188-3b2a02fd9a77')] },
  { cat: 'poleras-y-buzos', slug: 'polera-negra-estampada', name: 'Polera negra estampada', prefix: 'PNE',
    description: 'Polera negra con estampado frontal en plastisol. Diseños de temporada.',
    sizes: ADULT, colors: [C.negro], tiers: [[1, 6000], [12, 5200]],
    photos: [ph('1578681994506-b8f463449011')] },
  { cat: 'poleras-y-buzos', slug: 'buzo-deportivo-conjunto', name: 'Buzo deportivo (casaca + pantalón)', prefix: 'BUZ', featured: true,
    description: 'Conjunto de casaca y pantalón en French Terry. El buzo de colegio y de promoción por excelencia.',
    sizes: [...KIDS, ...ADULT], colors: [C.amarillo, C.marino, C.rojo, C.verde], tiers: [[1, 8500], [12, 7500], [50, 6800]],
    photos: [ph('1515886657613-9f3515b0c78f'), ph('1517438476312-10d79c077509')] },

  // ── Casacas y chompas ──
  { cat: 'casacas-y-chompas', slug: 'casaca-bomber', name: 'Casaca bomber', prefix: 'CBO',
    description: 'Casaca bomber de microfibra con forro, cierre metálico y bolsillos laterales.',
    sizes: ADULT, colors: [C.naranja, C.negro, C.verde], tiers: [[1, 9500], [12, 8500]],
    photos: [ph('1591047139829-d91aecb6caea')] },
  { cat: 'casacas-y-chompas', slug: 'casaca-polar', name: 'Casaca polar', prefix: 'CPO', featured: true,
    description: 'Polar antipilling de 280 g con cierre completo. Ideal para uniformes de invierno y empresas.',
    sizes: ADULT_XXL, colors: [C.rojo, C.marino, C.negro], tiers: [[1, 6500], [12, 5800], [50, 5200]],
    photos: [ph('1604644401890-0bd678c83788')] },
  { cat: 'casacas-y-chompas', slug: 'casaca-jean', name: 'Casaca jean', prefix: 'CJE',
    description: 'Casaca de denim 12 oz con botones metálicos. Un clásico que combina con todo.',
    sizes: ADULT, colors: [C.azul], tiers: [[1, 11000], [12, 9500]],
    photos: [ph('1611312449408-fcece27cdbb7'), ph('1517841905240-472988babdf9'), ph('1617114919297-3c8ddb01f599')] },
  { cat: 'casacas-y-chompas', slug: 'casaca-cortaviento', name: 'Casaca cortaviento multibolsillos', prefix: 'CCV',
    description: 'Taslan repelente al agua con capucha guardable y cuatro bolsillos. Para trabajo de campo.',
    sizes: ADULT_XXL, colors: [C.verde, C.negro, C.beige], tiers: [[1, 12000], [12, 10500]],
    photos: [ph('1544022613-e87ca75a784a')] },
  { cat: 'casacas-y-chompas', slug: 'casaca-eco-cuero', name: 'Casaca eco-cuero', prefix: 'CEC', showPrice: false,
    description: 'Casaca de eco-cuero con forro acolchado. Producción por pedido: consulta modelos y tiempos.',
    sizes: ADULT, colors: [C.negro], tiers: [[1, 15000]],
    photos: [ph('1551028719-00167b16eac5'), ph('1520975954732-35dd22299614')] },
  { cat: 'casacas-y-chompas', slug: 'chompa-tejida', name: 'Chompa tejida', prefix: 'CHT',
    description: 'Chompa de punto grueso con cuello redondo. Calientita para las noches de invierno.',
    sizes: ADULT, colors: [C.beige, C.gris, C.rosado], tiers: [[1, 7000], [12, 6200]],
    photos: [ph('1517677208171-0bc6725a3e60'), ph('1556905055-8f358a7a47b2')] },

  // ── Ropa deportiva ──
  { cat: 'ropa-deportiva', slug: 'camiseta-futbol', name: 'Camiseta de fútbol sublimada', prefix: 'CFU', featured: true,
    description: 'Camiseta dry-fit sublimada con número y nombre. Diseña los colores de tu equipo.',
    sizes: [...KIDS, ...ADULT], colors: [C.negro, C.rojo, C.celeste, C.blanco], tiers: [[1, 4500], [12, 3500], [24, 3000]],
    photos: [ph('1517466787929-bc90951d0974'), ph('1579952363873-27f3bade9f55')] },
  { cat: 'ropa-deportiva', slug: 'jogger-deportivo', name: 'Jogger deportivo', prefix: 'JOG',
    description: 'Jogger de French Terry con pretina elástica, cordón y puño en tobillo.',
    sizes: ADULT, colors: [C.gris, C.negro, C.marino], tiers: [[1, 4800], [12, 4200]],
    photos: [ph('1588117305388-c2631a279f82'), ph('1506629082955-511b1aa562c8')] },
  { cat: 'ropa-deportiva', slug: 'bividi-dry-fit', name: 'Bividí dry-fit', prefix: 'BDF',
    description: 'Bividí de tela técnica que respira y seca rápido. Para correr y entrenar.',
    sizes: ADULT, colors: [C.negro, C.blanco, C.gris], tiers: [[1, 2500], [12, 2000]],
    photos: [ph('1483721310020-03333e577078')] },
  { cat: 'ropa-deportiva', slug: 'conjunto-entrenamiento', name: 'Conjunto de entrenamiento', prefix: 'CEN',
    description: 'Polo dry-fit + licra. Para gimnasio, academias de baile y equipos de vóley.',
    sizes: ['XS', ...ADULT], colors: [C.negro, C.naranja], tiers: [[1, 6000], [12, 5200]],
    photos: [ph('1571019614242-c5c5dee9f50b')] },

  // ── Uniformes ──
  { cat: 'uniformes', slug: 'polo-colegio', name: 'Polo de colegio', prefix: 'PCO', featured: true,
    description: 'Polo piqué escolar con insignia bordada. Tallas de niño a adulto, colores según institución.',
    sizes: [...KIDS, 'S', 'M'], colors: [C.verde, C.blanco, C.celeste, C.vino], tiers: [[1, 2800], [24, 2300], [100, 2000]],
    photos: [ph('1588072432836-e10032774350')] },
  { cat: 'uniformes', slug: 'camisa-de-vestir', name: 'Camisa de vestir para uniforme', prefix: 'CAV',
    description: 'Camisa manga larga en popelina antiarrugas. Para oficinas, bancos y recepción.',
    sizes: ADULT_XXL, colors: [C.celeste, C.blanco], tiers: [[1, 5500], [12, 4800], [50, 4300]],
    photos: [ph('1620012253295-c15cc3e65df4'), ph('1598032895397-b9472444bf93'), ph('1603252109303-2751441dd157')] },
  { cat: 'uniformes', slug: 'camisa-oxford', name: 'Camisa Oxford', prefix: 'COX',
    description: 'Camisa Oxford con bolsillo, ideal para bordar el logo de la empresa en el pecho.',
    sizes: ADULT_XXL, colors: [C.blanco, C.celeste, C.vino], tiers: [[1, 6000], [12, 5200]],
    photos: [ph('1602810318383-e386cc2a3ccf'), ph('1558171813-4c088753af8f')] },
  { cat: 'uniformes', slug: 'mandil-de-cocina', name: 'Mandil de cocina', prefix: 'MAN',
    description: 'Mandil de drill con bolsillo frontal y tiras regulables. Para restaurantes y cafeterías.',
    sizes: UNICA, colors: [C.negro, C.marino, C.beige], tiers: [[1, 3000], [12, 2500], [50, 2100]],
    photos: [ph('1577219491135-ce391730fb2c')] },
  { cat: 'uniformes', slug: 'chaqueta-de-chef', name: 'Chaqueta de chef', prefix: 'CHF',
    description: 'Chaqueta cruzada de drill con botones de presión. Bordamos el nombre y el logo del local.',
    sizes: ADULT_XXL, colors: [C.negro, C.blanco], tiers: [[1, 7500], [12, 6500]],
    photos: [ph('1581299894007-aaa50297cf16')] },
  { cat: 'uniformes', slug: 'camisa-franela-cuadros', name: 'Camisa franela a cuadros', prefix: 'CFC',
    description: 'Camisa de franela perchada a cuadros. Uniforme casual para tiendas y talleres.',
    sizes: ADULT, colors: [C.amarillo, C.rojo], tiers: [[1, 5000], [12, 4400]],
    photos: [ph('1607345366928-199ea26cfe3e')] },

  // ── Pantalones y shorts ──
  { cat: 'pantalones-y-shorts', slug: 'jean-clasico', name: 'Jean clásico', prefix: 'JEA',
    description: 'Jean de denim 14 oz, corte recto y cinco bolsillos. Resistente para el trabajo diario.',
    sizes: WAIST, colors: [C.azul, C.negro], tiers: [[1, 7500], [12, 6500]],
    photos: [ph('1624378439575-d8705ad7ae80'), ph('1605518216938-7c31b7b14ad0'), ph('1565084888279-aca607ecce0c')] },
  { cat: 'pantalones-y-shorts', slug: 'pantalon-drill', name: 'Pantalón drill', prefix: 'PDR',
    description: 'Pantalón de drill tipo chino. Para uniformes de trabajo y oficina.',
    sizes: WAIST, colors: [C.beige, C.marino, C.negro], tiers: [[1, 6000], [12, 5200], [50, 4700]],
    photos: [ph('1473966968600-fa801b869a1a')] },
  { cat: 'pantalones-y-shorts', slug: 'short-jean', name: 'Short jean', prefix: 'SJE', active: false,
    description: 'Short de denim con basta desflecada. (Producto descontinuado: no aparece en la web.)',
    sizes: ['26', '28', '30', '32'], colors: [C.azul], tiers: [[1, 4500]],
    photos: [ph('1591195853828-11db59a44f6b')] },

  // ── Gorras y accesorios ──
  { cat: 'gorras-y-accesorios', slug: 'gorra-drill-bordada', name: 'Gorra drill con bordado', prefix: 'GDB', featured: true,
    description: 'Gorra de drill de 6 paneles con correa metálica. Incluye bordado de logo pequeño al frente.',
    sizes: UNICA, colors: [C.beige, C.gris, C.negro, C.marino], tiers: [[1, 2500], [12, 2000], [50, 1600]],
    photos: [ph('1575428652377-a2d80e2277fc'), ph('1521369909029-2afed882baee')] },
  { cat: 'gorras-y-accesorios', slug: 'gorra-trucker', name: 'Gorra trucker', prefix: 'GTR',
    description: 'Gorra trucker con frente de espuma y malla trasera. Perfecta para sublimar o estampar.',
    sizes: UNICA, colors: [C.blanco, C.negro], tiers: [[1, 1800], [12, 1400], [100, 1100]],
    photos: [ph('1588850561407-ed78c282e89b')] },
];

export interface ServiceOptionDef { label: string; cents: number }
export interface ServiceGroupDef { name: string; selection: 'single' | 'multiple'; required: boolean; options: ServiceOptionDef[] }
export interface ServiceDef {
  cat: string;
  slug: string;
  name: string;
  description: string;
  tiers: Array<[number, number]>;
  groups: ServiceGroupDef[];
  photos: PhotoRef[];
  featured?: boolean;
  showPrice?: boolean;
}

const TAMANO_BORDADO: ServiceGroupDef = { name: 'Tamaño', selection: 'single', required: true, options: [
  { label: 'Pequeño (hasta 8 cm)', cents: 0 }, { label: 'Mediano (hasta 15 cm)', cents: 300 }, { label: 'Grande (hasta 25 cm)', cents: 700 }] };

export const SERVICES: ServiceDef[] = [
  { cat: 'bordados', slug: 'bordado-computarizado', name: 'Bordado computarizado', featured: true,
    description: 'Bordado de logos y nombres en prendas, gorras y accesorios. Digitalizamos tu logo sin costo desde 12 unidades.',
    tiers: [[1, 800], [12, 600], [50, 450]], photos: [ph('1575428652377-a2d80e2277fc'), ph('1618354691373-d851c5c3a990')],
    groups: [TAMANO_BORDADO,
      { name: 'Ubicación', selection: 'multiple', required: true, options: [{ label: 'Pecho', cents: 0 }, { label: 'Espalda', cents: 200 }, { label: 'Manga', cents: 100 }] },
      { name: 'Técnica', selection: 'single', required: false, options: [{ label: 'Plano y satinado', cents: 0 }, { label: '3D / alto relieve', cents: 400 }] }] },
  { cat: 'bordados', slug: 'bordado-de-nombres', name: 'Bordado de nombres',
    description: 'Nombre o apellido bordado en mandiles, chaquetas y uniformes escolares.',
    tiers: [[1, 500], [24, 350]], photos: [ph('1581299894007-aaa50297cf16')],
    groups: [{ name: 'Ubicación', selection: 'single', required: true, options: [{ label: 'Pecho', cents: 0 }, { label: 'Manga', cents: 0 }] }] },
  { cat: 'sublimados', slug: 'sublimado-localizado', name: 'Sublimado localizado', featured: true,
    description: 'Diseño a todo color sobre prendas de poliéster. Colores vivos que no se agrietan.',
    tiers: [[1, 1200], [12, 900]], photos: [ph('1626497764746-6dc36546b388')],
    groups: [{ name: 'Tamaño', selection: 'single', required: true, options: [{ label: 'A4', cents: 0 }, { label: 'A3', cents: 500 }] }] },
  { cat: 'sublimados', slug: 'sublimado-total', name: 'Sublimado total (full print)',
    description: 'Prenda sublimada de costura a costura. El precio depende del diseño y la cantidad.', showPrice: false,
    tiers: [[1, 3500], [12, 2800]], photos: [ph('1517466787929-bc90951d0974')], groups: [] },
  { cat: 'estampados', slug: 'estampado-textil', name: 'Estampado textil', featured: true,
    description: 'Logotipos, nombres e ilustraciones con la técnica que mejor se adapte a tu prenda.',
    tiers: [[1, 700], [12, 500], [50, 350]], photos: [ph('1564859228273-274232fdb516'), ph('1576566588028-4147f3842f27')],
    groups: [
      { name: 'Técnica', selection: 'single', required: true, options: [{ label: 'DTF textil', cents: 0 }, { label: 'Vinil textil', cents: 100 }, { label: 'Plastisol', cents: 200 }] },
      { name: 'Tamaño', selection: 'single', required: true, options: [{ label: 'Logo (hasta 10 cm)', cents: 0 }, { label: 'A4', cents: 300 }, { label: 'A3', cents: 600 }] }] },
  { cat: 'confeccion', slug: 'uniforme-deportivo', name: 'Uniforme deportivo a medida', showPrice: false,
    description: 'Confección de camiseta + short para equipos, con sublimado de número y nombre. Precio según diseño.',
    tiers: [[1, 6000], [12, 4500]], photos: [ph('1579952363873-27f3bade9f55'), ph('1571019614242-c5c5dee9f50b')], groups: [] },
  { cat: 'confeccion', slug: 'uniformes-corporativos', name: 'Uniformes corporativos',
    description: 'Confeccionamos camisas, polos y casacas con el logo de tu empresa. Asesoría en telas incluida.',
    tiers: [[12, 4500], [50, 3900]], photos: [ph('1603252109303-2751441dd157')], showPrice: false, groups: [] },
];

/** Foto de cada tela del catálogo (0003_reference_data.sql), con zoom a la textura. */
export const FABRIC_PHOTOS: Record<string, PhotoRef> = {
  'Jersey 30/1': ph('1562157873-818bc0726f68', 2),
  'Jersey 24/1': ph('1489987707025-afc232f7ea0f', 2),
  'Jersey 20/1': ph('1620799139834-6b8f844fbe61', 2.5),
  Rib: ph('1517677208171-0bc6725a3e60', 2),
  Interlock: ph('1581655353564-df123a1eb820', 1.6),
  'Piqué': ph('1586363104862-3a5e2ab60d99', 2.5),
  Franela: ph('1607345366928-199ea26cfe3e', 2.5),
  'French Terry': ph('1529374255404-311a2a4f1fd9', 2),
  Felpa: ph('1542406775-ade58c52d2e4', 2.5),
  Drill: ph('1473966968600-fa801b869a1a', 2.5),
  Denim: ph('1605518216938-7c31b7b14ad0', 2),
  'Taslan y telas técnicas': ph('1591047139829-d91aecb6caea', 2),
};
