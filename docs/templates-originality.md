# Templates Library: where the templates come from

Skairo's framework templates (`lib/frameworkTemplates.ts`) were planned by looking at which *kinds* of boards other whiteboard products offer (Boardmix, Collaboard, Visme). Nothing was copied from those sites:

- **No artwork.** No images, icons or illustrations were downloaded or traced. Every board is drawn by our own code from rectangles, ellipses, lines and text (`Board` in `frameworkTemplates.ts`).
- **No text.** Titles, descriptions, hints and sample notes were written for Skairo. Only the generic names of well-known methods (SWOT, Kanban, retrospective…) are shared, and those belong to no one.
- **No layouts.** Each layout comes from our own builders (`areas`, `columns`, `table`, `timeline`, `fishbone`, `venn`, `tree`) and our own colour tones (`TONES`, from the MIT-licensed open-color palette).

## Explainer sheets

The explainer templates and the Explainer pieces pack follow a general visual style the user collected as reference images in `design-refs/`: hand-drawn tall pages with section labels, cards, icon columns and a takeaway box. Those images belong to their creator (AiTechWorlds) and are kept only as private reference. `design-refs/` is gitignored, so it is never published. From them we took only the general style, which is common to many educational infographics. The topics, all text, the layouts and the icons (system emoji) are Skairo's own, and none of their branding appears.

## AI Script and storyboards

The idea of planning explainer videos scene by scene, and of teaching the AI your own writing style from sample scripts, came from a public guide the user shared. Storyboards and style guides are common practice. Skairo's prompts (`lib/aiScript.ts`), the storyboard layout (`lib/storyboard.ts`) and the example storyboard were written from scratch; nothing from that page was copied.

## Methods versus names

A method (asking "why?" five times, sorting tasks by urgency and importance) is an idea. Copyright doesn't cover ideas, only a specific drawing or text, so anyone can make a board for a method. Some names and some published layouts are owned by someone, though. Those templates were given our own names and, where the layout itself is the protected part, our own layout:

| Well-known name | Owner / licence | Skairo template |
|---|---|---|
| Business Model Canvas | Strategyzer, CC BY-SA | Business Model Overview (nine questions, own 3 × 3 layout) |
| Lean Canvas | Ash Maurya / LEANSTACK, CC BY-SA | Startup Plan on a Page (own blocks and layout) |
| Value Proposition Canvas | Strategyzer | Offer & Customer Fit (row-by-row table) |
| Lean UX Canvas | Jeff Gothelf | Product Hypothesis Board (own 3-stage layout) |
| Planning Poker | trademark (Mountain Goat Software) | Estimation Cards |
| Six Thinking Hats | trademark (de Bono) | Six Viewpoints (no hats, own colours) |
| Golden Circle | associated with Simon Sinek | Purpose Circles |
| BCG Matrix | company name (Boston Consulting Group) | Growth-Share Matrix |

## Adding templates

1. **Write it from scratch.** Use your own words and draw the board with the builders. Don't copy a screenshot or someone else's wording.
2. **Check the name.** If the method has a branded or trademarked name, or a published canvas under its own licence, give it a descriptive name instead and design the layout yourself.
3. **Leave out brands.** Keep company and product names (Visme, Miro, Collaboard…) out of titles, descriptions and sample content.

This is a summary of the steps taken, not legal advice. Before selling Skairo or its templates commercially, have a lawyer review the list.
