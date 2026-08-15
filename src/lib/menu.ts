import type { SiteMenuItem } from '@/types'

/** Đường dẫn thật của một mục menu. */
export function menuHref(item: SiteMenuItem): string {
  if (item.kind === 'page') return `/${item.ref}`
  if (item.kind === 'post') return `/tin-tuc/${item.ref}`
  return item.ref
}
