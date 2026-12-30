import type { DatabaseSync } from "node:sqlite";
export const DB_PATH: string;
export function openWriter(): DatabaseSync;
export function openReader(): DatabaseSync;
