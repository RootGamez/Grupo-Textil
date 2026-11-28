import { beforeAll, describe, expect, it } from 'vitest';
import type { ProductDetail, ProductMedia } from '@fa/shared';
import { api, createStaff, FakeBucket, seedProduct, upload, type TestUser } from '../../test/fixtures';

describe('media (R2) de productos y servicio público', () => {
  let admin: TestUser;
  let seller: TestUser;
  let bucket: FakeBucket;

  beforeAll(async () => {
    admin = await createStaff('admin');
    seller = await createStaff('seller', 1);
    bucket = new FakeBucket();
  });

  it('sube una imagen bajo products/{id}/, la agrega al final y la expone como portada', async () => {
    const product = await seedProduct();
    const first = await upload(`/products/${product.id}/media`, admin.token, bucket, { name: 'a.png', type: 'image/png' });
    const second = await upload(`/products/${product.id}/media`, admin.token, bucket, { name: 'b.mp4', type: 'video/mp4' });
    expect(first.status).toBe(201);
    const a = first.body as ProductMedia;
    const b = second.body as ProductMedia;
    expect(a.r2Key).toMatch(new RegExp(`^products/${product.id}/[0-9a-f-]+\\.png$`));
    expect([a.displayOrder, b.displayOrder, b.type]).toEqual([0, 1, 'video']);
    expect(bucket.objects.has(a.r2Key)).toBe(true);

    const detail = await api<ProductDetail>(`/products/${product.id}`, { token: admin.token });
    expect(detail.body.media.map((m) => m.id)).toEqual([a.id, b.id]);
  });

  it('rechaza tipos no permitidos (SVG), archivos enormes, falta de archivo y roles sin permiso', async () => {
    const product = await seedProduct();
    const path = `/products/${product.id}/media`;
    expect((await upload(path, admin.token, bucket, { name: 'x.svg', type: 'image/svg+xml' })).status).toBe(400);
    expect((await upload(path, admin.token, bucket, { name: 'big.png', type: 'image/png', bytes: 16 * 1024 * 1024 })).status).toBe(400);
    expect((await api(path, { token: admin.token, method: 'POST', body: {} })).status).toBe(400);
    expect((await upload(path, seller.token, bucket, { name: 'a.png', type: 'image/png' })).status).toBe(403);
    expect((await upload('/products/99999/media', admin.token, bucket, { name: 'a.png', type: 'image/png' })).status).toBe(404);
  });

  it('reordena y borra (fila D1 y objeto R2)', async () => {
    const product = await seedProduct();
    const uploaded = (await upload(`/products/${product.id}/media`, admin.token, bucket, { name: 'a.webp', type: 'image/webp' })).body as ProductMedia;
    const moved = await api<ProductMedia>(`/product-media/${uploaded.id}`, { token: admin.token, method: 'PATCH', body: { displayOrder: 5 } });
    expect(moved.body).toMatchObject({ id: uploaded.id, productId: product.id, displayOrder: 5 });
    expect((await api(`/product-media/${uploaded.id}`, { token: admin.token, method: 'DELETE', media: bucket })).status).toBe(204);
    expect(bucket.objects.has(uploaded.r2Key)).toBe(false);
    expect((await api(`/product-media/${uploaded.id}`, { token: admin.token, method: 'DELETE' })).status).toBe(404);
  });

  it('GET /media/* sirve solo claves de prefijo público, sin sesión', async () => {
    const product = await seedProduct();
    const uploaded = (await upload(`/products/${product.id}/media`, admin.token, bucket, { name: 'a.png', type: 'image/png' })).body as ProductMedia;
    const ok = await api(`/media/${uploaded.r2Key}`, { media: bucket });
    expect(ok.status).toBe(200);
    bucket.objects.set('private/secret.txt', { body: new ArrayBuffer(1), contentType: 'text/plain' });
    expect((await api('/media/private/secret.txt', { media: bucket })).status).toBe(404);
    expect((await api('/media/products/../private/secret.txt', { media: bucket })).status).toBe(404);
    expect((await api('/media/products/1/no-existe.png', { media: bucket })).status).toBe(404);
  });
});
