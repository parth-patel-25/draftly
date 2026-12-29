# base-ai-native-folder-structure

A **rules-and-skills library for AI coding agents** — not an application. It contains no source code, no build step, and no dependencies. It exists so an AI agent working in a new React or React Native project starts with the architecture, conventions, and performance standards already decided, instead of re-deriving them from scratch on every prompt.

---

## What this is

A `.agents/` folder plus the supporting files a coding agent needs to work inside a project without being re-briefed every session.

| Path | What it holds |
|---|---|
| `.agents/rules/` | 12 always-loaded rule files. Hard constraints an agent must follow (file size, validation, routing, imports, logging, commits). |
| `.agents/skills/` | 18 on-demand skills. Deep, task-specific playbooks the agent loads only when the task matches (React Native performance, Tailwind patterns, migration, testing). |
| `AGENTS.md` | The core coding standard: project structure, component ownership rules, state management, API rules, CSS units, commit format, documentation-first workflow. |
| `docs/` | Documentation templates (`features.md`, `components.md`, `hooks.md`, `api.md`) that pair with the documentation-first rule. |
| `opencode.json` | Wires `AGENTS.md` as instructions and points the agent at `.agents/rules` and `.agents/skills`. |

**The distinction that matters:** rules are unconditional and always in context; skills are large and loaded on demand. Keeping them separate is what makes the always-loaded context small.

---

## Why it exists

**The problem.** Every new project starts at zero. Folder layout, where validation schemas live, whether logs go through a logger, how big a file is allowed to get, what a commit message looks like — all of these get decided implicitly, differently, per session, and often by whichever pattern the model happened to produce. Six months in, the codebase has three competing import styles, a `console.log` in a service, an 800-line component, and commit messages that say `fix stuff`.

**The problem with fixing it per prompt.** You can paste rules into a conversation, but a conversation is not durable. Rules restated in chat get partially followed, drift over long sessions, and vanish when the context is compacted. There is no enforcement point.

**The solution.** Encode the standards once, in files the agent always reads, and let the folder structure itself carry the intent. `features/[feature]/validations/` exists because a rule says validation schemas live there. `shared/lib/logger` exists because a rule forbids direct `console` usage. Structure and rules reinforce each other instead of being documentation nobody consults.

**The intended outcome.** An agent's first action in a fresh project is already correct: it reads the rules, follows the folder structure, and the output is reviewable. Human reviewers stop repeating the same structural feedback and start reviewing actual product decisions.

---

## How to use it

### 1. Copy the rules into your project

```bash
cp -r /path/to/base-ai-native-folder-structure/.agents ~/Projects/my-app/
cp /path/to/base-ai-native-folder-structure/AGENTS.md ~/Projects/my-app/
cp -r /path/to/base-ai-native-folder-structure/docs ~/Projects/my-app/
```

### 2. Wire up the agent config

Add or update `opencode.json` in your project:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": ["AGENTS.md"],
  "skills": { "paths": [".agents/skills"] },
  "rules": { "paths": [".agents/rules"] }
}
```

If your project uses a different agent tool, the same three pieces apply: `AGENTS.md` as always-loaded instructions, `.agents/rules/` as a rules directory, `.agents/skills/` as a skills directory.

### 3. Keep the structure, drop what you don't need

Not every rule applies to every project. A React Native app has no API route layer; a landing page has no state stores. Prune the rules and skills that don't apply rather than letting the agent reason about irrelevant constraints — unused instructions still consume context.

### 4. Extend, don't override

When a project needs a rule this library doesn't have, add it as a new file in `.agents/rules/`. Keep each rule focused on one enforcement point with a `description` and `globs` frontmatter so the agent knows when it applies.

---

## What's inside

### Rules — `.agents/rules/` (12, always in context)

| Rule | Enforces |
|---|---|
| `file-size-architecture.md` | 200-line max per file, feature-based folder architecture |
| `component-structure.md` | Consistent component file naming and internal ordering |
| `form-validation.md` | zod schema for every input, context-aware rules, feature `validations/` folder, error toasts |
| `api-routes.md` | Centralized route constants, never hardcoded endpoint strings |
| `centralized-routing.md` | Single `ROUTES` constant for all UI navigation |
| `import-path-aliases.md` | Path aliases (`@shared/`, `@features/`, `@core/`) and import order |
| `logger-usage.md` | Logger utility only, never direct `console` |
| `tanstack-virtual.md` | Virtualized rendering for lists of 50+ items, never raw `.map()` |
| `responsive-units.md` | `rem`/`%`/viewport units and Tailwind spacing, never hard-coded px |
| `assets-folder-pattern.md` | Standard media folder structure for images, icons, audio, video, fonts |
| `documentation-first.md` | Docs updated before implementation |
| `commit-format.md` | Icon-prefixed, one-line, imperative commit messages |

### Skills — `.agents/skills/` (18, loaded on demand)

**React Native**

| Skill | Use it for |
|---|---|
| `react-native-best-practices` | FPS, TTI, bundle size, memory leaks, re-renders, animation performance |
| `react-native-tv-best-practices` | D-pad/focus navigation, 10-foot UI, TV playback/DRM, low-memory targets |
| `react-navigation` | Stack/tab/drawer patterns, headers, bottom sheets, safe areas and insets |
| `react-testing` | React Testing Library, Vitest/Jest, MSW mocking, axe assertions, test boundary decisions |
| `upgrading-react-native` | rn-diff-purge version upgrades, native config migration, Expo SDK bumps |
| `assess-react-native-migration` | Deciding brownfield vs greenfield, trial scoping, ROI baseline |
| `react-native-brownfield-migration` | Incremental RN/Expo integration into native iOS and Android hosts |
| `create-react-native-library` | Scaffolding standalone libraries and native modules/views |
| `github-actions` | CI builds for iOS simulators and Android emulators, artifact retrieval |

**React web**

| Skill | Use it for |
|---|---|
| `vercel-react-best-practices` | React/Next.js performance: components, data fetching, bundle optimization |
| `vercel-react-view-transitions` | Native-feeling page transitions via the View Transition API |
| `building-components` | Composable, accessible component APIs, design tokens, npm publishing |
| `centralized-route-management` | Central `ROUTES` constant for react-router and Next.js App Router |
| `shadcn` | Adding, composing, debugging, and restyling shadcn/ui components |
| `framer-motion-animator` | Page transitions, gestures, scroll effects, orchestrated sequences |
| `tailwind-css-patterns` | Core utility-first styling, responsive layout, design systems |
| `tailwindcss-advanced-layouts` | CSS Grid and Flexbox patterns beyond the basics |
| `tailwindcss-animations` | Transitions and custom keyframes |
| `tailwindcss-mobile-first` | Mobile-first responsive patterns with Tailwind v4 |

---

## The documentation-first workflow

`AGENTS.md` and `.agents/rules/documentation-first.md` require the same ordering: update `docs/`, then implement, then update tests. A new feature touches the matching template in `docs/` before the first line of code. This is the rule that keeps the rest of the library honest — conventions only survive if the documentation reflects them.
