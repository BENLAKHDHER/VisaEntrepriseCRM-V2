export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
  },
  clients: {
    all: ["clients"] as const,
    list: (filters: Record<string, unknown>) => ["clients", "list", filters] as const,
    detail: (clientId: string) => ["clients", "detail", clientId] as const,
  },
  visas: {
    all: ["visa-applications"] as const,
    list: (filters: Record<string, unknown>) => ["visa-applications", "list", filters] as const,
    detail: (visaId: string) => ["visa-applications", "detail", visaId] as const,
    checklist: (visaId: string) => ["visa-applications", "checklist", visaId] as const,
  },
  appointments: {
    all: ["appointments"] as const,
    slotAlerts: ["slot-alerts"] as const,
  },
};