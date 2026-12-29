import type {
  Conversation,
  CreationCategory,
  CreationItem,
  EduZoneBackupPayload,
} from './types.ts';

export function deriveConversationTitle(firstPrompt: string, maxLen = 48): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export function formatConversationAsMarkdown(conversation: Conversation): string {
  const header = [
    `# ${conversation.title}`,
    '',
    `- **Model:** ${conversation.model}`,
    `- **Updated:** ${new Date(conversation.updatedAt).toISOString()}`,
    '',
    '---',
    '',
  ];

  const body = conversation.messages.map((msg) => {
    const roleLabel = msg.role === 'user' ? 'User' : `EduZone AI (${msg.model ?? conversation.model})`;
    const attLine =
      msg.attachments && msg.attachments.length > 0
        ? `\n\n_Attachments: ${msg.attachments.map((a) => a.name).join(', ')}_`
        : '';
    return `## ${roleLabel}\n\n${msg.content}${attLine}`;
  });

  return [...header, ...body].join('\n\n');
}

export function buildBackupPayload(
  conversations: Conversation[],
  creations: CreationItem[],
): EduZoneBackupPayload {
  return {
    app: 'eduzone-ai',
    version: 1,
    exportedAt: new Date().toISOString(),
    conversations,
    creations,
  };
}

export function parseAndValidateBackup(
  rawJson: string,
): { ok: true; payload: EduZoneBackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Backup file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }

  const obj = parsed as Partial<EduZoneBackupPayload>;
  if (obj.app !== 'eduzone-ai' || obj.version !== 1) {
    return {
      ok: false,
      error: 'Unrecognized backup format. Expected an EduZone AI v1 backup file.',
    };
  }

  if (!Array.isArray(obj.conversations) || !Array.isArray(obj.creations)) {
    return {
      ok: false,
      error: 'Backup file is missing conversations or creations arrays.',
    };
  }

  const validConversations: Conversation[] = obj.conversations.filter(
    (c): c is Conversation =>
      Boolean(
        c &&
          typeof c === 'object' &&
          typeof c.id === 'string' &&
          typeof c.title === 'string' &&
          Array.isArray(c.messages),
      ),
  );

  const validCategories = new Set<CreationCategory>([
    'conversation',
    'image',
    'video',
    'document',
    'audio',
  ]);

  const validCreations: CreationItem[] = obj.creations.filter(
    (item): item is CreationItem =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          validCategories.has(item.category),
      ),
  );

  return {
    ok: true,
    payload: {
      app: 'eduzone-ai',
      version: 1,
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      conversations: validConversations,
      creations: validCreations,
    },
  };
}

export function filterConversations(
  conversations: Conversation[],
  query: string,
): Conversation[] {
  const q = query.trim().toLowerCase();
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  if (!q) return sorted;

  return sorted.filter((c) => {
    if (c.title.toLowerCase().includes(q)) return true;
    return c.messages.some((m) => m.content.toLowerCase().includes(q));
  });
}

export function filterCreations(
  creations: CreationItem[],
  query: string,
  category: CreationCategory | 'all',
): CreationItem[] {
  const q = query.trim().toLowerCase();
  return [...creations]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      const haystack = `${item.title} ${item.prompt ?? ''} ${item.textContent ?? ''} ${item.model ?? ''}`.toLowerCase();
      return haystack.includes(q);
    });
}

export function formatBytes(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeDownloadFilename(name: string, fallback = 'eduzone-ai'): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function stripDataUrlPrefix(input: string): string {
  const marker = ';base64,';
  const idx = input.indexOf(marker);
  if (input.startsWith('data:') && idx !== -1) {
    return input.slice(idx + marker.length);
  }
  return input;
}
