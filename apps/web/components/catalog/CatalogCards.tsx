import { formatPEN, productPath, servicePath, type ProductCard, type ServiceCard } from "@fa/shared";
import { Cosido } from "@/components/fabric/Cosido";
import { ItemVisual } from "@/components/catalog/ItemVisual";

const PRICE_TBD = "Precio a confirmar";

function PriceLine({ retail, from }: { retail: number | null; from: number | null }) {
  if (retail === null && from === null) return <span className="cat-price cat-price-tbd">{PRICE_TBD}</span>;
  if (retail !== null && from !== null && from < retail) {
    return (
      <span className="cat-price">
        <b>{formatPEN(retail)}</b> <span>por menor</span>
        <small>Desde {formatPEN(from)} por mayor</small>
      </span>
    );
  }
  const single = retail ?? from ?? 0;
  return (
    <span className="cat-price">
      <b>{formatPEN(single)}</b> <span>c/u aprox.</span>
    </span>
  );
}

interface ProductCardViewProps {
  product: ProductCard;
  categoryName: string;
}

export function ProductCardView({ product, categoryName }: ProductCardViewProps) {
  return (
    <Cosido as="li" className="cat-card" thread="hilo-navy">
      <a href={`${productPath(product.slug)}/`} className="cat-card-link">
        <ItemVisual imageKey={product.coverImageKey} alt="" categoryId={product.categoryId} />
        <span className="cat-card-body">
          <small className="cat-kicker">{categoryName}</small>
          <span className="cat-card-name">{product.name}</span>
          <PriceLine retail={product.retailPriceCents} from={product.fromPriceCents} />
        </span>
      </a>
    </Cosido>
  );
}

interface ServiceCardViewProps {
  service: ServiceCard;
  categoryName: string;
}

export function ServiceCardView({ service, categoryName }: ServiceCardViewProps) {
  return (
    <Cosido as="li" className="cat-card" thread="hilo-navy">
      <a href={`${servicePath(service.slug)}/`} className="cat-card-link">
        <ItemVisual imageKey={service.coverImageKey} alt="" categoryId={service.categoryId} />
        <span className="cat-card-body">
          <small className="cat-kicker">{categoryName}</small>
          <span className="cat-card-name">{service.name}</span>
          {service.fromPriceCents === null ? (
            <span className="cat-price cat-price-tbd">{PRICE_TBD}</span>
          ) : (
            <span className="cat-price">
              <span>Desde</span> <b>{formatPEN(service.fromPriceCents)}</b>
            </span>
          )}
        </span>
      </a>
    </Cosido>
  );
}
