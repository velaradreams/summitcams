export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0b0d10",
        color: "#f4f6f9",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        textAlign: "center",
        gap: 14,
      }}
    >
      <div style={{ fontSize: 13, color: "#8d96a5", fontFamily: "var(--font-mono), monospace" }}>404</div>
      <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", margin: 0 }}>
        Page not found
      </h1>
      <p style={{ fontSize: 14, color: "#8d96a5", margin: 0, maxWidth: 320 }}>
        That URL doesn&apos;t exist on SummitCams.
      </p>
      <a
        href="/"
        style={{
          marginTop: 6,
          padding: "10px 18px",
          borderRadius: 999,
          background: "#f4f6f9",
          color: "#0b0d10",
          fontSize: 13,
          fontWeight: 600,
          textDecoration: "none",
        }}
      >
        Back to live snow stakes
      </a>
    </main>
  );
}
