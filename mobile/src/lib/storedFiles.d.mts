// Tipos de storedFiles.mjs (copia de supabase/functions/_shared/storedFiles.mjs).
export const FILE_BUCKET: string;
export const FILE_REF_PREFIX: string;
export const FILE_MODULES: string[];
export function isFileRef(value: unknown): value is string;
export function isDataUrl(value: unknown): value is string;
export function isHttpsUrl(value: unknown): value is string;
export function isFileValue(value: unknown): boolean;
export function isImageValue(value: unknown): boolean;
export function fileRef(bucket: string, path: string): string;
export function parseFileRef(ref: unknown): { bucket: string; path: string } | null;
export function signFileRefs<T>(db: any, value: T, expiresIn?: number): Promise<T>;
export function signedFileUrl(db: any, value: unknown, options?: { expiresIn?: number; download?: string }): Promise<string>;
export function collectFileRefs(value: unknown, out?: Set<string>): Set<string>;
