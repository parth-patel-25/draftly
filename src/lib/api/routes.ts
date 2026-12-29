export const API_ROUTES = {
  auth: {
    demo: "/api/auth/demo",
    login: "/api/auth/login",
    logout: "/api/auth/logout",
  },
  documents: {
    base: "/api/documents",
    byId: (id: string) => `/api/documents/${id}`,
    shares: (id: string) => `/api/documents/${id}/shares`,
    shareById: (id: string, shareId: string) =>
      `/api/documents/${id}/shares/${shareId}`,
  },
  uploads: "/api/uploads",
} as const
