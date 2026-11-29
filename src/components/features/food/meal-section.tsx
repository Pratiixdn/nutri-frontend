import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { mealLabel, type FoodEntry, type MealType } from "@/lib/api/schemas";
import { sumTotals } from "@/lib/nutrition";

const r = (n: number) => Math.round(n).toLocaleString();

export const portionLabel = (e: { quantity: number; servingUnit: string; weightG: number | null }) =>
  `${e.quantity} ${e.servingUnit}${e.weightG ? ` · ${Math.round(e.weightG)} g` : ""}`;

interface Props {
  mealType: MealType;
  entries: FoodEntry[];
  onAdd?: (meal: MealType) => void;
  onEdit?: (entry: FoodEntry) => void;
  onDelete?: (entry: FoodEntry) => void;
}

/** One meal's food items with totals. Read-only unless handlers are passed. */
export function MealSection({ mealType, entries, onAdd, onEdit, onDelete }: Props) {
  const total = sumTotals(entries);
  const label = mealLabel[mealType];
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h3 className="font-medium">{label}</h3>
          <p className="tabular truncate text-sm text-muted-foreground">
            {r(total.calories)} kcal · P {r(total.proteinG)} · C {r(total.carbsG)} · F {r(total.fatG)} g
          </p>
        </div>
        {onAdd && (
          <Button variant="outline" size="sm" onClick={() => onAdd(mealType)} aria-label={`Add food to ${label}`}>
            <Plus /> Add
          </Button>
        )}
      </div>
      {entries.length > 0 ? (
        <ul className="divide-y border-t">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{e.name}</p>
                <p className="tabular truncate text-xs text-muted-foreground">
                  {portionLabel(e)} · P {r(e.proteinG)} C {r(e.carbsG)} F {r(e.fatG)}
                </p>
              </div>
              <span className="tabular text-sm font-medium">{r(e.calories)} kcal</span>
              {onEdit && (
                <Button variant="ghost" size="icon" className="size-8" onClick={() => onEdit(e)} aria-label={`Edit ${e.name}`}>
                  <Pencil />
                </Button>
              )}
              {onDelete && (
                <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" onClick={() => onDelete(e)} aria-label={`Delete ${e.name}`}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground">Nothing logged yet.</p>
      )}
    </Card>
  );
}
