import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface LanguageConfig {
  code: string;       // Code affiché dans le header : FR, EN, AR, ES, IT, DE...
  isoCode: string;    // Code ISO 639-1 pour l'API de traduction automatique
  label: string;      // Nom natif de la langue
  dir: "ltr" | "rtl"; // Sens d'écriture
}

/**
 * Registre extensible des langues supportées.
 * Pour ajouter une nouvelle langue, ajoutez simplement une ligne ici.
 */
export const SUPPORTED_LANGUAGES: LanguageConfig[] = [
  { code: "FR", isoCode: "fr", label: "Français", dir: "ltr" },
  { code: "EN", isoCode: "en", label: "English", dir: "ltr" },
  { code: "AR", isoCode: "ar", label: "العربية", dir: "rtl" },
  { code: "ES", isoCode: "es", label: "Español", dir: "ltr" },
  { code: "IT", isoCode: "it", label: "Italiano", dir: "ltr" },
  { code: "DE", isoCode: "de", label: "Deutsch", dir: "ltr" },
];

export type LanguageCode = string;

const STATIC_DICTIONARY: Record<string, Record<string, string>> = {
  FR: {
    "Tableau de bord": "Tableau de bord",
    "Nouveau client": "Nouveau client",
    "Nouveau dossier": "Nouveau dossier",
    "Nom complet": "Nom complet",
    "Passeport": "Passeport",
    "Nationalit?": "Nationalit?",
    "Destination": "Destination",
    "Statut": "Statut",
    "Actions": "Actions",
    "Rechercher": "Rechercher",
    "Filtrer": "Filtrer",
    "Enregistrer": "Enregistrer",
    "Annuler": "Annuler",
    "Supprimer": "Supprimer",
    "Modifier": "Modifier",
    "D?tails": "D?tails",
    "nav.home": "Accueil",
    "nav.clients": "Clients",
    "nav.pipeline": "Pipeline Visa",
    "nav.groups": "Groupes",
    "nav.appointments": "Rendez-vous",
    "nav.billing": "Facturation",
    "nav.compliance": "Conformité",
    "nav.audit": "Journal d'Audit",
    "header.logout": "Déconnexion",
    "header.theme.light": "Passer en mode clair",
    "header.theme.dark": "Passer en mode sombre",
    "header.users": "Utilisateurs",
    "header.language": "Changer de langue",
    "header.openMenu": "Ouvrir le menu de navigation",
  },
  EN: {
    "Tableau de bord": "Dashboard",
    "Nouveau client": "New Client",
    "Nouveau dossier": "New Application",
    "Nom complet": "Full Name",
    "Passeport": "Passport",
    "Nationalit?": "Nationality",
    "Destination": "Destination",
    "Statut": "Status",
    "Actions": "Actions",
    "Rechercher": "Search",
    "Filtrer": "Filter",
    "Enregistrer": "Save",
    "Annuler": "Cancel",
    "Supprimer": "Delete",
    "Modifier": "Edit",
    "D?tails": "Details",
    "nav.home": "Home",
    "nav.clients": "Clients",
    "nav.pipeline": "Visa Pipeline",
    "nav.groups": "Groups",
    "nav.appointments": "Appointments",
    "nav.billing": "Billing",
    "nav.compliance": "Compliance",
    "nav.audit": "Audit Log",
    "header.logout": "Sign out",
    "header.theme.light": "Switch to light mode",
    "header.theme.dark": "Switch to dark mode",
    "header.users": "Users",
    "header.language": "Switch language",
    "header.openMenu": "Open navigation menu",
  },
  AR: {
    "Tableau de bord": "???? ???????",
    "Nouveau client": "???? ????",
    "Nouveau dossier": "??? ????",
    "Nom complet": "????? ??????",
    "Passeport": "???? ?????",
    "Nationalit?": "???????",
    "Destination": "??????",
    "Statut": "??????",
    "Actions": "?????????",
    "Rechercher": "???",
    "Filtrer": "?????",
    "Enregistrer": "???",
    "Annuler": "?????",
    "Supprimer": "???",
    "Modifier": "?????",
    "D?tails": "????????",
    "nav.home": "الرئيسية",
    "nav.clients": "العملاء",
    "nav.pipeline": "ملفات التأشيرة",
    "nav.groups": "المجموعات",
    "nav.appointments": "المواعيد",
    "nav.billing": "الفوترة",
    "nav.compliance": "الامتثال",
    "nav.audit": "سجل التدقيق",
    "header.logout": "تسجيل الخروج",
    "header.theme.light": "الوضع النهاري",
    "header.theme.dark": "الوضع الليلي",
    "header.users": "المستخدمون",
    "header.language": "تغيير اللغة",
    "header.openMenu": "فتح قائمة التنقل",
  },
  ES: {
    "Tableau de bord": "Panel de control",
    "Nouveau client": "Nuevo cliente",
    "Nouveau dossier": "Nuevo expediente",
    "Nom complet": "Nombre completo",
    "Passeport": "Pasaporte",
    "Nationalit?": "Nacionalidad",
    "Destination": "Destino",
    "Statut": "Estado",
    "Actions": "Acciones",
    "Rechercher": "Buscar",
    "Filtrer": "Filtrar",
    "Enregistrer": "Guardar",
    "Annuler": "Cancelar",
    "Supprimer": "Eliminar",
    "Modifier": "Editar",
    "D?tails": "Detalles",
    "nav.home": "Inicio",
    "nav.clients": "Clientes",
    "nav.pipeline": "Pipeline Visa",
    "nav.groups": "Grupos",
    "nav.appointments": "Citas",
    "nav.billing": "Facturación",
    "nav.compliance": "Cumplimiento",
    "nav.audit": "Auditoría",
    "header.logout": "Cerrar sesión",
    "header.theme.light": "Modo claro",
    "header.theme.dark": "Modo oscuro",
    "header.users": "Usuarios",
    "header.language": "Cambiar idioma",
    "header.openMenu": "Abrir menú",
  },
  IT: {
    "Tableau de bord": "Dashboard",
    "Nouveau client": "Nuovo cliente",
    "Nouveau dossier": "Nuova pratica",
    "Nom complet": "Nome completo",
    "Passeport": "Passaporto",
    "Nationalit?": "Nazionalit?",
    "Destination": "Destinazione",
    "Statut": "Stato",
    "Actions": "Azioni",
    "Rechercher": "Cerca",
    "Filtrer": "Filtra",
    "Enregistrer": "Salva",
    "Annuler": "Annulla",
    "Supprimer": "Elimina",
    "Modifier": "Modifica",
    "D?tails": "Dettagli",
    "nav.home": "Home",
    "nav.clients": "Clienti",
    "nav.pipeline": "Pipeline Visti",
    "nav.groups": "Gruppi",
    "nav.appointments": "Appuntamenti",
    "nav.billing": "Fatturazione",
    "nav.compliance": "Conformità",
    "nav.audit": "Registro Audit",
    "header.logout": "Disconnetti",
    "header.theme.light": "Modalità chiara",
    "header.theme.dark": "Modalità scura",
    "header.users": "Utenti",
    "header.language": "Cambia lingua",
    "header.openMenu": "Apri menu",
  },
  DE: {
    "Tableau de bord": "Dashboard",
    "Nouveau client": "Neuer Kunde",
    "Nouveau dossier": "Neuer Antrag",
    "Nom complet": "Vollst?ndiger Name",
    "Passeport": "Reisepass",
    "Nationalit?": "Staatsangeh?rigkeit",
    "Destination": "Reiseziel",
    "Statut": "Status",
    "Actions": "Aktionen",
    "Rechercher": "Suchen",
    "Filtrer": "Filtern",
    "Enregistrer": "Speichern",
    "Annuler": "Abbrechen",
    "Supprimer": "L?schen",
    "Modifier": "Bearbeiten",
    "D?tails": "Details",
    "nav.home": "Startseite",
    "nav.clients": "Kunden",
    "nav.pipeline": "Visum-Pipeline",
    "nav.groups": "Gruppen",
    "nav.appointments": "Termine",
    "nav.billing": "Abrechnung",
    "nav.compliance": "Compliance",
    "nav.audit": "Audit-Protokoll",
    "header.logout": "Abmelden",
    "header.theme.light": "Heller Modus",
    "header.theme.dark": "Dunkler Modus",
    "header.users": "Benutzer",
    "header.language": "Sprache wechseln",
    "header.openMenu": "Menü öffnen",
  },
};

