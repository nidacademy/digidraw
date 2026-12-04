/**
 * The Diagram Design category: the boards of the MIT-licensed diagram-design gallery
 * (github.com/cathrynlavery/diagram-design, credited in THIRD_PARTY_NOTICES.md),
 * redrawn in its editorial look with DigiDraw's own text and generic names. Left out
 * on purpose: the two named methods (an author's strategy map, a vendor's data
 * layers). The gallery's animated boards are step-by-step walkthroughs here:
 * numbered slides that Present plays in order.
 * Titles read "Type · subject" so none clashes with a Diagramming board.
 */
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BoardTemplate } from '@/lib/templates';
import { CORE } from '@/lib/diagramDesign/core';
import * as C from '@/lib/diagramDesign/charts';
import * as P from '@/lib/diagramDesign/process';
import * as S from '@/lib/diagramDesign/systems';
import * as T from '@/lib/diagramDesign/threeD';

export const DIAGRAM_DESIGN = 'Diagram Design';

type Entry = [title: string, description: string, build: () => ExcalidrawElement[], steps?: boolean];

const ENTRIES: Entry[] = [
  // The first twelve (once "Editorial").
  ['Architecture · request path', 'Services and stores on grey paper, thin lines, the part doing the real work in orange, a legend strip.', CORE.architecture],
  ['Sequence · sign in and refresh', 'Actors across the top, messages down the page, replies dashed, the key reply in orange.', CORE.sequence],
  ['Flowchart · automate or not', 'Questions as diamonds, actions as boxes, the path to the outcome that matters in orange.', CORE.flowchart],
  ['State machine · order life', 'The states something moves through and the events that move it, one key state marked.', CORE.stateMachine],
  ['Quadrant · impact and effort', 'Work placed by impact and effort on a quiet 2×2, the one to start first in orange.', CORE.priorityMatrix],
  ['Timeline · first two years', 'Milestones spaced by real time, large faded years behind, one turning point in orange.', CORE.timeline],
  ['Layers · web app', 'Numbered layers from people down to disk, the layer that decides the product in orange.', CORE.layers],
  ['Swimlane · publishing', 'One lane per role with hand-offs between them; the step everything waits on is marked.', CORE.swimLanes],
  ['ER · shop data', 'Tables with their columns in mono and one-to-many links, the core table in orange.', CORE.dataModel],
  ['Pyramid · content mix', 'A layered pyramid with how often each level happens beside it, the rare top in orange.', CORE.pyramid],
  ['Bar chart · sprints', 'Grey bars on hairline gridlines, values in mono, one bar coloured to carry the message.', CORE.barChart],
  ['Steps · welcoming a customer', 'Large serif step numbers with a short note each, the turning point in orange.', CORE.steps],
  // Architecture and systems.
  ['Architecture · data lake', 'Sources, ingest, one shared lake, query engines and the tools that read them, in five columns.', S.dataLake],
  ['Architecture · order platform', 'Two apps through one gateway to sign-in, orders and three stores, grouped into edge, core and data.', S.orderPlatform],
  ['Architecture · containment', 'What lives inside what: account, group, networks and private links, with the one line that crosses them.', S.containment],
  ['Architecture · before and after', 'Two snapshots of a system with the numbered list of what changed between them.', S.architectureDelta],
  ['Architecture · current state', 'How a report is made today: exports, spreadsheets and copy-paste, with the bottlenecks marked.', S.itCurrentState],
  ['Architecture · high level', 'Five stages from sources to reports, a scheduler above and identity below.', S.highLevel],
  ['Architecture · high level, banded', 'The same stack with security, orchestration and monitoring as bands beside every stage.', S.highLevelVertical],
  ['Architecture · deployment', 'Edge, cluster and data zones with the version of what runs where, ports on the links.', S.deployment],
  ['Data platform · integration', 'Sources, the platform core and its consumers, with identity and logging running under all of it.', S.dpIntegration],
  ['Data platform · access matrix', 'Roles by platform parts: admin, write, read or none; one cell crosses the boundary.', S.accessMatrix],
  ['Data flow · roles', 'Lanes for roles, numbered steps across, the risky hand-off in orange.', S.dataFlow],
  ['Pattern · paved road', 'The one approved way to production, with a blocked shortcut and the audit trail.', S.pavedRoad],
  ['Pattern · paved road, step by step', 'The paved road as a walkthrough: one slide per stop, played in order by Present.', T.pavedRoadSteps, true],
  ['Pattern · fan-in queue', 'Four sources into one small queue in front of a slow worker; spikes overflow.', S.fanInQueue],
  ['Pattern · fan-in queue, step by step', 'The fan-in queue as a walkthrough: one slide per stage.', T.queueSteps, true],
  ['Pattern · paired trace, step by step', 'Two requests through the same five rules, one rule per slide, until they part ways.', T.policyTraceSteps, true],
  ['Nested · settings', 'Levels inside levels; the inner one inherits everything around it.', S.nested],
  ['Tree · taxonomy', 'One root, three branches, the leaves people ask for, with tier labels.', S.tree],
  ['Tree · block decomposition', 'A system split into numbered blocks that requirements and tests can point at.', S.blockDecomposition],
  ['Org chart · responsibilities', 'A front door routing work to pods and their specialists, gaps kept visible.', S.orgChart],
  ['Dependency · packages', 'Packages in ranks from apps to leaves, the most-used one in orange, a cycle dashed.', S.dependencyGraph],
  ['Dependency · arc diagram', 'Packages on one line, imports as arcs above it; the long arc is the problem.', S.arcDiagram],
  ['Class · payments', 'An interface, the classes that fulfil it and an order that owns its lines.', S.umlClass],
  ['Database schema · shop', 'Tables with key chips, a schema group and delete rules on the links.', S.dbSchema],
  // Processes and plans.
  ['Process · hand-offs', 'Numbered steps across four owner lanes; the step where work waits is marked.', P.processLanes],
  ['Loop · improvement', 'Six steps clockwise around one shared notebook, with an approval gate.', P.loop],
  ['Loop · terminal', 'The improvement loop dressed as a terminal window, for technical decks.', P.loopTerminal],
  ['State · lifecycle', 'A main rail of states, recovery states under it and end states to the side.', P.lifecycle],
  ['Flowchart · lead intake', 'Two ways in, one intake step and a validity check; bad rows go back to be fixed.', P.leadIntake],
  ['Flowchart · request validation', 'Every request is checked before an order is written; failures go back to sign in.', P.requestValidation],
  ['Sequence · token refresh', 'A call, a 401, a fresh token and one retry, with the alternative paths framed.', P.tokenRefresh],
  ['Sequence · delegated sign-in', 'Four parties, nine messages; the code is swapped behind the scenes.', P.signInSequence],
  ['Event flow · command to view', 'Command, recorded event and the view built from it, for three moments in a row.', P.eventFlow],
  ['Quadrant · scenarios', 'Two drivers make four named futures; one is the bet.', P.scenarioMatrix],
  ['Kanban · flow of work', 'Columns with work-in-progress limits; the full column is marked.', P.kanban],
  ['Gantt · plan', 'Tasks by week with the critical path in orange and a today line.', P.gantt],
  ['Schedule network · float', 'Tasks with early and late start and finish; the one with float is marked.', P.scheduleNetwork],
  ['Branches · history', 'Branch lanes with saved changes and merges; the hotfix path in orange.', P.branchGraph],
  ['Fishbone · causes', 'The problem at the head, cause families on the bones, the proven cause marked.', P.fishbone],
  ['Journey · first week', 'Stages, actions, touchpoints and a feeling curve with its low point.', P.journey],
  ['Story map · first release', 'Activities across the top, stories below, sliced into releases.', P.storyMap],
  ['Service blueprint · visit', 'Evidence, customer, front stage, back stage and systems, with the line of visibility.', P.serviceBlueprint],
  ['Traceability · requirement to proof', 'Source, requirement, design and check for each promise; the missing check is marked.', P.traceability],
  ['Procedure chart · expense claim', 'One row per step, who acts in each office, and where the claim waits.', P.procedureChart],
  ['Packet · fields', 'A frame in rows of 32 bits, each field with its bit range.', P.packetStructure],
  ['Pathway · process notation', 'Substances, reactions and the enzymes that help them, inside one compartment.', P.pathway],
  // Charts.
  ['Line chart · trend', 'Three channels over a year, the one that changed in orange with a launch marker.', C.lineChart],
  ['Scatter · correlation', 'Dots for customers, a trend line and the one outlier worth a call.', C.scatterChart],
  ['Bubble · three values', 'Size across, growth up, bubble area for revenue; the best next market marked.', C.bubbleChart],
  ['Beeswarm · distribution', 'Every page as one dot, stacked so none overlap, with the budget line.', C.beeswarm],
  ['Box plot · spread', 'Median, middle half and whiskers per region; the unpredictable one marked.', C.boxPlot],
  ['Bump · ranking', 'Ranks per quarter; the one that climbed to first in orange.', C.bumpChart],
  ['Heatmap · busy hours', 'Requests by weekday and hour; the weekly peak is the orange cell.', C.heatmap],
  ['Marimekko · share of share', 'Column width for segment size, height for the split by plan.', C.marimekko],
  ['Polar · through the year', 'One wedge per month, radius for the value; the peak month in orange.', C.polarChart],
  ['Radar · profile', 'Two profiles over six skills: one broad, one deep.', C.radarChart],
  ['Ridgeline · shifting shape', 'One curve per month, stacked, to show how a distribution moves.', C.ridgeline],
  ['Sankey · flow', 'Trials split by source and by outcome; the path to paying in orange.', C.sankey],
  ['Slopegraph · before and after', 'Two columns, one line per team; the one that fell stands out.', C.slopegraph],
  ['Streamgraph · changing mix', 'Topic layers flowing around a centre line through the year.', C.streamgraph],
  ['Treemap · budget', 'Area for spend; the biggest single line in orange.', C.treemap],
  ['Unit grid · one in a hundred', 'A hundred squares, one per person, with the few that matter coloured.', C.unitGrid],
  ['Venn · overlap', 'Three needs as circles; the small centre is the target.', C.vennDiagram],
  ['Waterfall · bridge', 'From last year to this year in gains and losses; the cost to look at in orange.', C.waterfall],
  // 3D.
  ['Axonometric · office floor', 'A floor plan in 3D with walls cut at desk height and the room under discussion tinted.', T.officePlan],
  ['Axonometric · campus', 'Six buildings around a quad, by phase; the first one in orange.', T.campusPlan],
  ['Axonometric · campus, step by step', 'The campus as a walkthrough: one building per slide.', T.campusSteps, true],
  ['Axonometric · coffee shop', 'A small shop from the door to the seats; the bar in orange.', T.coffeePlan],
  ['Axonometric · coffee shop, step by step', 'The coffee shop as a walkthrough: one area per slide.', T.coffeeSteps, true],
  ['Axonometric · warehouse', 'A fulfilment floor from receiving to shipping; packing in orange.', T.warehousePlan],
  ['Axonometric · warehouse, step by step', 'The warehouse as a walkthrough: one zone per slide, in the order goods move.', T.warehouseSteps, true],
  ['Exploded · app stack', 'Three layers pulled apart with labels; the one that holds the decisions in orange.', T.appStack],
  ['Exploded · assistant stack', 'Five layers under an AI assistant, from interface to secrets.', T.assistantStack],
  ['Exploded · assistant stack, step by step', 'The assistant stack built up one layer per slide.', T.assistantSteps, true],
  ['Exploded · keyboard', 'Keycaps, switches, plate, board and case pulled apart.', T.keyboard],
  ['Exploded · keyboard, step by step', 'The keyboard built up one layer per slide.', T.keyboardSteps, true],
  ['Exploded · phone', 'Display, logic board, battery and housing pulled apart.', T.phone],
  ['Exploded · phone, step by step', 'The phone built up one part per slide.', T.phoneSteps, true],
  ['Exploded · unboxing', 'A boxed product, layer by layer, in the order you see it.', T.unboxing],
  ['Exploded · unboxing, step by step', 'The unboxing one layer per slide, from the lid down.', T.unboxingSteps, true],
];

