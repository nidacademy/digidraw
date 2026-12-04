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

Later in December 2026 the owner also removed whole categories: Research & Analysis, Strategy & Planning, Planners & Productivity, Agile Workflows, Meetings & Workshops, Wireframes, Education and Icebreakers & Games (67 templates). The Brainstorming category was removed after that (7 templates). What stays are 26 templates in four categories: Diagramming (fishbone, Venn, org chart, swim lanes, site map, service blueprint, system context, flowchart, user flow), Explainers, Software & Systems and Course, all general methods or DigiDraw's own work.

## Brand names and logos

- **No company or product names in templates.** Software diagrams use generic parts: "Payment provider" (not a payment company), "CI server", "Container build", "Pub/sub cache", "Function", "NoSQL database", "Event bus", "Queue", "File storage". The course templates are generic too ("Search trends tool", "SEO analysis tool", "Discussion forums", "Visual discovery sites", "Assistant Name" in place of a chatbot's name, "cloud storage services" and "social networks and online maps" in the Arabic text).
- **No logo packs in the Library's ✨ suggestions** (`lib/recommendedLibraries.ts`). The community catalog is MIT, but logos are trademarks whatever the file's licence, so packs of cloud, DevOps, database or tool logos were left out (AWS, Azure, Google, Kubernetes, DevOps, technology and software logos, data sources, database, architecture components with Slack/Docker/GitHub logos, Enterprise Integration Patterns). The packs that stay are plain shapes: system design, software architecture, C4, cloud design patterns, UML & ER, network topology. A pack the user installs themselves is their choice.

## Adding templates

1. **Write it from scratch.** Use your own words and draw the board with the builders. Don't copy a screenshot or someone else's wording.
2. **Check the source.** If the method has a branded or trademarked name, is a published canvas under its own licence, or is a model owned by a company or author, leave it out. Renaming it is not enough.
3. **Leave out brands.** Keep company and product names (Visme, Miro, Collaboard, cloud services, tools…) out of titles, descriptions, labels and sample content.
4. **No logos.** Don't add library packs or shapes that draw a company's or product's logo.

This is a summary of the steps taken, not legal advice. Before selling DigiDraw or its templates commercially, have a lawyer review the list.
