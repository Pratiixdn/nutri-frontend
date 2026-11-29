"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Notice } from "@/components/features/auth/auth-card";
import { RecognizedItemsEditor } from "@/components/features/food/recognized-items-editor";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ErrorState } from "@/components/shared/states";
import { useCreateEntries, useScanFood } from "@/lib/api/hooks";
import type { FoodEntryInput, MealType } from "@/lib/api/schemas";
import { prepareImage } from "@/lib/image";

interface Props {
  date: string;
  defaultMeal: MealType;
  onDone?: () => void;
}

export function FoodScanner({ date, defaultMeal, onDone }: Props) {
  const scan = useScanFood();
  const create = useCreateEntries();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [pickError, setPickError] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const choose = async (picked: File | undefined) => {
    if (!picked) return;
    setPickError(null);
    scan.reset();
    try {
      const prepared = await prepareImage(picked);
      setFile(prepared);
      setPreview(URL.createObjectURL(prepared));
      setProgress(0);
    } catch (e) {
      setPickError(e instanceof Error ? e.message : "Couldn't open that image.");
    }
  };

  const reset = () => {
    scan.reset();
    setFile(null);
    setPreview(null);
    setProgress(0);
  };

  const analyze = () => {
    if (!file) return;
    setProgress(0);
    scan.mutate({ file, onProgress: setProgress });
  };

  const save = async (entries: FoodEntryInput[]) => {
    try {
      await create.mutateAsync(entries);
    } catch {
      return; // error toast already shown; keep the reviewed items on screen
    }
    toast.success(`Added ${entries.length} ${entries.length === 1 ? "item" : "items"} to your diary.`);
    reset();
    onDone?.();
  };

  const inputProps = (ref: React.RefObject<HTMLInputElement | null>, capture?: "environment") => ({
    ref,
    type: "file" as const,
    accept: "image/*",
    capture,
    className: "sr-only",
    tabIndex: -1,
    "aria-hidden": true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      void choose(e.target.files?.[0]);
      e.target.value = ""; // allow re-picking the same file
    },
  });

  return (
    <div className="space-y-4">
      <input {...inputProps(cameraRef, "environment")} />
      <input {...inputProps(galleryRef)} />

      {scan.data ? (
        <>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element -- local blob URL, nothing to optimize
            <img src={preview} alt="Your meal" className="h-40 w-full rounded-xl border object-cover" />
          )}
          <RecognizedItemsEditor
            initialItems={scan.data.items}
            notes={scan.data.notes}
            source="scan"
            date={date}
            defaultMeal={defaultMeal}
            saving={create.isPending}
            onSave={save}
            onDiscard={reset}
            discardLabel="Discard and start over"
          />
        </>
      ) : !file ? (
        <div className="rounded-2xl border-2 border-dashed p-8 text-center">
          <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
            <Camera className="size-6" aria-hidden />
          </div>
          <p className="font-medium">Snap or upload a photo of your meal</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">Good light and a top-down view work best. You will be able to correct everything before saving.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button onClick={() => cameraRef.current?.click()}>
              <Camera /> Take photo
            </Button>
            <Button variant="outline" onClick={() => galleryRef.current?.click()}>
              <ImagePlus /> Choose from gallery
            </Button>
          </div>
          {pickError && (
            <div className="mt-4 text-left">
              <Notice tone="error">{pickError}</Notice>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl border">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element -- local blob URL, nothing to optimize
              <img src={preview} alt="Selected meal preview" className="max-h-80 w-full object-cover" />
            )}
            {!scan.isPending && (
              <Button variant="secondary" size="icon" className="absolute right-2 top-2 size-8" onClick={reset} aria-label="Remove photo">
                <X />
              </Button>
            )}
          </div>

          {scan.isPending ? (
            <div role="status" aria-live="polite" className="space-y-2 rounded-xl border p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {progress < 100 ? `Uploading ${progress}%` : "Analyzing your meal…"}
              </div>
              <Progress value={progress} max={100} label="Upload progress" />
              {progress >= 100 && <p className="text-sm text-muted-foreground">This can take up to a minute.</p>}
            </div>
          ) : scan.isError ? (
            <ErrorState error={scan.error} onRetry={analyze} className="rounded-xl border" />
          ) : (
            <Button size="lg" className="w-full" onClick={analyze}>
              Analyze meal
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
