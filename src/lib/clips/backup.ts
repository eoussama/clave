import type { TClip } from "./model";
import type { TTheme } from "./settings";



/** Identifies a Clave backup file. */
export const BACKUP_APP = "clave";
export const BACKUP_VERSION = 1;

export type TBackupClip = {
  id: string;
  title: string;
  content: string;
  tags: Array<string>;
  sensitive: boolean;
  createdAt: number;
  updatedAt: number;
  keepOnDevice: boolean;
};

export type TBackup = {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  clips: Array<TBackupClip>;
  /** The settings worth carrying over. The PIN is never exported. */
  settings: { theme: TTheme };
};

/**
 * Builds a full backup: every clip with all its details, and the appearance.
 *
 * @param clips The clips.
 * @param settings The settings to carry over.
 * @param settings.theme The color scheme.
 * @param now When the backup is made.
 * @returns The backup, ready for `JSON.stringify`.
 */
export function toBackup(clips: ReadonlyArray<TClip>, settings: { theme: TTheme }, now: Date): TBackup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    clips: clips.map(clip => ({
      id: clip.id,
      title: clip.title,
      content: clip.content,
      tags: [...clip.tags],
      sensitive: clip.sensitive,
      createdAt: clip.createdAt,
      updatedAt: clip.updatedAt,
      keepOnDevice: clip.keepOnDevice,
    })),
    settings: { theme: settings.theme },
  };
}

/**
 * Names a backup after the day it was made, in local time.
 *
 * @param now When the backup is made.
 * @returns For example `clave-2026-12-02.json`.
 */
export function backupName(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");

  return `clave-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}
