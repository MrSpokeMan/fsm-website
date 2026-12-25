# FSM site brief

Source of truth for all work on this site. If the code and this file disagree, this file wins.

## Stack

- Astro (static output), TypeScript strict, `three`. No React, no CMS, no scroll library unless native code cannot do the job.
- pnpm. The git workflow is in `CLAUDE.md`.
- Four real URLs: `/` and `/about` (English), `/pl/` and `/pl/about` (Polish). Page change uses native cross-document view transitions (`@view-transition { navigation: auto }`).
- Self-host fonts. No request to a third-party host at runtime.
- JS budget: 150 kB gzipped for each page, `three` included. Measure it. Report an overrun, do not hide it.

## Concept

One particle system is the visual idea of the whole site. Points start scattered. The first scroll assembles them into the FSM mark. The next scroll opens the mark into a connected graph. Then each scene has its own formation. The pointer pushes near points away.

The page must feel like content that changes into content, not like a page that scrolls.

## Scene engine

- Native scroll. Never capture or block the wheel, touch or keyboard.
- `.track` is tall. `.stage` is `position: sticky; top: 0; height: 100svh`. Scenes are stacked in the stage.
- Every scene must fit the viewport at 320x568 without inner scroll.
- Scroll progress is a float: `2.5` is halfway between scene 2 and scene 3. Each scene has a hold zone, so text is stable and readable for most of its range.
- Inactive scenes are `inert` and not visible. Animate only `opacity`, `transform`, `filter`, `clip-path`.
- Hide the native scrollbar only when the enhanced mode is on. Then show a scene nav: real links, current scene marked, keyboard operable. A link moves to the scroll position of its scene. Hash links and page reload must land on the correct scene.
- HTML is a normal stacked page first. JS adds enhanced mode with a class on `<html>`. The stacked page is the fallback for: no JS, `prefers-reduced-motion: reduce`, viewport narrower than 20em or lower than 30em (320x480 px at the default 16 px font). Without WebGL, scenes still work, only the canvas is absent.

## Particle module

File: `src/lib/particles.ts`. The scene engine does not import `three`. It imports this module dynamically after first paint.

```ts
export type Formation = 'scatter' | 'mark' | 'graph' | 'stack' | 'paths' | 'grid' | 'stream' | 'wave' | 'ring';
export interface Particles {
  setProgress(progress: number): void; // same float as the scene engine
  destroy(): void;
}
/** formations[i] belongs to scene i. Throws if WebGL is not available. */
export function mountParticles(canvas: HTMLCanvasElement, formations: Formation[]): Particles;
```

- One points buffer, morph between two target buffers in the vertex shader. Thin lines between near points for `graph` (and others where it helps).
- The page places each formation with custom properties on the canvas: `--focus-x`, `--focus-y` (0..1), `--focus-scale` (CSS px for one formation unit), `--particle-opacity` (0..1), `--particle-ink`, `--accent`, and `--quiet` (boxes that the scattered field keeps clear of).
- `mark` samples the shape of `src/assets/mark.svg`. F and M are ink, S is blue.
- Pointer: near points move away and return smoothly. No pointer effect on touch.
- DPR maximum 2. Fewer points on small screens. Pause when the tab is hidden. Stop rendering when nothing changes, or keep idle motion very cheap.
- On small screens the formation sits above or behind the text at low contrast. Text must stay readable at all times.
- `destroy()` releases GPU resources and listeners.

## Visual direction

Swiss / International, editorial. Paper, ink, one blue. Light and dark theme.

- `--paper #f1f1ef`, `--ink #0a0a0a`, `--ink-soft #4a4a48`, `--accent #348bdb`, `--accent-deep #1f6bb5`, `--rule #cfcfca`.
- `--accent` on paper is about 3:1. Use it only for large text and graphics. Small blue text uses `--accent-deep`.
- One inverted scene on the home page for rhythm: dark in the light theme, light in the dark theme. The particles must stay visible there.
- Very large tight headings, hairline rules, a strict grid, asymmetry. No cards, no gradient blobs, no glass, no emoji, no icon set.
- Logo: SVG redraw of the current logo. Keep the overlapping blue S with its gap. Text is "Engineering Advisory Labs" (capital A).
- Social preview: `public/og.png`, 1200x630, light palette, the mark and "Engineering Advisory Labs". No other text: one file serves both languages.

