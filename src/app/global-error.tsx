"use client";

// Last-resort boundary for root layout failures. Must render its own <html>.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
          <p style={{ color: "#666" }}>The app hit an unexpected error.</p>
          <button onClick={reset} style={{ marginTop: 12, padding: "10px 16px", borderRadius: 8, border: "1px solid #ccc", background: "#fff" }}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
