import { LogoMark } from "@/components/layout/logo"

const HIGHLIGHTS = [
  { index: "01", title: "Write without friction", copy: "A focused editor with rich formatting and quiet autosave." },
  { index: "02", title: "Share with intent", copy: "Invite teammates as viewers or editors — permissions are enforced on the server." },
  { index: "03", title: "Bring what you have", copy: "Import Markdown, plain text, or Word files as editable documents." },
]

export function LoginStage() {
  return (
    <aside className="relative hidden overflow-hidden bg-stage text-stage-foreground lg:flex lg:w-[47%] lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "radial-gradient(var(--stage-foreground) 0.8px, transparent 0.8px)",
          backgroundSize: "22px 22px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-32 size-[28rem] rounded-full opacity-25 blur-3xl"
        style={{ background: "var(--stage-accent)" }}
      />

      <div className="relative flex items-center gap-2.5">
        <LogoMark tone="stage" />
        <span className="font-display text-[1.9rem] leading-none tracking-[-0.02em]">Draftly</span>
      </div>

      <div className="relative flex max-w-xl flex-col gap-7 py-12">
        <p className="text-[0.7rem] font-semibold tracking-[0.18em] text-stage-muted uppercase">
          Your workspace for ideas and documents
        </p>
        <h1 className="font-display text-[clamp(2.75rem,4.6vw,4.1rem)] leading-[1.02] tracking-[-0.025em] text-balance">
          A quiet place to <em className="text-stage-accent not-italic">write</em> things down.
        </h1>
        <p className="max-w-md text-[0.975rem] leading-relaxed text-stage-muted">
          Draftly keeps the page in front of you and the clutter out of the way — so a rough
          thought can become a shared plan without changing tools.
        </p>

        <div className="relative mt-4 hidden max-w-sm xl:block" aria-hidden="true">
          <div className="h-44 rotate-[-3deg] rounded-xl border border-stage-border bg-stage-foreground/[0.06] p-5 backdrop-blur-[1px]">
            <div className="h-1.5 w-16 rounded-full bg-stage-accent/80" />
            <div className="mt-4 h-2 w-3/4 rounded-full bg-stage-foreground/30" />
            <div className="mt-2.5 h-2 w-full rounded-full bg-stage-foreground/15" />
            <div className="mt-2.5 h-2 w-5/6 rounded-full bg-stage-foreground/15" />
            <div className="mt-5 h-2 w-1/2 rounded-full bg-stage-foreground/20" />
          </div>
          <div className="absolute -right-10 -bottom-8 h-32 w-52 rotate-[4deg] rounded-xl border border-stage-border bg-stage p-4 shadow-2xl">
            <p className="font-display text-lg leading-snug text-stage-foreground">
              “Tighten the bets, then pressure-test the sequencing.”
            </p>
            <p className="mt-3 text-[0.65rem] tracking-[0.14em] text-stage-muted uppercase">
              Q3 Product Strategy · saved
            </p>
          </div>
        </div>
      </div>

      <ul className="relative grid gap-5 border-t border-stage-border pt-7 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => (
          <li key={item.index} className="flex flex-col gap-1.5">
            <span className="font-mono text-[0.65rem] tracking-[0.14em] text-stage-accent">
              {item.index}
            </span>
            <span className="text-sm font-medium text-stage-foreground">{item.title}</span>
            <span className="text-xs leading-relaxed text-stage-muted">{item.copy}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}