## Theme

- Two themes: `light` (palette above) and `dark`: `--paper #0a0a0a`, `--ink #f1f1ef`, `--ink-soft #b9b9b4`, `--rule #333331`, small blue text uses `--accent`.
- The first visit follows the system setting. The header button overrides it. The choice is kept in `localStorage` and works on all pages. If storage is not available, the button still works for the current page.
- `public/theme.js` is a small blocking script in `<head>`. It sets `data-theme` on `<html>` before the first paint: no flash of the wrong theme. It stays an external file, so the CSP does not change. Without JS the site is light and the button is hidden.
- Colours in `tokens.css` are plain hex values. The particle module reads the raw custom properties, so `light-dark()` does not work there.
- Logo, particles, lines, scene nav and `theme-color` all follow the theme. The S stays blue.
- The button is a real `<button>` with a translated name and `aria-pressed`. Its glyph is drawn with CSS or inline SVG, without a `style` attribute.

## Language

- English is the default and keeps its URLs. Polish is under `/pl/`. No automatic redirect, no i18n library.
- The header switch shows `PL / EN`. The other language is a real link with `lang` and `hreflang`. It opens the same page at the same scene. It works without JS (then it opens the top of the page).
- Scene ids, formations, layouts and order are the same in both languages. A unit test compares them.
- All visible text, titles, descriptions, `aria-label`s and internal links follow the language.
- The company name, "Engineering Advisory Labs", the role "AI/ML Agentic Engineer" and product names stay in English.
- Polish copy uses the present tense only: the past tense shows gender.
- A Polish one-letter word (a, i, o, u, w, z) does not end a line. `src/content/typeset.ts` adds the non-breaking space; the copy does not contain it.
- The public domain is `https://fsmeng.eu` (Astro `site`). Each page has a canonical URL, `og:url` and `hreflang` alternates `en`, `pl` and `x-default` (English). These URLs answer 200 without a redirect.

## Facts and limits

- Do not invent facts: no years, numbers, clients, employers, awards, addresses or testimonials.
- Do not say what FSM stands for.
- Projects are the professional experience of Filip Mirski. They are not FSM work. Never write "we built" about them.
- Do not add details that can identify a client (industry of the client, type of user).
- Do not claim SOC 2 or GDPR compliance or certification.
- Do not use pronouns for Filip or Sławomir.
- Keep the letter "ł" in Sławomir. The font must have it.
- No visible placeholder text. Missing facts go to a GitHub issue.
- Contact is one value in `src/config.ts`: `contactHref = 'mailto:contacts@fsmeng.eu'`. If it is empty, no contact call to action is in the HTML. The last scene then ends on its link only.

## Copy: home (`/`)

All copy lives in `src/content/`, in both languages.

| # | id | Formation | Heading | Text |
|---|----|-----------|---------|------|
| 0 | `intro` | scatter | AI that survives production. | Software and agentic AI, engineered to stay reliable after launch. |
| 1 | `fsm` | mark | (no visible heading, the particles form the mark; visually hidden h2 "FSM Engineering Advisory Labs") | Engineering Advisory Labs |
| 2 | `agents` | graph | Agents that finish the job. | Agents that use tools, follow explicit rules and pass real exceptions to people. Retrieval grounded in your data. Documents checked against business rules. |
| 3 | `software` | stack | The software around them. | Python backends, web applications, integrations and data pipelines. An agent is only as good as the system it runs in. |
| 4 | `advisory` | paths | Decide before you build. | Consulting, solution design and strategy. We help you choose what is worth building, plan it, and run the work with your clients and teams. |
| 5 | `engineering` (dark) | grid | Built on engineering, not demos. | List: Evaluation: scenario tests before each release. / Observability: traces and cost for each call. / Security: guardrails, PII masking, prompt-injection defence. / Delivery: tested end to end. |
| 6 | `people` | ring | Two people. One accountable team. | Filip Mirski builds the AI. Sławomir Mirski leads the technical direction. Link: Meet the team -> `/about` |

