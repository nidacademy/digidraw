import { WhiteboardElement, WhiteboardProject } from '@/types/whiteboard';

const STORAGE_KEY = 'archdraw_boards_v3';
const CURRENT_BOARD_KEY = 'archdraw_current_board_id_v3';
const CURRENT_SCREEN_KEY = 'archdraw_current_screen_v3';

export const TEMPLATES: Omit<WhiteboardProject, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'Microservices Architecture',
    category: 'Software Architecture',
    thumbnailColor: 'bg-indigo-500/10 text-indigo-500',
    isFavorite: true,
    viewState: { panX: 100, panY: 100, zoom: 1 },
    elements: [
      {
        id: 'el-1',
        type: 'client',
        x: 50,
        y: 200,
        width: 120,
        height: 80,
        angle: 0,
        strokeColor: '#3b82f6',
        backgroundColor: '#eff6ff',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'Web & Mobile Client',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 12345
      },
      {
        id: 'el-2',
        type: 'server',
        x: 280,
        y: 180,
        width: 140,
        height: 100,
        angle: 0,
        strokeColor: '#8b5cf6',
        backgroundColor: '#f5f3ff',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'API Gateway / Auth',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 12346
      },
      {
        id: 'el-3',
        type: 'db',
        x: 550,
        y: 180,
        width: 130,
        height: 100,
        angle: 0,
        strokeColor: '#ef4444',
        backgroundColor: '#fef2f2',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'PostgreSQL Cluster',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 12347
      }
    ]
  },
  {
    title: 'OAuth 2.0 Authorization Flow',
    category: 'API Workflows',
    thumbnailColor: 'bg-emerald-500/10 text-emerald-500',
    isFavorite: true,
    viewState: { panX: 100, panY: 100, zoom: 1 },
    elements: [
      {
        id: 'auth-1',
        type: 'rectangle',
        x: 100,
        y: 100,
        width: 140,
        height: 60,
        angle: 0,
        strokeColor: '#0284c7',
        backgroundColor: '#e0f2fe',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: '1. User Browser',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 2001
      },
      {
        id: 'auth-2',
        type: 'rectangle',
        x: 350,
        y: 100,
        width: 140,
        height: 60,
        angle: 0,
        strokeColor: '#16a34a',
        backgroundColor: '#dcfce7',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: '2. App Client',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 2002
      },
      {
        id: 'auth-3',
        type: 'rectangle',
        x: 600,
        y: 100,
        width: 150,
        height: 60,
        angle: 0,
        strokeColor: '#9333ea',
        backgroundColor: '#f3e8ff',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: '3. Auth Server',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 2003
      }
    ]
  },
  {
    title: 'AWS Serverless Event-Driven System',
    category: 'System Design',
    thumbnailColor: 'bg-amber-500/10 text-amber-500',
    isFavorite: false,
    viewState: { panX: 100, panY: 100, zoom: 1 },
    elements: [
      {
        id: 'aws-1',
        type: 'cloud',
        x: 100,
        y: 150,
        width: 140,
        height: 90,
        angle: 0,
        strokeColor: '#d97706',
        backgroundColor: '#fef3c7',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'Amazon S3 & CDN',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 3001
      },
      {
        id: 'aws-2',
        type: 'server',
        x: 340,
        y: 150,
        width: 140,
        height: 90,
        angle: 0,
        strokeColor: '#2563eb',
        backgroundColor: '#dbeafe',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'AWS Lambda Functions',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 3002
      }
    ]
  },
  {
    title: 'E-Commerce PostgreSQL Schema',
    category: 'Database Diagrams',
    thumbnailColor: 'bg-rose-500/10 text-rose-500',
    isFavorite: false,
    viewState: { panX: 100, panY: 100, zoom: 1 },
    elements: [
      {
        id: 'db-1',
        type: 'db',
        x: 150,
        y: 120,
        width: 160,
        height: 120,
        angle: 0,
        strokeColor: '#e11d48',
        backgroundColor: '#ffe4e6',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'Users (id, email, password_hash)',
        fontSize: 13,
        fontFamily: 'hand',
        seed: 4001
      },
      {
        id: 'db-2',
        type: 'db',
        x: 400,
        y: 120,
        width: 160,
        height: 120,
        angle: 0,
        strokeColor: '#e11d48',
        backgroundColor: '#ffe4e6',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'Orders (id, user_id, total, status)',
        fontSize: 13,
        fontFamily: 'hand',
        seed: 4002
      }
    ]
  },
  {
    title: 'Mobile App Wireframe Flow',
    category: 'Wireframes',
    thumbnailColor: 'bg-purple-500/10 text-purple-500',
    isFavorite: false,
    viewState: { panX: 100, panY: 100, zoom: 1 },
    elements: [
      {
        id: 'wf-1',
        type: 'rectangle',
        x: 100,
        y: 100,
        width: 160,
        height: 280,
        angle: 0,
        strokeColor: '#7c3aed',
        backgroundColor: '#f3e8ff',
        fillStyle: 'solid',
        strokeWidth: 'thin',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'Login Screen',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 5001
      }
    ]
  },
  {
    title: 'Product Launch Mind Map',
    category: 'Mind Maps',
    thumbnailColor: 'bg-teal-500/10 text-teal-500',
    isFavorite: false,
    viewState: { panX: 100, panY: 100, zoom: 1 },
    elements: [
      {
        id: 'mm-1',
        type: 'ellipse',
        x: 300,
        y: 180,
        width: 160,
        height: 100,
        angle: 0,
        strokeColor: '#0d9488',
        backgroundColor: '#ccfbf1',
        fillStyle: 'solid',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        text: 'Product Launch 2026',
        fontSize: 14,
        fontFamily: 'hand',
        seed: 6001
      }
    ]
  }
];

const INITIAL_PROJECTS: WhiteboardProject[] = TEMPLATES.map((t, idx) => ({
  ...t,
  id: `proj-${idx + 1}`,
  createdAt: 1700000000000 - 86400000 * (idx + 1),
  updatedAt: 1700000000000 - 3600000 * idx,
}));

export function getStoredProjects(): WhiteboardProject[] {
  if (typeof window === 'undefined') return INITIAL_PROJECTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PROJECTS));
      return INITIAL_PROJECTS;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load projects:', e);
    return INITIAL_PROJECTS;
  }
}

export function saveStoredProjects(projects: WhiteboardProject[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch (e) {
    console.error('Failed to save projects:', e);
  }
}

export function getStoredCurrentBoardId(): string {
  if (typeof window === 'undefined') return 'proj-1';
  try {
    return localStorage.getItem(CURRENT_BOARD_KEY) || 'proj-1';
  } catch (e) {
    return 'proj-1';
  }
}

export function saveStoredCurrentBoardId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CURRENT_BOARD_KEY, id);
  } catch (e) {
    console.error('Failed to save current board id:', e);
  }
}

export function getStoredCurrentScreen(): string {
  if (typeof window === 'undefined') return 'home';
  try {
    return localStorage.getItem(CURRENT_SCREEN_KEY) || 'home';
  } catch (e) {
    return 'home';
  }
}

export function saveStoredCurrentScreen(screen: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CURRENT_SCREEN_KEY, screen);
  } catch (e) {
    console.error('Failed to save current screen:', e);
  }
}
