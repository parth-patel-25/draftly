import {
  blockquote,
  bulletList,
  codeBlock,
  doc,
  heading,
  orderedList,
  paragraph,
  text,
} from "@/lib/documents/builders"

const strong = (value: string) => text(value, ["bold"])
const italic = (value: string) => text(value, ["italic"])

export const DEMO_DOCUMENT_IDS = {
  strategy: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  runbook: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  brand: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  interview: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  critique: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
  reading: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6",
} as const

export const DEMO_SHARE_IDS = {
  brandAlex: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
  interviewAlex: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
  critiqueParth: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
  readingParth: "cccccccc-cccc-4ccc-8ccc-ccccccccccc4",
} as const

export const DEMO_SEED_DOCUMENTS = [
  {
    id: DEMO_DOCUMENT_IDS.strategy,
    ownerId: "11111111-1111-4111-8111-111111111111",
    title: "Q3 Product Strategy",
    hoursAgo: 2,
    content: doc(
      paragraph(
        italic("A working draft for the team offsite. Tighten the bets, then pressure-test the sequencing."),
      ),
      heading(2, text("The short version")),
      paragraph(
        text("Draftly wins when writing feels "),
        strong("lighter than opening a blank page"),
        text(". Our Q3 focus is not more surface area — it is making the first ten minutes of every document feel effortless."),
      ),
      heading(2, text("Where we play")),
      bulletList(
        [paragraph(strong("Solo-first teams"), text(" who live in docs but are tired of heavy workspace tools."))],
        [paragraph(strong("Editorial quality"), text(" as a wedge: typography, calm defaults, and import that respects structure."))],
        [paragraph(strong("Shareable by default"), text(" with permissions that are obvious at a glance."))],
      ),
      heading(2, text("Bets for the quarter")),
      orderedList(
        [paragraph(text("Ship Markdown and DOCX import without losing headings or lists."))],
        [paragraph(text("Make autosave trustworthy — visible, fast, and recoverable."))],
        [paragraph(text("Cut the time from sign-in to a shared document to under sixty seconds."))],
      ),
      blockquote(
        paragraph(text("If a feature makes the blank page feel heavier, it waits until Q4.")),
      ),
      heading(2, text("What we are not doing")),
      paragraph(
        text("No real-time cursors this quarter. No comments. No template gallery. We would rather earn the right to build those by making the core loop excellent."),
      ),
    ),
  },
  {
    id: DEMO_DOCUMENT_IDS.runbook,
    ownerId: "11111111-1111-4111-8111-111111111111",
    title: "Launch Week Runbook",
    hoursAgo: 26,
    content: doc(
      paragraph(
        text("Owners, timings, and rollback paths for launch week. Keep this document open in a pinned tab."),
      ),
      heading(2, text("Monday — dry run")),
      orderedList(
        [paragraph(strong("09:00"), text(" — Full walkthrough on a clean database."))],
        [paragraph(strong("11:30"), text(" — Import a 40-page DOCX and verify headings survive."))],
        [paragraph(strong("15:00"), text(" — Share a document as viewer, then editor, then revoke."))],
      ),
      heading(2, text("War room")),
      bulletList(
        [paragraph(text("One owner for API health, one for user reports."))],
        [paragraph(text("Log every issue in the launch doc before fixing it."))],
        [paragraph(text("Rollback is a single Vercel promotion — know the previous build."))],
      ),
      heading(2, text("Known watch items")),
      paragraph(
        text("Watch Supabase storage latency during the first import spike. If uploads exceed eight seconds, show progress copy rather than a spinner."),
      ),
      heading(2, text("Closing checklist")),
      codeBlock("1. Verify demo accounts\n2. Confirm RLS on shares\n3. Export launch metrics\n4. Write the retro invite"),
    ),
  },
  {
    id: DEMO_DOCUMENT_IDS.brand,
    ownerId: "11111111-1111-4111-8111-111111111111",
    title: "Brand Voice Guidelines",
    hoursAgo: 74,
    content: doc(
      paragraph(
        text("Draftly should sound like a thoughtful editor: precise, warm, and allergic to filler."),
      ),
      heading(2, text("Voice principles")),
      bulletList(
        [paragraph(strong("Clear over clever."), text(" Say what the button does."))],
        [paragraph(strong("Calm, not corporate."), text(" Short sentences. No growth-speak."))],
        [paragraph(strong("Opinionated where it helps."), text(" Guide the next action."))],
      ),
      heading(2, text("Words we like")),
      paragraph(text("Draft, page, library, share, invite, keep, pick up where you left off.")),
      heading(2, text("Words we avoid")),
      paragraph(text("Leverage, seamless, revolutionary, supercharge, unleash, 10x.")),
      blockquote(paragraph(italic("Read it aloud. If it sounds like a pitch deck, rewrite it."))),
    ),
  },
  {
    id: DEMO_DOCUMENT_IDS.interview,
    ownerId: "11111111-1111-4111-8111-111111111111",
    title: "Interview Notes — AI-Native Engineering",
    hoursAgo: 122,
    content: doc(
      paragraph(
        text("A loose scorecard for conversations with engineers who build with AI in the loop."),
      ),
      heading(2, text("What we are listening for")),
      bulletList(
        [paragraph(text("Can they explain a tradeoff without hiding behind jargon?"))],
        [paragraph(text("Do they verify behavior, not just compilation?"))],
        [paragraph(text("Do they know when not to add an abstraction?"))],
      ),
      heading(2, text("Questions worth asking")),
      orderedList(
        [paragraph(text("Walk me through a bug an AI tool introduced — how did you catch it?"))],
        [paragraph(text("Where do you draw the line between generated and hand-written code?"))],
        [paragraph(text("How do you test authorization rules across a UI and an API?"))],
      ),
      heading(2, text("Signal to record")),
      paragraph(
        text("Look for specific stories about correctness, security boundaries, and product judgment — not tool name-dropping."),
      ),
    ),
  },
  {
    id: DEMO_DOCUMENT_IDS.critique,
    ownerId: "22222222-2222-4222-8222-222222222222",
    title: "Onboarding Redesign — Critique",
    hoursAgo: 8,
    content: doc(
      paragraph(
        italic("Notes from reviewing the first-run flow. Parth — add anything you noticed on the editor handoff."),
      ),
      heading(2, text("What already works")),
      bulletList(
        [paragraph(text("The account switcher makes the demo feel instant."))],
        [paragraph(text("A real document is waiting in the library — no empty shell."))],
      ),
      heading(2, text("Friction to remove")),
      orderedList(
        [paragraph(text("First-run copy repeats the tagline twice above the fold."))],
        [paragraph(text("Upload lives behind a second click on small screens."))],
        [paragraph(strong("Viewer mode"), text(" needs a clearer cue in the editor header."))],
      ),
      heading(2, text("Open question")),
      paragraph(
        text("Should the first document open automatically, or is choosing from the library a better first moment?"),
      ),
    ),
  },
  {
    id: DEMO_DOCUMENT_IDS.reading,
    ownerId: "22222222-2222-4222-8222-222222222222",
    title: "Reading List for Calm Software",
    hoursAgo: 97,
    content: doc(
      paragraph(text("Essays and books that keep shaping how I think about tools.")),
      heading(2, text("On interfaces")),
      bulletList(
        [paragraph(strong("The Humane Interface"), text(" — Jef Raskin"))],
        [paragraph(strong("Designing Interfaces"), text(" — Jenifer Tidwell"))],
        [paragraph(strong("Magic Ink"), text(" — Bret Victor"))],
      ),
      heading(2, text("On writing")),
      bulletList(
        [paragraph(strong("On Writing Well"), text(" — William Zinsser"))],
        [paragraph(strong("Several Short Sentences About Writing"), text(" — Verlyn Klinkenborg"))],
      ),
    ),
  },
] as const

export const DEMO_SEED_SHARES = [
  {
    id: DEMO_SHARE_IDS.brandAlex,
    documentId: DEMO_DOCUMENT_IDS.brand,
    userId: "22222222-2222-4222-8222-222222222222",
    permission: "viewer",
    hoursAgo: 70,
  },
  {
    id: DEMO_SHARE_IDS.interviewAlex,
    documentId: DEMO_DOCUMENT_IDS.interview,
    userId: "22222222-2222-4222-8222-222222222222",
    permission: "editor",
    hoursAgo: 100,
  },
  {
    id: DEMO_SHARE_IDS.critiqueParth,
    documentId: DEMO_DOCUMENT_IDS.critique,
    userId: "11111111-1111-4111-8111-111111111111",
    permission: "editor",
    hoursAgo: 5,
  },
  {
    id: DEMO_SHARE_IDS.readingParth,
    documentId: DEMO_DOCUMENT_IDS.reading,
    userId: "11111111-1111-4111-8111-111111111111",
    permission: "viewer",
    hoursAgo: 90,
  },
] as const
