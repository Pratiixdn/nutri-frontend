"use client";

import { useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { FoodScanner } from "@/components/features/scanner/food-scanner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/states";
import { useCreateEntries, useParseFood } from "@/lib/api/hooks";
import { mealLabel, type FoodEntryInput, type FoodSearchItem, type MealType } from "@/lib/api/schemas";
import { FoodForm, toEntryInput } from "./food-form";
import { FoodSearchPicker } from "./food-search-picker";
import { RecognizedItemsEditor } from "./recognized-items-editor";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  defaultMeal: MealType;
}

function AddFoodBody({ date, defaultMeal, close }: { date: string; defaultMeal: MealType; close: () => void }) {
  const create = useCreateEntries();
  const parse = useParseFood();
  const [picked, setPicked] = useState<FoodSearchItem | null>(null);
  const [text, setText] = useState("");

  const save = async (entries: FoodEntryInput[], meal: MealType = defaultMeal) => {
    try {
      await create.mutateAsync(entries);
    } catch {
      return; // error toast already shown; keep the form so nothing typed is lost
    }
    toast.success(`Added to ${mealLabel[meal]}.`);
    close();
  };

  return (
    <Tabs defaultValue="search">
      <TabsList>
        <TabsTrigger value="search">Search</TabsTrigger>
        <TabsTrigger value="describe">Describe</TabsTrigger>
        <TabsTrigger value="photo">Photo</TabsTrigger>
        <TabsTrigger value="quick">Quick</TabsTrigger>
      </TabsList>

      <TabsContent value="search">
        {picked ? (
          <div className="space-y-4">
            <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>
              <ArrowLeft /> Back to results
            </Button>
            <FoodForm
              mode="full"
              scaleWithQuantity
              submitLabel="Add to diary"
              pending={create.isPending}
              initial={{
                name: picked.name,
                quantity: 1,
                servingUnit: picked.servingUnit,
                weightG: picked.servingWeightG,
                calories: picked.calories,
                proteinG: picked.proteinG,
                carbsG: picked.carbsG,
                fatG: picked.fatG,
                mealType: defaultMeal,
              }}
              onSubmit={(v) => save([toEntryInput(v, date, "search")], v.mealType)}
            />
          </div>
        ) : (
          <FoodSearchPicker onSelect={setPicked} autoFocus />
        )}
      </TabsContent>

      <TabsContent value="describe">
        {parse.data ? (
          <RecognizedItemsEditor
            initialItems={parse.data.items}
            notes={parse.data.notes}
            source="text"
            date={date}
            defaultMeal={defaultMeal}
            saving={create.isPending}
            onSave={(entries) => save(entries, entries[0]?.mealType)}
            onDiscard={() => parse.reset()}
            discardLabel="Start over"
          />
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim().length >= 3) parse.mutate(text.trim());
            }}
          >
            <Field label="What did you eat?" htmlFor="describe" hint="Include amounts if you know them. We estimate the rest and you can correct it.">
              <Textarea id="describe" value={text} onChange={(e) => setText(e.target.value)} placeholder="2 scrambled eggs, a slice of toast with butter and a flat white" maxLength={500} />
            </Field>
            {parse.isError && <ErrorState error={parse.error} onRetry={() => parse.mutate(text.trim())} className="rounded-xl border py-6" />}
            <Button type="submit" size="lg" className="w-full" loading={parse.isPending} disabled={text.trim().length < 3}>
              <Sparkles /> Estimate nutrition
            </Button>
          </form>
        )}
      </TabsContent>

      <TabsContent value="photo">
        <FoodScanner date={date} defaultMeal={defaultMeal} onDone={close} />
      </TabsContent>

      <TabsContent value="quick">
        <FoodForm
          mode="quick"
          submitLabel="Add calories"
          pending={create.isPending}
          initial={{ mealType: defaultMeal }}
          onSubmit={(v) => save([toEntryInput(v, date, "quick")], v.mealType)}
        />
      </TabsContent>
    </Tabs>
  );
}

export function AddFoodDialog({ open, onOpenChange, date, defaultMeal }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add food</DialogTitle>
          <DialogDescription>Logging to {mealLabel[defaultMeal]}. Pick how you want to add it.</DialogDescription>
        </DialogHeader>
        {/* Rendered only while open, so every opening starts from a clean state. */}
        <AddFoodBody date={date} defaultMeal={defaultMeal} close={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
