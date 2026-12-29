import type { AISettings, Conversation, CreationItem } from './types';
import { buildBackupPayload } from './logic';

const DB_NAME = 'eduzone_ai_db';
const DB_VERSION = 1;
const STORE_CONVERSATIONS = 'conversations';
const STORE_CREATIONS = 'creations';
const SETTINGS_KEY = 'eduzone_ai_settings_v1';

export const DEFAULT_AI_SETTINGS: AISettings = {
  chatModel: 'gemini-3.5-flash-lite',
  imageModel: 'gemini-3.1-flash-lite-image',
  videoModel: 'gemini-omni-1.2-flash',
  ttsModel: 'gemini-3.8-flash-lite-tts',
  transcribeModel: 'gemini-3.5-transcribe',
  thinkingLevel: 'medium',
  systemInstruction: '',
  defaultVoice: 'Kore',
  voiceLanguage: 'id-ID',
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CONVERSATIONS)) {
        const store = db.createObjectStore(STORE_CONVERSATIONS, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CREATIONS)) {
        const store = db.createObjectStore(STORE_CREATIONS, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open local IndexedDB storage.'));
  });
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () =>
          reject(req.error ?? new Error(`IndexedDB operation failed on ${storeName}.`));
        tx.oncomplete = () => db.close();
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error(`IndexedDB transaction failed on ${storeName}.`));
        };
      }),
  );
}

export async function listConversations(): Promise<Conversation[]> {
  const rows = await runTx<Conversation[]>(STORE_CONVERSATIONS, 'readonly', (store) =>
    store.getAll(),
  );
  return (rows ?? []).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveConversation(conversation: Conversation): Promise<void> {
  await runTx(STORE_CONVERSATIONS, 'readwrite', (store) => store.put(conversation));
}

export async function deleteConversationById(id: string): Promise<void> {
  await runTx(STORE_CONVERSATIONS, 'readwrite', (store) => store.delete(id));
}

export async function listCreations(): Promise<CreationItem[]> {
  const rows = await runTx<CreationItem[]>(STORE_CREATIONS, 'readonly', (store) =>
    store.getAll(),
  );
  return (rows ?? []).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveCreation(item: CreationItem): Promise<void> {
  await runTx(STORE_CREATIONS, 'readwrite', (store) => store.put(item));
}

export async function deleteCreationById(id: string): Promise<void> {
  await runTx(STORE_CREATIONS, 'readwrite', (store) => store.delete(id));
}

export async function importAllLocalData(
  conversations: Conversation[],
  creations: CreationItem[],
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_CONVERSATIONS, STORE_CREATIONS], 'readwrite');
    const convStore = tx.objectStore(STORE_CONVERSATIONS);
    const creationStore = tx.objectStore(STORE_CREATIONS);

    for (const c of conversations) {
      convStore.put(c);
    }
    for (const item of creations) {
      creationStore.put(item);
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to import backup into IndexedDB.'));
    };
  });
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_CONVERSATIONS, STORE_CREATIONS], 'readwrite');
    tx.objectStore(STORE_CONVERSATIONS).clear();
    tx.objectStore(STORE_CREATIONS).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear local IndexedDB storage.'));
    };
  });
}

export async function exportBackupJson(): Promise<string> {
  const [conversations, creations] = await Promise.all([
    listConversations(),
    listCreations(),
  ]);
  return JSON.stringify(buildBackupPayload(conversations, creations), null, 2);
}

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_AI_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    return {
      ...DEFAULT_AI_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

export function saveAISettings(settings: AISettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues for small settings
  }
}

export function triggerTextDownload(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
