"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { useChatHistory, useClearChat, useSendChat } from "@/lib/api/hooks";
import { errorMessage } from "@/lib/api/client";
import { formatTimeInZone } from "@/lib/time";
import { useToday, useTimeZone } from "@/hooks/use-today";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["What should I eat for dinner to hit my protein target?", "Am I on track this week?", "Suggest a high-protein snack under 200 kcal.", "How can I eat out and stay on plan?"];

export function AssistantView() {
  const tz = useTimeZone();
  const { today } = useToday();
  const history = useChatHistory();
  const send = useSendChat();
  const clear = useClearChat();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messages = history.data?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, send.isPending]);

  const submit = (message: string) => {
    const m = message.trim();
    if (!m || send.isPending) return;
    setPending(m);
    setText("");
    send.mutate({ message: m, date: today }, { onSuccess: () => setPending(null) });
  };

  const failed = send.isError && pending !== null;

  return (
    <div className="mx-auto flex h-[calc(100dvh-9rem)] max-w-3xl flex-col md:h-[calc(100dvh-5rem)]">
      <PageHeader
        title="AI assistant"
        description="Ask about food, your targets and your progress."
        actions={
          messages.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              loading={clear.isPending}
              onClick={() => {
                if (window.confirm("Clear the whole conversation? This can't be undone.")) clear.mutate(undefined, { onSuccess: () => toast.success("Chat cleared.") });
              }}
            >
              {!clear.isPending && <Trash2 />} Clear chat
            </Button>
          ) : undefined
        }
      />

      <div className="flex-1 space-y-4 overflow-y-auto rounded-xl border bg-card p-4" role="log" aria-live="polite" aria-label="Conversation">
        {history.isPending ? (
          <div className="space-y-3" aria-busy>
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="ml-auto h-10 w-1/2" />
          </div>
        ) : history.isError ? (
          <ErrorState error={history.error} onRetry={() => history.refetch()} />
        ) : messages.length === 0 && !pending ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
                <Sparkles className="size-6" aria-hidden />
              </div>
              <p className="font-medium">Ask me anything about your nutrition</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">General guidance only. It is not medical advice.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <Button key={s} variant="outline" size="sm" className="h-auto whitespace-normal py-2 text-left" onClick={() => submit(s)}>
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <div key={m.id} className={cn("flex", m.role === "user" && "justify-end")}>
                <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5", m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted")}>
                  <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
                  <p className={cn("mt-1 text-[11px]", m.role === "user" ? "text-primary-foreground/70" : "text-muted-foreground")}>{formatTimeInZone(m.createdAt, tz)}</p>
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex justify-end">
                <div className={cn("max-w-[85%] rounded-2xl bg-primary px-4 py-2.5 text-primary-foreground", failed && "opacity-60")}>
                  <p className="whitespace-pre-wrap break-words text-sm">{pending}</p>
                </div>
              </div>
            )}
            {send.isPending && (
              <div className="flex" role="status" aria-label="Assistant is typing">
                <div className="flex items-center gap-1 rounded-2xl bg-muted px-4 py-3">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 150}ms` }} />
                  ))}
                </div>
              </div>
            )}
            {failed && (
              <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                <p>{errorMessage(send.error)}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => submit(pending)}>
                    Retry
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setText(pending); setPending(null); send.reset(); }}>
                    Edit message
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <Textarea
          aria-label="Message"
          rows={1}
          maxLength={2000}
          value={text}
          placeholder="Ask a question…"
          className="max-h-32 min-h-11 resize-none"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(text);
            }
          }}
        />
        <Button type="submit" size="icon" className="size-11 shrink-0" disabled={!text.trim() || send.isPending} aria-label="Send">
          {send.isPending ? <Loader2 className="animate-spin" /> : <Send />}
        </Button>
      </form>
    </div>
  );
}