If `contactHref` is set, scene 6 also shows: "Tell us what is slow, manual or untrustworthy today." and the button "Start a conversation".

## Copy: about (`/about`)

| # | id | Formation | Heading | Text |
|---|----|-----------|---------|------|
| 0 | `about` | mark | The people behind FSM. | Agentic AI engineering and technical leadership in one team. |
| 1 | `filip` | graph | Filip Mirski | Role: AI/ML Agentic Engineer. Text: Designs and builds LLM agents, retrieval systems and the evaluation that keeps them honest. Selected professional experience follows. |
| 2 | `processes` | paths | Agents for approvals and onboarding | Tool-using agents on an explicit state machine, with retries, policies and a full audit trail. Only real exceptions reach a person. Tags: PydanticAI, LangGraph, FastAPI, PostgreSQL |
| 3 | `documents` | grid | Documents, read and verified | OCR and structured extraction turn scanned documents into validated data. Business rules flag what needs a review. Tags: Azure AI Document Intelligence, Azure OpenAI, Pydantic |
| 4 | `search` | stream | Search and chat that cite sources | Hybrid retrieval with reranking over content that changes all the time. Each answer shows where it came from. Tags: pgvector, Milvus, Rerankers, Next.js |
| 5 | `llmops` | stack | Prompt releases you can measure | Versioned prompts, tracing, cost limits and evaluation gates. Statistical tests replace impressions. Tags: Logfire, Arize Phoenix, LangSmith, OpenTelemetry |
| 6 | `voice` | wave | An assistant you can talk to | A conversational agent with speech input, local speech-to-text, and guards on input and output. Tags: Speech-to-text, LLM agents, Audio ML |
| 7 | `knowledge` | ring | Scattered texts, one place to ask | Pipelines collect and structure documents in inconsistent formats, then make them searchable by meaning. Tags: BeautifulSoup, LLM pipelines, Vector stores, FastAPI |
| 8 | `slawomir` | stack | Sławomir Mirski | Role: Technical Director, Design Engineer. Text: Brings experience in running a business and working with clients. Leads consulting, solution design and strategy at FSM. |
| 9 | `next` | mark | Engineering and judgement, together. | Link: See what we do -> `/#agents` |

Scenes 2 to 7 carry the label "Filip Mirski / Selected experience" and a counter "1 / 6" to "6 / 6".

If `contactHref` is set, scene 9 also shows the button "Start a conversation".

## Copy: Polish home (`/pl/`)

Title and description follow the English pattern. The description is the text of the first scene.

| id | Nav | Heading | Text |
|----|-----|---------|------|
| `intro` | Wstęp | AI, które sprawdza się na produkcji. | Oprogramowanie i systemy agentowe AI, które działają niezawodnie także po wdrożeniu. |
| `fsm` | FSM | (as in English) | Engineering Advisory Labs |
| `agents` | Agenci | Agenci, którzy kończą zadanie. | Agenci korzystają z narzędzi, trzymają się jasnych reguł i przekazują ludziom prawdziwe wyjątki. Szukają odpowiedzi w Twoich danych. Sprawdzają dokumenty pod kątem reguł biznesowych. |
| `software` | Oprogramowanie | Oprogramowanie wokół nich. | Backendy w Pythonie, aplikacje webowe, integracje i potoki danych. Agent jest tak dobry jak system, w którym działa. |
| `advisory` | Doradztwo | Najpierw decyzja, potem budowa. | Doradztwo, projektowanie rozwiązań i strategia. Pomagamy wybrać to, co warto zbudować, zaplanować prace i poprowadzić je z Twoimi klientami i zespołami. |
| `engineering` | Inżynieria | Podstawą jest inżynieria, nie demo. | List: Ewaluacja: testy scenariuszowe przed każdym wydaniem. / Obserwowalność: ślady i koszt każdego wywołania. / Bezpieczeństwo: guardrails, maskowanie danych osobowych, ochrona przed prompt injection. / Wdrożenie: system przetestowany od początku do końca. |
| `people` | Zespół | Dwie osoby. Jeden odpowiedzialny zespół. | Filip Mirski buduje AI. Sławomir Mirski prowadzi stronę techniczną. Link: Poznaj zespół -> `/pl/about` |

