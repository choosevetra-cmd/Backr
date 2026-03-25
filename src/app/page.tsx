export default function HomePage() {
  const gold = "#f5a623";
  const deepBlue = "#1a2744";
  const white = "#ffffff";
  const lightGold = "#fff8ee";

  return (
    <div style={{ fontFamily: "'Segoe UI', Roboto, sans-serif", color: deepBlue, background: white }}>
      {/* Nav */}
      <nav
        style={{
          background: deepBlue,
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: "64px",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <span style={{ color: gold, fontWeight: 800, fontSize: "1.5rem", letterSpacing: "-0.5px" }}>
          Backr
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <a
            href="/campaigns"
            style={{ color: white, textDecoration: "none", fontSize: "0.95rem", opacity: 0.85 }}
          >
            Browse Campaigns
          </a>
          <a
            href="/campaigns/new"
            style={{
              background: gold,
              color: deepBlue,
              padding: "8px 20px",
              borderRadius: "999px",
              fontWeight: 700,
              fontSize: "0.9rem",
              textDecoration: "none",
            }}
          >
            Start a Campaign
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section
        style={{
          background: deepBlue,
          color: white,
          textAlign: "center",
          padding: "96px 24px 80px",
        }}
      >
        <h1
          style={{
            fontSize: "clamp(2.4rem, 6vw, 4rem)",
            fontWeight: 900,
            lineHeight: 1.1,
            marginBottom: "20px",
            letterSpacing: "-1px",
          }}
        >
          Get seen.{" "}
          <span style={{ color: gold }}>Get backed.</span>
        </h1>
        <p
          style={{
            fontSize: "clamp(1rem, 2.5vw, 1.25rem)",
            opacity: 0.8,
            maxWidth: "560px",
            margin: "0 auto 40px",
            lineHeight: 1.6,
          }}
        >
          Transparent crowdfunding built for African creators. Every naira tracked,
          every backer informed, every dream funded.
        </p>
        <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
          <a
            href="/campaigns/new"
            style={{
              background: gold,
              color: deepBlue,
              padding: "14px 32px",
              borderRadius: "999px",
              fontWeight: 700,
              fontSize: "1rem",
              textDecoration: "none",
            }}
          >
            Start a Campaign
          </a>
          <a
            href="/campaigns"
            style={{
              border: `2px solid ${white}`,
              color: white,
              padding: "14px 32px",
              borderRadius: "999px",
              fontWeight: 600,
              fontSize: "1rem",
              textDecoration: "none",
            }}
          >
            Explore Campaigns
          </a>
        </div>
      </section>

      {/* Features */}
      <section style={{ padding: "80px 24px", background: lightGold }}>
        <h2
          style={{
            textAlign: "center",
            fontSize: "clamp(1.5rem, 4vw, 2.2rem)",
            fontWeight: 800,
            marginBottom: "48px",
          }}
        >
          Everything you need to run a trusted campaign
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "24px",
            maxWidth: "1000px",
            margin: "0 auto",
          }}
        >
          {[
            {
              icon: "🔒",
              title: "Project Wallets",
              desc: "Every campaign has its own wallet. Backers see exactly where funds go.",
            },
            {
              icon: "📊",
              title: "Spending Log",
              desc: "Log expenses publicly. Build trust with every transaction.",
            },
            {
              icon: "🚀",
              title: "Backr Boost",
              desc: "Pay to promote your campaign and reach more backers.",
            },
            {
              icon: "📧",
              title: "Email Marketing",
              desc: "Message your backers directly with built-in email tools.",
            },
          ].map((f) => (
            <div
              key={f.title}
              style={{
                background: white,
                borderRadius: "16px",
                padding: "32px 24px",
                boxShadow: "0 2px 12px rgba(26,39,68,0.07)",
              }}
            >
              <div style={{ fontSize: "2rem", marginBottom: "12px" }}>{f.icon}</div>
              <h3 style={{ fontWeight: 700, fontSize: "1.1rem", marginBottom: "8px" }}>
                {f.title}
              </h3>
              <p style={{ color: "#555", lineHeight: 1.6, fontSize: "0.95rem" }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section style={{ padding: "80px 24px", background: white }}>
        <h2
          style={{
            textAlign: "center",
            fontSize: "clamp(1.5rem, 4vw, 2.2rem)",
            fontWeight: 800,
            marginBottom: "48px",
          }}
        >
          How it works
        </h2>
        <div
          style={{
            display: "flex",
            gap: "32px",
            justifyContent: "center",
            flexWrap: "wrap",
            maxWidth: "800px",
            margin: "0 auto",
          }}
        >
          {[
            { step: "1", label: "Create your campaign" },
            { step: "2", label: "Share with your community" },
            { step: "3", label: "Get backed" },
          ].map((s) => (
            <div
              key={s.step}
              style={{ textAlign: "center", flex: "1 1 180px", maxWidth: "220px" }}
            >
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "50%",
                  background: gold,
                  color: deepBlue,
                  fontWeight: 900,
                  fontSize: "1.4rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                }}
              >
                {s.step}
              </div>
              <p style={{ fontWeight: 600, fontSize: "1rem" }}>{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Creator types */}
      <section style={{ padding: "64px 24px", background: deepBlue }}>
        <h2
          style={{
            textAlign: "center",
            color: white,
            fontSize: "clamp(1.3rem, 3.5vw, 2rem)",
            fontWeight: 800,
            marginBottom: "40px",
          }}
        >
          Built for every kind of creator
        </h2>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "16px",
            justifyContent: "center",
            maxWidth: "720px",
            margin: "0 auto",
          }}
        >
          {[
            { label: "Musicians", icon: "🎵" },
            { label: "Filmmakers", icon: "🎬" },
            { label: "Visual Artists", icon: "🎨" },
            { label: "Writers", icon: "✍️" },
            { label: "Podcasters", icon: "🎙️" },
            { label: "Community Creators", icon: "🌍" },
          ].map((c) => (
            <div
              key={c.label}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: `1px solid rgba(245,166,35,0.3)`,
                borderRadius: "999px",
                padding: "10px 22px",
                color: white,
                fontSize: "0.95rem",
                fontWeight: 500,
              }}
            >
              {c.icon} {c.label}
            </div>
          ))}
        </div>
      </section>

      {/* CTA Banner */}
      <section
        style={{
          background: gold,
          textAlign: "center",
          padding: "72px 24px",
        }}
      >
        <h2
          style={{
            fontSize: "clamp(1.8rem, 5vw, 3rem)",
            fontWeight: 900,
            color: deepBlue,
            marginBottom: "24px",
          }}
        >
          Ready to get backed?
        </h2>
        <a
          href="/campaigns/new"
          style={{
            background: deepBlue,
            color: white,
            padding: "16px 40px",
            borderRadius: "999px",
            fontWeight: 700,
            fontSize: "1.05rem",
            textDecoration: "none",
            display: "inline-block",
          }}
        >
          Start Your Campaign
        </a>
      </section>

      {/* Footer */}
      <footer
        style={{
          background: deepBlue,
          color: "rgba(255,255,255,0.5)",
          textAlign: "center",
          padding: "24px",
          fontSize: "0.875rem",
        }}
      >
        © 2025 Backr. Built for African creators.
      </footer>
    </div>
  );
}
