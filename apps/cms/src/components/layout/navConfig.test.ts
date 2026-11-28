import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NAV_GROUPS, activeItem, bottomNavItems, filterNavGroups, isItemActive } from './navConfig';

const routesFor = (role: 'owner' | 'admin' | 'seller') =>
  filterNavGroups(NAV_GROUPS, role).flatMap((group) => group.items.map((item) => item.to));

describe('filtrado por rol', () => {
  it('el vendedor solo ve POS, pedidos, caja, hoy, stock y su perfil', () => {
    assert.deepEqual(routesFor('seller'), ['/pos', '/pedidos', '/caja', '/hoy', '/inventario', '/ajustes/perfil']);
  });

  it('admin ve todo menos Usuarios', () => {
    const admin = routesFor('admin');
    assert.ok(admin.includes('/catalogo/productos'));
    assert.ok(admin.includes('/reportes'));
    assert.ok(admin.includes('/ajustes/puestos'));
    assert.ok(!admin.includes('/ajustes/usuarios'));
  });

  it('owner ve todo, incluido Usuarios', () => {
    assert.ok(routesFor('owner').includes('/ajustes/usuarios'));
    assert.equal(routesFor('owner').length, NAV_GROUPS.flatMap((g) => g.items).length);
  });

  it('sin rol no muestra nada y no muta la config', () => {
    const before = NAV_GROUPS.flatMap((g) => g.items).length;
    assert.deepEqual(filterNavGroups(NAV_GROUPS, undefined), []);
    assert.equal(NAV_GROUPS.flatMap((g) => g.items).length, before);
  });
});

describe('barra inferior', () => {
  it('el vendedor tiene 5 accesos en orden', () => {
    assert.deepEqual(
      bottomNavItems(NAV_GROUPS, 'seller').map((i) => i.to),
      ['/pos', '/pedidos', '/caja', '/hoy', '/inventario'],
    );
  });

  it('admin no ve accesos que su rol no tiene', () => {
    assert.deepEqual(
      bottomNavItems(NAV_GROUPS, 'admin').map((i) => i.to),
      ['/', '/pos', '/pedidos', '/inventario'],
    );
  });
});

describe('ítem activo', () => {
  it('prefiere la coincidencia más específica', () => {
    assert.equal(activeItem(NAV_GROUPS, '/gastos/categorias')?.to, '/gastos/categorias');
    assert.equal(activeItem(NAV_GROUPS, '/gastos')?.to, '/gastos');
  });

  it('resuelve subrutas al ítem padre', () => {
    assert.equal(activeItem(NAV_GROUPS, '/pedidos/45')?.to, '/pedidos');
    assert.equal(activeItem(NAV_GROUPS, '/catalogo/productos/nuevo')?.to, '/catalogo/productos');
  });

  it('la raíz solo coincide con "/" y las rutas desconocidas con nada', () => {
    assert.equal(activeItem(NAV_GROUPS, '/')?.to, '/');
    assert.equal(activeItem(NAV_GROUPS, '/no-existe'), null);
    assert.equal(activeItem(NAV_GROUPS, '/pedidosxyz'), null);
  });

  it('isItemActive respeta end', () => {
    const home = NAV_GROUPS[0]!.items[0]!;
    assert.equal(isItemActive(home, '/pos'), false);
  });
});

describe('integridad de la config', () => {
  it('no repite rutas', () => {
    const tos = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.to));
    assert.equal(new Set(tos).size, tos.length);
  });
});
