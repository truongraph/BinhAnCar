import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Gộp className (clsx + tailwind-merge) - dùng khắp UI. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
