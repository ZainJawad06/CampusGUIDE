export interface AdminSectionMeta {
  readonly slug: string;
  readonly title: string;
  readonly minRole?: 'editor' | 'supervisor';
  readonly phase?: '3A' | '3B';
}

export const ADMIN_CHILD_SECTIONS: readonly AdminSectionMeta[] = [
  { slug: 'setup', title: 'Setup Wizard', minRole: 'editor', phase: '3B' },
  { slug: 'import', title: 'CSV Import', minRole: 'editor', phase: '3B' },
  { slug: 'export', title: 'Export', minRole: 'editor', phase: '3B' },
  { slug: 'locations', title: 'Locations', minRole: 'editor', phase: '3A' },
  { slug: 'journeys', title: 'Journeys', minRole: 'editor', phase: '3A' },
  { slug: 'situations', title: 'Situations', minRole: 'editor', phase: '3A' },
  { slug: 'ambiguity', title: 'Ambiguity Groups', minRole: 'editor', phase: '3A' },
  { slug: 'notices', title: 'Notices', minRole: 'editor', phase: '3A' },
  { slug: 'emergency', title: 'Emergency Contacts', minRole: 'editor', phase: '3A' },
  { slug: 'overrides', title: 'Overrides', minRole: 'editor', phase: '3A' },
  { slug: 'feedback', title: 'Feedback', minRole: 'editor', phase: '3A' },
  { slug: 'search-log', title: 'Search Log', minRole: 'editor', phase: '3A' },
  { slug: 'settings', title: 'Settings', minRole: 'editor', phase: '3A' },
  { slug: 'members', title: 'Members', minRole: 'supervisor', phase: '3A' },
  { slug: 'qr-sheet', title: 'QR Sheet', minRole: 'editor', phase: '3B' },
  { slug: 'publish', title: 'Publish', minRole: 'supervisor', phase: '3A' },
] as const;