Contact (only with `contactHref`): "Napisz, co dziś działa wolno, wymaga ręcznej pracy albo nie budzi zaufania." and the button "Porozmawiajmy".

## Copy: Polish about (`/pl/about`)

| id | Nav | Heading | Text |
|----|-----|---------|------|
| `about` | O nas | Ludzie, którzy tworzą FSM. | Inżynieria agentowego AI i kierownictwo techniczne w jednym zespole. |
| `filip` | Filip Mirski | Filip Mirski | Role: AI/ML Agentic Engineer. Text: Projektuje i buduje agentów LLM, systemy wyszukiwania oraz ewaluację, która pilnuje ich rzetelności. Dalej: wybrane doświadczenie zawodowe. |
| `processes` | Akceptacje i onboarding | Agenci do akceptacji i onboardingu | Agenci z narzędziami działają na jawnej maszynie stanów, z ponowieniami, politykami i pełnym śladem audytowym. Do człowieka trafiają tylko prawdziwe wyjątki. Tags: as in English |
| `documents` | Dokumenty | Dokumenty odczytane i sprawdzone | OCR i ekstrakcja strukturalna zamieniają skany w zweryfikowane dane. Reguły biznesowe wskazują, co wymaga sprawdzenia. Tags: as in English |
| `search` | Wyszukiwanie i czat | Wyszukiwanie i czat, które podają źródła | Wyszukiwanie hybrydowe z rerankingiem w treściach, które stale się zmieniają. Każda odpowiedź pokazuje, skąd pochodzi. Tags: pgvector, Milvus, Rerankery, Next.js |
| `llmops` | Zmiany promptów | Zmiany promptów, które można zmierzyć | Wersjonowane prompty, śledzenie wywołań, limity kosztów i bramki ewaluacyjne. Testy statystyczne zamiast wrażeń. Tags: as in English |
| `voice` | Asystent głosowy | Asystent, z którym można porozmawiać | Agent konwersacyjny z obsługą mowy, lokalną transkrypcją oraz zabezpieczeniami wejścia i wyjścia. Tags: Rozpoznawanie mowy, Agenci LLM, Audio ML |
| `knowledge` | Wiedza | Rozproszone teksty, jedno miejsce na pytania | Potoki zbierają i porządkują dokumenty w niespójnych formatach, a potem pozwalają przeszukiwać je według znaczenia. Tags: BeautifulSoup, Potoki LLM, Bazy wektorowe, FastAPI |
| `slawomir` | Sławomir Mirski | Sławomir Mirski | Role: Dyrektor techniczny, konstruktor. Text: Wnosi doświadczenie w prowadzeniu firmy i pracy z klientami. W FSM prowadzi doradztwo, projektowanie rozwiązań i strategię. |
| `next` | Dalej | Inżynieria i rozsądek, razem. | Link: Zobacz, co robimy -> `/pl/#agents` |

Project label: "Filip Mirski / Wybrane doświadczenie". Contact button: "Porozmawiajmy". Page title: "O nas | FSM Engineering Advisory Labs".

## Copy: interface

| English | Polish |
|---------|--------|
| Home (header: a house glyph, this is its name) / About | Strona główna / O nas |
| Skip to content | Przejdź do treści |
| Main (nav name) | Główna |
| Scenes (nav name) | Sceny |
| FSM Engineering Advisory Labs, home | FSM Engineering Advisory Labs, strona główna |
| Dark theme (button name) | Ciemny motyw |
| Language (group name) | Język |

## Deploy target

Docker on a Linux server, published at `https://fsmeng.eu` through a Cloudflare Tunnel. Static files behind a small web server (host port 8070), with CSP and security headers. No `unsafe-inline` for scripts. A merge to `main` deploys, see `docs/deploy.md`.

## Done means

- `pnpm build` and `pnpm astro check` pass.
- All pages are checked in both themes and both languages.
- Playwright tests pass: scenes change with scroll, nav and hash links work, no overflow at 320, 375, 768, 1024, 1440 and 844x390, reduced motion and no-JS show all content, no console errors, axe finds no violations.
- Screenshots of all scenes were looked at, not only produced.
