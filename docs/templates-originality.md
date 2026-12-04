# Templates Library: where the templates come from

DigiDraw's framework templates (`lib/frameworkTemplates.ts`) were planned by looking at which *kinds* of boards other whiteboard products offer (Boardmix, Collaboard, Visme). Nothing was copied from those sites:

- **No artwork.** No images, icons or illustrations were downloaded or traced. Every board is drawn by our own code from rectangles, ellipses, lines and text (`Board` in `frameworkTemplates.ts`).
- **No text.** Titles, descriptions, hints and sample notes were written for DigiDraw. Only the generic names of well-known methods (fishbone, Venn diagram, swim lanes…) are shared, and those belong to no one.
- **No layouts.** Each layout comes from our own builders (`table`, `fishbone`, `venn`, `tree`) and our own colour tones (`TONES`, from the MIT-licensed open-color palette).

## Explainer sheets

The explainer templates and the Explainer pieces pack follow a general visual style the user collected as reference images in `design-refs/`: hand-drawn tall pages with section labels, cards, icon columns and a takeaway box. Those images belong to their creator (AiTechWorlds) and are kept only as private reference. `design-refs/` is gitignored, so it is never published. From them we took only the general style, which is common to many educational infographics. The topics, all text, the layouts and the icons (system emoji) are DigiDraw's own, and none of their branding appears.

## Methods versus names

A method (asking "why?" five times, sorting tasks by urgency and importance) is an idea. Copyright doesn't cover ideas, only a specific drawing or text, so anyone can make a board for a general method. Some frameworks, though, are a specific published canvas, a trademarked name, or a model owned by a company or an author. **DigiDraw has no templates based on those**, not even renamed or redrawn ones. These were removed in December 2026:

| Removed template | Based on | Owner |
|---|---|---|
| Business Model Overview | Business Model Canvas | Strategyzer (CC BY-SA) |
| Startup Plan on a Page | Lean Canvas | Ash Maurya / LEANSTACK (CC BY-SA) |
| Offer & Customer Fit | Value Proposition Canvas | Strategyzer |
| Product Hypothesis Board | Lean UX Canvas | Jeff Gothelf |
| Six Viewpoints | Six Thinking Hats | trademark (de Bono) |
| Purpose Circles | Golden Circle | Simon Sinek |
| Growth-Share Matrix | BCG Matrix | Boston Consulting Group |
| Estimation Cards | Planning Poker | trademark (Mountain Goat Software) |
| Strategy Diamond | Strategy Diamond | Hambrick & Fredrickson (published article) |
| What? So What? Now What? | the Liberating Structures name | Liberating Structures (CC BY-NC) |

Renamed: Youtube Template → **Video Course Handout**, AWS Serverless Event-Driven System → **Serverless Event-Driven System**.

Later in December 2026 the owner also removed whole categories: Research & Analysis, Strategy & Planning, Planners & Productivity, Agile Workflows, Meetings & Workshops, Wireframes, Education and Icebreakers & Games (67 templates). The Brainstorming category was removed after that (7 templates). What stayed were 26 templates in four categories: Diagramming (fishbone, Venn, org chart, swim lanes, site map, service blueprint, system context, flowchart, user flow), Explainers, Software & Systems and Course, all general methods or DigiDraw's own work. The owner later added the templates described in the next section.

## Diagram types, one-page answers, diagnosis and story walkthroughs

Added in December 2026 at the owner's request: 24 more diagram types in Diagramming (`lib/diagramTemplates.ts`) and three new categories, One-page answers, Architecture Diagnosis and Story walkthroughs (`lib/answerTemplates.ts`). The owner pointed to five open-source projects as the source of the ideas:

| Project | Licence | What we took |
|---|---|---|
| github.com/cathrynlavery/diagram-design | MIT | the list of diagram types |
| github.com/MitchStares/drawio-design (a port of the above) | MIT | the same list |
| github.com/mermaid-js/mermaid | MIT | the list of diagram types |
| github.com/tt-a1i/archify | Apache 2.0 | the three kinds of output: a one-page answer (conclusion first, one panel per question), an architecture diagnosis (cycles, coupling, hotspots, layer breaks) and a step-by-step story over a diagram |
| github.com/Aryanutkarsh/SeeCode | MIT | the idea of walking through a diagram one highlighted step at a time |