/** Gives a single-board template's frame the template's title. */
function named(title: string, build: () => ExcalidrawElement[]) {
  return () => {
    const els = build();
    const frames = els.filter(e => e.type === 'frame');
    return frames.length === 1 ? els.map(e => (e.type === 'frame' ? ({ ...e, name: title } as ExcalidrawElement) : e)) : els;
  };
}

export const DIAGRAM_DESIGN_TEMPLATES: BoardTemplate[] = ENTRIES.map(([title, description, build, isSteps]) => ({
  title,
  category: DIAGRAM_DESIGN,
  description,
  thumbnailColor: 'bg-orange-500/10 text-orange-700',
  sizeLabel: isSteps ? 'Walkthrough' : 'Board',
  build: named(title, build),
}));

/** Titles the first twelve had while the category was called Editorial. */
export const OLD_EDITORIAL_TITLES: Record<string, string> = {
  'Editorial Architecture': 'Architecture · request path',
  'Editorial Sequence': 'Sequence · sign in and refresh',
  'Editorial Flowchart': 'Flowchart · automate or not',
  'Editorial State Machine': 'State machine · order life',
  'Editorial Priority Matrix': 'Quadrant · impact and effort',
  'Editorial Timeline': 'Timeline · first two years',
  'Editorial Layer Stack': 'Layers · web app',
  'Editorial Swim Lanes': 'Swimlane · publishing',
  'Editorial Data Model': 'ER · shop data',
  'Editorial Pyramid': 'Pyramid · content mix',
  'Editorial Bar Chart': 'Bar chart · sprints',
  'Editorial Steps': 'Steps · welcoming a customer',
};
