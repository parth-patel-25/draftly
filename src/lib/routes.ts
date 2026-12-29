export const ROUTES = {
  home: "/",
  login: "/login",
  dashboard: "/dashboard",
  shared: "/dashboard?view=shared",
  recent: "/dashboard?view=recent",
  document: (id: string) => `/documents/${id}`,
} as const

export type DashboardView = "all" | "shared" | "recent"

export function parseDashboardView(value: string | string[] | undefined): DashboardView {
  const raw = Array.isArray(value) ? value[0] : value
  return raw === "shared" || raw === "recent" ? raw : "all"
}
