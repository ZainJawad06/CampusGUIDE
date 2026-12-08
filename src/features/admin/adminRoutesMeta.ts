export interface AdminSectionMeta {
  readonly slug: string;
  readonly title: string;
}

export const ADMIN_CHILD_SECTIONS: readonly AdminSectionMeta[] = [
  { slug: 'setup', title: 'Setup Wizard' },
  { slug: 'import', title: 'CSV Import' },
  { slug: 'export', title: 'Export' },
  { slug: 'locations', title: 'Locations' },
  { slug: 'journeys', title: 'Journeys' },
  { slug: 'situations', title: 'Situations' },
  { slug: 'ambiguity', title: 'Ambiguity Groups' },
  { slug: 'notices', title: 'Notices' },
  { slug: 'emergency', title: 'Emergency Contacts' },
  { slug: 'overrides', title: 'Overrides' },
  { slug: 'feedback', title: 'Feedback' },
  { slug: 'search-log', title: 'Search Log' },
  { slug: 'settings', title: 'Settings' },
  { slug: 'qr-sheet', title: 'QR Sheet' },
  { slug: 'publish', title: 'Publish' },
] as const;
