import { toAvatarImage } from './avatar-image.js';

/** One kind of file an entity can have. */
export interface FileRule {
  /** What it belongs to, and what it is for: saved on every row, so don't rename them. */
  ownerType: string;
  purpose: string;
  /** A new file replaces the previous one. False keeps them all. */
  single: boolean;
  /** Of the stored file, which prepare() makes. */
  extension: string;
  mimeType: string;
  /** In the background. Null when the file turns out to be unusable. */
  prepare(upload: Buffer): Promise<Buffer | null>;
}

export const USER_AVATAR: FileRule = {
  ownerType: 'user',
  purpose: 'avatar',
  single: true,
  extension: 'webp',
  mimeType: 'image/webp',
  prepare: toAvatarImage,
};

/** Add a rule here to give any other entity files. */
const FILE_RULES = [USER_AVATAR];

export function findRule(ownerType: string, purpose: string): FileRule {
  const rule = FILE_RULES.find(
    (each) => each.ownerType === ownerType && each.purpose === purpose,
  );
  if (!rule) throw new Error(`No file rule for ${ownerType}.${purpose}`);
  return rule;
}
