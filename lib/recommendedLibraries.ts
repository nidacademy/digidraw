/**
 * Curated libraries from the community catalog at libraries.excalidraw.com
 * (github.com/excalidraw/excalidraw-libraries, MIT). Files are fetched from the
 * catalog on demand when the user clicks "Add"; nothing is bundled.
 * Generated from the catalog's libraries.json; item counts/sizes as of 2026-11.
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
      { source: "anna-pastushko/architecture-diagram-components.excalidrawlib", name: "Architecture diagram components", description: "Collection of common components for architecture diagrams", author: "Anna Pastushko", items: 11, sizeKb: 95 },
      { source: "dmitry-burnyshev/c4-architecture.excalidrawlib", name: "C4 Architecture", description: "C4 Simon's Brown concept elements based on https://c4model.com/", author: "Dmitry Burnyshev", items: 10, sizeKb: 84 },
      { source: "michelcaradec/cloud-design-patterns.excalidrawlib", name: "Cloud Design Patterns", description: "A collection of cloud design patterns components (as defined in\u2026", author: "Michel Caradec", items: 24, sizeKb: 164 },
      { source: "stuc2010/enterprise-integration-patterns.excalidrawlib", name: "Enterprise Integration Patterns", description: "Mostly complete representation of the icons from the excellent Enterprise Integration Patterns book by\u2026", author: "Stuart Campbell", items: 42, sizeKb: 295 },
      { source: "BjoernKW/UML-ER-library.excalidrawlib", name: "Shapes for UML & ER Diagrams", description: "An opinionated selection of shapes for UML & ER diagrams", author: "BjoernKW", items: 21, sizeKb: 119 },
    ],
  },
  {
    title: "Cloud providers",
    libraries: [
      { source: "husainkhambaty/aws-simple-icons.excalidrawlib", name: "AWS Simple Icons", description: "A collection of AWS Simple Icons with 3 different flavours (Monochrome, Colour and Colour with\u2026", author: "husainkhambaty", items: 17, sizeKb: 63 },
      { source: "slobodan/aws-serverless.excalidrawlib", name: "AWS Serverless Icons", description: "A collection of icons of AWS serverless services", author: "Slobodan Stojanovi\u0107", items: 15, sizeKb: 160 },
      { source: "youritjang/azure-cloud-services.excalidrawlib", name: "Azure cloud services icons", description: "Collection of icons from different Azure cloud services", author: "Youri Tjang", items: 19, sizeKb: 137 },
      { source: "mguidoti/google-icons.excalidrawlib", name: "Google Icons", description: "Icons for all Google Cloud Platform and Google Workspace products", author: "Marcus Guidoti", items: 139, sizeKb: 4800 },
    ],
  },
  {
    title: "Infrastructure & DevOps",
    libraries: [
      { source: "lowess/kubernetes-icons-set.excalidrawlib", name: "Kubernetes Icons Set", description: "These icons are a way to standardize Kubernetes architecture diagrams for presentation", author: "Lowess", items: 19, sizeKb: 177 },
      { source: "markopolo123/dev_ops.excalidrawlib", name: "Dev Ops Icons", description: "A collection of icons for Dev Ops work, including the hashistack: Nomad, Consul, Vault and Packer;\u2026", author: "Mark Sharpley", items: 29, sizeKb: 861 },
      { source: "maeddes/technology-logos.excalidrawlib", name: "Technology Logos", description: "Collection of technology logos mostly from the cloud-native space", author: "Matthias Haeussler", items: 18, sizeKb: 248 },
      { source: "drwnio/drwnio.excalidrawlib", name: "Software Logos", description: "Software architecture logos: archive, database, docker, JSON, Kubernetes, load balancer, Postgres, Redis,\u2026", author: "drwnio.polyrand.net", items: 18, sizeKb: 180 },
      { source: "dwelle/network-topology-icons.excalidrawlib", name: "Network topology icons", description: "Several of the most common network topology icons", author: "dwelle", items: 10, sizeKb: 139 },
      { source: "oehrlis/db-eng.excalidrawlib", name: "Database", description: "A collection of icons and graphics for drawing database infrastructures in the cloud and on-premises", author: "Stefan Oehrli", items: 39, sizeKb: 594 },
      { source: "kvchitrapu/data-sources.excalidrawlib", name: "Data sources", description: "Data sources, protocols, apis, and sinks - USB, email, FTP, kafka, GraphQL, databases, RESTful interfaces", author: "Kishore", items: 6, sizeKb: 121 },
    ],
  },
];
