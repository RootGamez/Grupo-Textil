import { Card, CardContent } from '../ui/card';
import { NumberField } from '../ui/NumberField';

interface SimplePriceSectionProps {
  categoryName: string;
  price: number | null;
  onPriceChange: (price: number | null) => void;
}

/** Precio de un ítem de categoría SIN tamaños (BLUEPRINT §4.2): precio único. */
export function SimplePriceSection({ categoryName, price, onPriceChange }: SimplePriceSectionProps) {
  return (
    <Card>
      <CardContent className="gap-4 pt-5">
        <NumberField
          label="Precio"
          required
          min={0.01}
          value={price}
          onValueChange={onPriceChange}
          prefix="S/"
          placeholder="0.00"
          hint={`Los ítems de «${categoryName}» tienen precio propio único.`}
        />
      </CardContent>
    </Card>
  );
}
