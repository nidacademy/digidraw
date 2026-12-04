/**
 * Curated libraries from the community catalog at libraries.excalidraw.com
 * (github.com/excalidraw/excalidraw-libraries, MIT). Files are fetched from the
 * catalog on demand when the user clicks "Add"; nothing is bundled.
 * Generated from the catalog's libraries.json; item counts/sizes as of 2026-11.
 * Packs of company or product logos (cloud providers, DevOps tools, databases…) are left
 * out: logos are trademarks whatever the file's licence. Check a pack's contents before adding it.
 */

export const LIBRARY_CATALOG_URL = 'https://libraries.excalidraw.com';

export interface RecommendedLibrary {
  /** stable key (catalog source path) */
  source: string;
  name: string;
  description: string;
  author: string;
  items: number;
  sizeKb: number;
}

export interface RecommendedGroup {
  title: string;
  libraries: RecommendedLibrary[];
}

export const libraryFileUrl = (source: string) => `${LIBRARY_CATALOG_URL}/libraries/${source}`;

export const RECOMMENDED_LIBRARIES: RecommendedGroup[] = [
  {
    title: "Architecture & design",
    libraries: [
      { source: "rohanp/system-design.excalidrawlib", name: "System Design Components", description: "Components useful in interviews and elsewhere to build high-level system diagrams", author: "Rohan Pithadiya", items: 24, sizeKb: 212 },
      { source: "youritjang/software-architecture.excalidrawlib", name: "Software Architecture", description: "Collection of software architecture components: microservice, database, cache, event bus or pipeline,\u2026", author: "Youri Tjang", items: 7, sizeKb: 43 },
      { source: "dmitry-burnyshev/c4-architecture.excalidrawlib", name: "C4 Architecture", description: "C4 Simon's Brown concept elements based on https://c4model.com/", author: "Dmitry Burnyshev", items: 10, sizeKb: 84 },
      { source: "michelcaradec/cloud-design-patterns.excalidrawlib", name: "Cloud Design Patterns", description: "A collection of cloud design patterns components (as defined in\u2026", author: "Michel Caradec", items: 24, sizeKb: 164 },
      { source: "BjoernKW/UML-ER-library.excalidrawlib", name: "Shapes for UML & ER Diagrams", description: "An opinionated selection of shapes for UML & ER diagrams", author: "BjoernKW", items: 21, sizeKb: 119 },
    ],
  },
  {
    title: "Networking",
    libraries: [
      { source: "dwelle/network-topology-icons.excalidrawlib", name: "Network topology icons", description: "Several of the most common network topology icons", author: "dwelle", items: 10, sizeKb: 139 },
    ],
  },
];