Only these ideas were used. **No code, text, artwork, examples or layouts were copied** from them: every board is drawn by our own `Board` code, and every topic, label and sample (sign-ups, email delivery, a booking tool, a launch, the modules and stories) was written for DigiDraw. Diagram types are general methods that belong to no one. Types tied to a named owner were left out, as the rules above require: Wardley maps, medallion architecture, event modeling, user story maps, C4 diagrams, SBGN; so were the test pyramid and build-measure-learn loop as topics (the Pyramid and Cycle templates use other subjects). The category name "Architecture Diagnosis" is a plain description chosen by the owner; no project's logo, name or branding appears in the app. Since nothing was copied, no licence notice is required, but the projects are credited here.

## Diagram Design (diagram-design's look and gallery)

Later in December 2026 the owner asked to bring the look of github.com/cathrynlavery/diagram-design (MIT) into the app. Its design system was adapted: the colour tokens (light-grey paper, ink #2d3142, blue-slate, the burnt-orange accent #bf4520, link blue), the type roles (Instrument Serif titles, Geist names, small uppercase Geist Mono tags and details), the rule of one or two orange focal elements per diagram and the legend strip. It became the **Editorial** AI style (`lib/visualTemplates.ts`) and a category of 12 boards.

On 2026-12-04 the owner asked for the whole gallery as a category named **Diagram Design** (`lib/diagramDesign/`, 92 boards; the 12 earlier boards are part of it under new names). The owner decided:

- The gallery's four "imported from" examples stay, with neutral names and no tool or product names: "Architecture · order platform", "Flowchart · lead intake", "Flowchart · request validation", "Sequence · token refresh".
- **Wardley maps** (an author's method) and **medallion architecture** (a vendor's term) are left out.
- The animated boards became step-by-step walkthroughs (numbered slides).

The MIT notice is in `THIRD_PARTY_NOTICES.md`. The gallery's code, example diagrams and their text were not copied: the boards are drawn with our `Board`/`Ed` code from the diagram types and layouts, and every label and example was written for DigiDraw. The gallery's samples name products (databases, query engines, a CDN, a web server, AI coding tools); ours use generic parts ("Object store", "SQL engine", "Content cache", "Runner", "Skills"). The gallery's event-modeling, user story map, SBGN and consultant-quadrant pages are drawn as plain, unnamed types: "Event flow" (command, event, view), "Story map" (activities and release slices), "Pathway" (substances and reactions) and "Quadrant · scenarios". The procedure chart doesn't cite the manual the gallery names. The project's name is not shown in the app.

## Brand names and logos

- **No company or product names in templates.** Software diagrams use generic parts: "Payment provider" (not a payment company), "CI server", "Container build", "Pub/sub cache", "Function", "NoSQL database", "Event bus", "Queue", "File storage". The course templates are generic too ("Search trends tool", "SEO analysis tool", "Discussion forums", "Visual discovery sites", "Assistant Name" in place of a chatbot's name, "cloud storage services" and "social networks and online maps" in the Arabic text).
- **No logo packs in the Library's ✨ suggestions** (`lib/recommendedLibraries.ts`). The community catalog is MIT, but logos are trademarks whatever the file's licence, so packs of cloud, DevOps, database or tool logos were left out (AWS, Azure, Google, Kubernetes, DevOps, technology and software logos, data sources, database, architecture components with Slack/Docker/GitHub logos, Enterprise Integration Patterns). The packs that stay are plain shapes: system design, software architecture, C4, cloud design patterns, UML & ER, network topology. A pack the user installs themselves is their choice.

## Adding templates

1. **Write it from scratch.** Use your own words and draw the board with the builders. Don't copy a screenshot or someone else's wording.
2. **Check the source.** If the method has a branded or trademarked name, is a published canvas under its own licence, or is a model owned by a company or author, leave it out. Renaming it is not enough.
3. **Leave out brands.** Keep company and product names (Visme, Miro, Collaboard, cloud services, tools…) out of titles, descriptions, labels and sample content.
4. **No logos.** Don't add library packs or shapes that draw a company's or product's logo.

This is a summary of the steps taken, not legal advice. Before selling DigiDraw or its templates commercially, have a lawyer review the list.