interface LanguageContextValue {
  language: LanguageCode;
  currentConfig: LanguageConfig;
  nextConfig: LanguageConfig;
  cycleLanguage: () => void;
  setLanguage: (lang: LanguageCode) => void;
  t: (keyOrText: string, fallbackText?: string) => string;
  dir: "ltr" | "rtl";
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_KEY = "visa_crm_language";
const AUTO_CACHE_KEY = "visa_crm_i18n_auto_cache_v1";

type AutoCache = Record<string, Record<string, string>>;

function loadAutoCache(): AutoCache {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(AUTO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as AutoCache) : {};
  } catch {
    return {};
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    if (typeof window === "undefined") return "FR";
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved) ? saved : "FR";
  });

  const [autoCache, setAutoCache] = useState<AutoCache>(loadAutoCache);
  const pendingRef = useRef<Set<string>>(new Set());

  const currentIndex = Math.max(
    0,
    SUPPORTED_LANGUAGES.findIndex((l) => l.code === language)
  );
  const currentConfig = SUPPORTED_LANGUAGES[currentIndex] ?? SUPPORTED_LANGUAGES[0];
  const nextConfig =
    SUPPORTED_LANGUAGES[(currentIndex + 1) % SUPPORTED_LANGUAGES.length] ?? SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, currentConfig.code);
      document.documentElement.lang = currentConfig.isoCode;
      document.documentElement.dir = currentConfig.dir;
    }
  }, [currentConfig]);

  const cycleLanguage = useCallback(() => {
    setLanguageState(nextConfig.code);
  }, [nextConfig.code]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    if (SUPPORTED_LANGUAGES.some((l) => l.code === lang)) {
      setLanguageState(lang);
    }
  }, []);

  /**
   * Traduit automatiquement une clé ou un texte français brut (ex. nouvelle section ajoutée)
   * et met en cache la traduction dans localStorage pour les prochains rendus.
   */
  const translateDynamically = useCallback(
    (sourceText: string, targetLang: LanguageConfig) => {
      const cacheKey = `${targetLang.code}::${sourceText}`;
      if (pendingRef.current.has(cacheKey)) return;
      pendingRef.current.add(cacheKey);

      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=${encodeURIComponent(
        targetLang.isoCode
      )}&dt=t&q=${encodeURIComponent(sourceText)}`;

      fetch(url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const translated = Array.isArray(data?.[0])
            ? data[0].map((chunk: unknown[]) => (Array.isArray(chunk) ? chunk[0] : "")).join("")
            : null;

          if (translated && translated.trim()) {
            setAutoCache((prev) => {
              const updated: AutoCache = {
                ...prev,
                [targetLang.code]: {
                  ...(prev[targetLang.code] ?? {}),
                  [sourceText]: translated.trim(),
                },
              };
              try {
                window.localStorage.setItem(AUTO_CACHE_KEY, JSON.stringify(updated));
              } catch {
                // Ignorer si quota localStorage plein
              }
              return updated;
            });
          }
        })
        .catch(() => {
          // En mode hors-ligne, conserver le texte source sans bloquer l'interface
        })
        .finally(() => {
          pendingRef.current.delete(cacheKey);
        });
    },
    []
  );

  const t = useCallback(
    (keyOrText: string, fallbackText?: string): string => {
      // 1. Dictionnaire statique pour la langue active
      const direct = STATIC_DICTIONARY[currentConfig.code]?.[keyOrText];
      if (direct) return direct;

      // 2. Déterminer le texte source français (soit depuis STATIC_DICTIONARY["FR"], soit le libellé brut passé en argument)
      const frenchSource =
        STATIC_DICTIONARY.FR?.[keyOrText] ?? fallbackText ?? keyOrText;

      if (currentConfig.code === "FR") {
        return frenchSource;
      }

      // 3. Cache dynamique déjà traduit pour une nouvelle section
      const cached = autoCache[currentConfig.code]?.[frenchSource];
      if (cached) return cached;

      // 4. Déclencher la traduction automatique en arrière-plan pour cette nouvelle section
      if (typeof window !== "undefined") {
        queueMicrotask(() => translateDynamically(frenchSource, currentConfig));
      }

      return frenchSource;
    },
    [currentConfig, autoCache, translateDynamically]
  );

  return (
    <LanguageContext.Provider
      value={{
        language: currentConfig.code,
        currentConfig,
        nextConfig,
        cycleLanguage,
        setLanguage,
        t,
        dir: currentConfig.dir,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
