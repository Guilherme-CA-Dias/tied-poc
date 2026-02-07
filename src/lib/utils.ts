import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Converts various timestamp formats to ISO string
 * Handles Slack timestamps (e.g., "1753303953.454369") and other formats
 */
export function normalizeTimestamp(timestamp: string | number | undefined | null): string {
  if (!timestamp) {
    return new Date().toISOString();
  }

  // If it's already a number or numeric string, handle it
  if (typeof timestamp === 'number' || !isNaN(Number(timestamp))) {
    const num = typeof timestamp === 'number' ? timestamp : parseFloat(timestamp);
    // If it's in seconds (like Slack), convert to milliseconds
    if (num < 10000000000) {
      return new Date(num * 1000).toISOString();
    }
    // Otherwise assume it's already in milliseconds
    return new Date(num).toISOString();
  }

  // If it's already an ISO string or date string, try to parse it
  const date = new Date(timestamp);
  if (!isNaN(date.getTime())) {
    return date.toISOString();
  }

  // Fallback to current time
  return new Date().toISOString();
}

/**
 * Extracts message content from various platform formats
 */
export function extractMessageContent(fields: any, rawFields: any): string {
  if (fields?.text) return String(fields.text);
  if (rawFields?.text) return String(rawFields.text);
  if (fields?.message) return String(fields.message);
  if (rawFields?.message) return String(rawFields.message);
  if (fields?.content) return String(fields.content);
  if (rawFields?.content) return String(rawFields.content);
  return '';
}

/**
 * Extracts sender information from various platform formats
 */
export function extractSenderInfo(fields: any, rawFields: any): { id: string; name: string } {
  const senderId = fields?.ownerId || rawFields?.user?.id || rawFields?.user_id || rawFields?.userId || fields?.userId || 'unknown';
  const senderName = fields?.ownerName || rawFields?.user?.name || rawFields?.user?.real_name || rawFields?.user_name || fields?.userName || 'Unknown User';
  return { id: String(senderId), name: String(senderName) };
}