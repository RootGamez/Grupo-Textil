import { beforeAll, describe, expect, it } from 'vitest';
import type { BusinessSettings } from '@fa/shared';
import { api, createStaff, locationId, type TestUser } from '../../test/fixtures';

describe('routes/settings', () => {
  let owner: TestUser;
  let admin: TestUser;
  let seller: TestUser;

  beforeAll(async () => {
    owner = await createStaff('owner');
    admin = await createStaff('admin');
    seller = await createStaff('seller', await locationId('pisco-comercial'));
  });

  const patch = (token: string | undefined, body: unknown) =>
    api<BusinessSettings & { error?: string }>('/settings', { token, method: 'PATCH', body });

  it('GET exige sesión y lo leen todos los roles; el default es 20 % (2000 bp)', async () => {
    expect((await api('/settings')).status).toBe(401);
    for (const user of [owner, admin, seller]) {
      const res = await api<BusinessSettings>('/settings', { token: user.token });
      expect(res.status).toBe(200);
      expect(res.body.maxSellerDiscountBp).toBe(2000);
    }
  });

  it('PATCH solo el owner: admin y seller reciben 403 y el valor no cambia', async () => {
    expect((await patch(undefined, { maxSellerDiscountBp: 500 })).status).toBe(401);
    expect((await patch(admin.token, { maxSellerDiscountBp: 500 })).status).toBe(403);
    expect((await patch(seller.token, { maxSellerDiscountBp: 500 })).status).toBe(403);
    expect((await api<BusinessSettings>('/settings', { token: owner.token })).body.maxSellerDiscountBp).toBe(2000);
  });

  it('el owner cambia el tope y todos los roles lo ven; valida rango, entero y cuerpo vacío', async () => {
    const updated = await patch(owner.token, { maxSellerDiscountBp: 1250 });
    expect(updated.status).toBe(200);
    expect(updated.body.maxSellerDiscountBp).toBe(1250);
    expect((await api<BusinessSettings>('/settings', { token: seller.token })).body.maxSellerDiscountBp).toBe(1250);

    for (const bad of [{ maxSellerDiscountBp: -1 }, { maxSellerDiscountBp: 10_001 }, { maxSellerDiscountBp: 12.5 }, { maxSellerDiscountBp: '10' }, {}]) {
      expect((await patch(owner.token, bad)).status).toBe(400);
    }
    expect((await patch(owner.token, { maxSellerDiscountBp: 0 })).status).toBe(200);
    expect((await patch(owner.token, { maxSellerDiscountBp: 10_000 })).status).toBe(200);
    await patch(owner.token, { maxSellerDiscountBp: 2000 });
  });
});
