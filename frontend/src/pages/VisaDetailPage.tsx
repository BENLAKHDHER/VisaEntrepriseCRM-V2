import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  FileCheck2,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { apiRequest } from "../shared/api/client";
import { visasApi, type VisaApplicationItem } from "../features/visas/api/visasApi";
import { queryKeys } from "../shared/query/queryKeys";
import { useTheme } from "../shared/theme/ThemeContext";

export type DocumentItemStatus = "MISSING" | "RECEIVED" | "VERIFIED" | "REJECTED";
export type PaymentStatus = "PENDING" | "DEPOSIT_PAID" | "PAID";

export interface VisaDocumentChecklistItem {
  id: string;
  label: string;
  category: string;
  required: boolean;
  status: DocumentItemStatus;
  notes: string;
  updated_at: string;
  file_name?: string | null;
  is_backend_doc?: boolean;
}

interface BackendVisaDoc {
  id: string;
  code: string;
  label: string;
  is_mandatory: boolean;
  status: string;
  file_name?: string | null;
  rejection_reason?: string | null;
}

interface VisaDetailPayload {
  id: string;
  client_id?: string;
  reference_number?: string;
  destination_country?: string;
  visa_type?: string;
  stage?: string;
  notes?: string | null;
  created_at?: string;
  payment_total?: number | string;
  payment_deposit?: number | string;
  payment_balance?: number | string;
  payment_status?: PaymentStatus;
  payment_currency?: string;
  payment_due_date?: string | null;
  payment_note?: string | null;
  documents?: BackendVisaDoc[];
}

interface ClientDetailPayload {
  id: string;
  first_name?: string;
  last_name?: string;
  passport_number?: string | null;
  passport_expiry?: string | null;
  email?: string | null;
  phone?: string | null;
}

function getChecklistTemplatesForVisa(
  visaType?: string,
  destinationCountry?: string
): Array<{ label: string; category: string; required: boolean }> {
  const vtype = (visaType || "").toLowerCase();
  const dest = (destinationCountry || "").toLowerCase();

  const base: Array<{ label: string; category: string; required: boolean }> = [
    {
      label: "Passeport original + copies pages biographiques & visas antérieurs",
      category: "Identité & Voyage",
      required: true,
    },
    {
      label: "Photos d'identité biométriques aux normes consulaires",
      category: "Identité & Voyage",
      required: true,
    },
  ];

  let specific: Array<{ label: string; category: string; required: boolean }>;

  if (vtype.includes("transit")) {
    specific = [
      { label: "Billet confirmé vers le pays de destination finale", category: "Transport", required: true },
      { label: "Visa ou titre d'entrée du pays de destination finale", category: "Conformité", required: true },
      { label: "Assurance voyage (si escale prolongée)", category: "Assurance", required: false },
    ];
  } else if (
    vtype.includes("étude") ||
    vtype.includes("etude") ||
    vtype.includes("stage") ||
    vtype.includes("chercheur") ||
    vtype.includes("examen")
  ) {
    specific = [
      {
        label: "Attestation de pré-inscription / admission ou convention de stage",
        category: "Études / Formation",
        required: true,
      },
      {
        label: "Derniers diplômes, relevés de notes & attestation de niveau",
        category: "Études / Formation",
        required: true,
      },
      {
        label: "Justificatif de prise en charge financière ou ressources suffisantes",
        category: "Capacité Financière",
        required: true,
      },
      {
        label: "Justificatif d'hébergement sur place (résidence, bail ou accueil)",
        category: "Séjour",
        required: true,
      },
      {
        label: "Assurance maladie / rapatriement couvrant la période",
        category: "Assurance",
        required: true,
      },
    ];
  } else if (
    vtype.includes("travail") ||
    vtype.includes("talent") ||
    vtype.includes("saisonnier") ||
    vtype.includes("ict") ||
    vtype.includes("investisseur") ||
    vtype.includes("entreprise")
  ) {
    specific = [
      {
        label: "Contrat de travail, promesse d'embauche ou projet d'investissement",
        category: "Emploi / Projet",
        required: true,
      },
      {
        label: "Autorisation de travail / extrait registre / pièces société d'accueil",
        category: "Emploi / Projet",
        required: true,
      },
      {
        label: "CV à jour & justificatifs de qualifications / expérience",
        category: "Profil",
        required: true,
      },
      { label: "Extrait de casier judiciaire récent", category: "Conformité", required: true },
      { label: "Justificatif d'hébergement à l'arrivée", category: "Séjour", required: true },
    ];
  } else if (
    vtype.includes("famil") ||
    vtype.includes("conjoint") ||
    vtype.includes("parent") ||
    vtype.includes("retraité") ||
    vtype.includes("visiteur")
  ) {
    specific = [
      {
        label: "Acte de naissance / mariage / livret de famille prouvant le lien",
        category: "Lien Familial",
        required: true,
      },
      {
        label: "Pièce d'identité & justificatif de domicile/séjour du proche ou garant",
        category: "Séjour",
        required: true,
      },
      {
        label: "Attestation d'accueil / prise en charge financière & justificatifs de revenus",
        category: "Capacité Financière",
        required: true,
      },
      { label: "Assurance voyage / couverture médicale", category: "Assurance", required: true },
    ];
  } else if (
    vtype.includes("affaire") ||
    vtype.includes("professionnel") ||
    vtype.includes("conférence") ||
    vtype.includes("conference")
  ) {
    specific = [
      {
        label: "Lettre d'invitation officielle de l'entreprise ou organisateur",
        category: "Motif Professionnel",
        required: true,
      },
      {
        label: "Ordre de mission / attestation employeur & Kbis/registre société",
        category: "Entreprise",
        required: true,
      },
      {
        label: "Relevés bancaires récents (3 mois) & prise en charge des frais",
        category: "Capacité Financière",
        required: true,
      },
      {
        label: "Réservation transport & hébergement professionnel",
        category: "Transport & Séjour",
        required: true,
      },
      { label: "Assurance voyage internationale", category: "Assurance", required: true },
    ];
  } else if (vtype.includes("médic") || vtype.includes("medic") || vtype.includes("soin")) {
    specific = [
      {
        label: "Dossier médical & attestation d'admission / rendez-vous hospitalier",
        category: "Médical",
        required: true,
      },
      {
        label: "Devis hospitalier & garantie/justificatif de paiement des soins",
        category: "Capacité Financière",
        required: true,
      },
      {
        label: "Relevés bancaires & justificatifs de ressources",
        category: "Capacité Financière",
        required: true,
      },
      { label: "Hébergement du patient et de l'accompagnant", category: "Séjour", required: true },
    ];
  } else if (vtype.includes("e-visa") || vtype.includes("electronique") || vtype.includes("électronique")) {
    specific = [
      {
        label: "Itinéraire de vol & réservation d'hébergement",
        category: "Transport & Séjour",
        required: true,
      },
      { label: "Justificatif de capacité financière", category: "Capacité Financière", required: false },
    ];
  } else {
    specific = [
      {
        label: "Relevés bancaires des 3 derniers mois & attestation de solde",
        category: "Capacité Financière",
        required: true,
      },
      {
        label: "Réservation billet d'avion aller-retour & justificatif d'hébergement",
        category: "Transport & Séjour",
        required: true,
      },
      {
        label: "Attestation de travail / congé / justificatif d'activité",
        category: "Situation Socio-Pro",
        required: true,
      },
      { label: "Assurance voyage internationale", category: "Assurance", required: true },
      { label: "Programme de séjour / lettre explicative", category: "Séjour", required: false },
    ];
  }

  const combined = [...base, ...specific];
  if (dest.includes("schengen") && !combined.some((d) => d.label.toLowerCase().includes("schengen"))) {
    combined.push({
      label: "Assurance Schengen (couverture minimale 30 000 EUR)",
      category: "Assurance",
      required: true,
    });
  }
  return combined;
}

const STATUS_META: Record<
  DocumentItemStatus,
  { label: string; badgeBg: string; badgeColor: string; borderColor: string }
> = {
  MISSING: {
    label: "Manquante",
    badgeBg: "rgba(138, 141, 144, 0.16)",
    badgeColor: "#b8bbbe",
    borderColor: "#6a6e73",
  },
  RECEIVED: {
    label: "Reçue",
    badgeBg: "rgba(240, 171, 0, 0.16)",
    badgeColor: "#f0ab00",
    borderColor: "#f0ab00",
  },
  VERIFIED: {
    label: "Vérifiée",
    badgeBg: "rgba(62, 134, 53, 0.18)",
    badgeColor: "#5ba352",
    borderColor: "#3e8635",
  },
  REJECTED: {
    label: "Non conforme",
    badgeBg: "rgba(238, 0, 0, 0.16)",
    badgeColor: "#ee0000",
    borderColor: "#ee0000",
  },
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "En attente",
  DEPOSIT_PAID: "Acompte reçu",
  PAID: "Payé",
};

function computePassportCompliance(expiryDateStr?: string | null) {
  if (!expiryDateStr) {
    return {
      state: "UNKNOWN" as const,
      label: "Date d'expiration non renseignée",
      daysRemaining: null as number | null,
      monthsRemaining: null as number | null,
    };
  }
  const parsed = new Date(expiryDateStr);
  if (Number.isNaN(parsed.getTime())) {
    return {
      state: "UNKNOWN" as const,
      label: "Format de date invalide",
      daysRemaining: null as number | null,
      monthsRemaining: null as number | null,
    };
  }
  const now = new Date();
  const msPerDay = 1000 * 60 * 60 * 24;
  const diffDays = Math.ceil((parsed.getTime() - now.getTime()) / msPerDay);
  const diffMonths = Number((diffDays / 30.4375).toFixed(1));

  if (diffDays <= 0) {
    return {
      state: "EXPIRED" as const,
      label: `Passeport expiré (depuis ${Math.abs(diffDays)} j)`,
      daysRemaining: diffDays,
      monthsRemaining: diffMonths,
    };
  }
  if (diffDays < 180) {
    return {
      state: "UNDER_6_MONTHS" as const,
      label: `Alerte : validité < 6 mois (${diffDays} j / ~${diffMonths} mois)`,
      daysRemaining: diffDays,
      monthsRemaining: diffMonths,
    };
  }
  return {
    state: "COMPLIANT" as const,
    label: `Conforme (validité ≥ 6 mois : ${diffDays} j / ~${diffMonths} mois)`,
    daysRemaining: diffDays,
    monthsRemaining: diffMonths,
  };
}

function mapBackendDocsToChecklist(
  docs: BackendVisaDoc[] | undefined,
  fallbackVisaId: string
): VisaDocumentChecklistItem[] {
  if (!Array.isArray(docs) || docs.length === 0) return [];
  const today = new Date().toISOString().slice(0, 10);
  return docs.map((d, idx) => {
    let mappedStatus: DocumentItemStatus = "MISSING";
    if (d.status === "VERIFIED") mappedStatus = "VERIFIED";
    else if (d.status === "REJECTED") mappedStatus = "REJECTED";
    else if (d.status === "UPLOADED" || d.status === "RECEIVED") mappedStatus = "RECEIVED";

    return {
      id: d.id || `${fallbackVisaId}-backend-${idx + 1}`,
      label: d.label,
      category: d.code || "Pièce dossier",
      required: Boolean(d.is_mandatory),
      status: mappedStatus,
      notes: d.rejection_reason || "",
      updated_at: today,
      file_name: d.file_name ?? null,
      is_backend_doc: Boolean(d.id),
    };
  });
}

function parseNumericInput(raw: string): number {
  const parsed = Number.parseFloat(raw.replace(",", "."));
  if (Number.isNaN(parsed) || !Number.isFinite(parsed)) return 0;
  return Math.max(0, parsed);
}

export function VisaDetailPage() {
  const { visaId } = useParams<{ visaId: string }>();
  const { isDark } = useTheme();
  const queryClient = useQueryClient();

  const storageKey = `visa_crm_checklist_${visaId || "default"}`;
  const expiryOverrideKey = `visa_crm_passport_expiry_${visaId || "default"}`;
  const paymentStorageKey = `visa_crm_payment_${visaId || "default"}`;

  const { data: visa, isLoading: visaLoading, error: visaError } = useQuery({
    queryKey: ["visa-detail", visaId],
    queryFn: () => apiRequest<VisaDetailPayload>(`/visa-applications/${visaId}`),
    enabled: Boolean(visaId),
  });

  const { data: client } = useQuery({
    queryKey: ["visa-client-detail", visa?.client_id],
    queryFn: () => apiRequest<ClientDetailPayload>(`/clients/${visa?.client_id}`),
    enabled: Boolean(visa?.client_id),
  });

  // États checklist & conformité
  const [items, setItems] = useState<VisaDocumentChecklistItem[]>([]);
  const [passportExpiryInput, setPassportExpiryInput] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | DocumentItemStatus>("ALL");
  const [newLabel, setNewLabel] = useState("");
  const [newCategory, setNewCategory] = useState("Pièces complémentaires");
  const [newRequired, setNewRequired] = useState(true);
  const [newNotes, setNewNotes] = useState("");

  // États upload & régénération
  const [regenerateError, setRegenerateError] = useState<string | null>(null);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // États WhatsApp dossier
  const [whatsappPhone, setWhatsappPhone] = useState<string>("");
  const [whatsappCopied, setWhatsappCopied] = useState<boolean>(false);

  // États Facturation & Règlement
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [depositAmount, setDepositAmount] = useState<string>("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("PENDING");
  const [paymentCurrency, setPaymentCurrency] = useState<string>("TND");
  const [paymentDueDate, setPaymentDueDate] = useState<string>("");
  const [paymentNote, setPaymentNote] = useState<string>("");
  const [paymentStorageLoaded, setPaymentStorageLoaded] = useState<boolean>(false);
  const [paymentCopied, setPaymentCopied] = useState<boolean>(false);
  const [savePaymentError, setSavePaymentError] = useState<string | null>(null);
  const [savePaymentSuccess, setSavePaymentSuccess] = useState<string | null>(null);

  // Pré-remplissage téléphone & expiration passeport depuis le client ou le cache local
  useEffect(() => {
    if (client?.phone && !whatsappPhone) {
      setWhatsappPhone(client.phone);
    }
  }, [client?.phone, whatsappPhone]);

  useEffect(() => {
    if (!visaId) return;
    try {
      const savedExpiry = window.localStorage.getItem(expiryOverrideKey);
      if (savedExpiry) {
        setPassportExpiryInput(savedExpiry);
        return;
      }
    } catch {
      // ignore storage errors
    }
    if (client?.passport_expiry) {
      setPassportExpiryInput(client.passport_expiry.slice(0, 10));
    }
  }, [visaId, expiryOverrideKey, client?.passport_expiry]);

  // Initialisation des données de paiement (Backend en priorité, sinon localStorage)
  useEffect(() => {
    if (!visaId) return;

    const hasBackendPayment =
      visa?.payment_total !== undefined ||
      visa?.payment_deposit !== undefined ||
      visa?.payment_status !== undefined ||
      Boolean(visa?.payment_due_date) ||
      Boolean(visa?.payment_note);

    if (hasBackendPayment && visa) {
      setPaymentAmount(
        visa.payment_total !== undefined && visa.payment_total !== null
          ? String(visa.payment_total)
          : ""
      );
      setDepositAmount(
        visa.payment_deposit !== undefined && visa.payment_deposit !== null
          ? String(visa.payment_deposit)
          : ""
      );
      setPaymentStatus(visa.payment_status || "PENDING");
      setPaymentCurrency(visa.payment_currency || "TND");
      setPaymentDueDate(visa.payment_due_date ? visa.payment_due_date.slice(0, 10) : "");
      setPaymentNote(visa.payment_note || "");
      setPaymentStorageLoaded(true);
      return;
    }

    try {
      const rawPayment = window.localStorage.getItem(paymentStorageKey);
      if (rawPayment) {
        const parsed = JSON.parse(rawPayment) as {
          paymentAmount?: string;
          depositAmount?: string;
          paymentStatus?: PaymentStatus;
          paymentCurrency?: string;
          paymentDueDate?: string;
          paymentNote?: string;
        };
        setPaymentAmount(parsed.paymentAmount || "");
        setDepositAmount(parsed.depositAmount || "");
        setPaymentStatus(parsed.paymentStatus || "PENDING");
        setPaymentCurrency(parsed.paymentCurrency || "TND");
        setPaymentDueDate(parsed.paymentDueDate || "");
        setPaymentNote(parsed.paymentNote || "");
      }
    } catch {
      // ignore storage errors
    } finally {
      setPaymentStorageLoaded(true);
    }
  }, [visaId, visa, paymentStorageKey]);

  // Sauvegarde automatique locale du brouillon de paiement
  useEffect(() => {
    if (!paymentStorageLoaded || !visaId) return;
    try {
      window.localStorage.setItem(
        paymentStorageKey,
        JSON.stringify({
          paymentAmount,
          depositAmount,
          paymentStatus,
          paymentCurrency,
          paymentDueDate,
          paymentNote,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    paymentStorageLoaded,
    visaId,
    paymentStorageKey,
    paymentAmount,
    depositAmount,
    paymentStatus,
    paymentCurrency,
    paymentDueDate,
    paymentNote,
  ]);

  // Initialisation de la checklist (Backend docs -> localStorage -> template métier)
  useEffect(() => {
    if (!visaId) return;

    if (visa?.documents && visa.documents.length > 0) {
      const mapped = mapBackendDocsToChecklist(visa.documents, visaId);
      setItems(mapped);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(mapped));
      } catch {
        // ignore storage errors
      }
      return;
    }

    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as VisaDocumentChecklistItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setItems(parsed);
          return;
        }
      }
    } catch {
      // ignore parse errors
    }

    if (!visa) return;

    const nowIso = new Date().toISOString().slice(0, 10);
    const seeded: VisaDocumentChecklistItem[] = getChecklistTemplatesForVisa(
      visa.visa_type,
      visa.destination_country
    ).map((tpl, idx) => ({
      id: `${visaId}-doc-${idx + 1}`,
      label: tpl.label,
      category: tpl.category,
      required: tpl.required,
      status: idx === 0 ? "RECEIVED" : "MISSING",
      notes: "",
      updated_at: nowIso,
    }));
    setItems(seeded);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(seeded));
    } catch {
      // ignore storage errors
    }
  }, [visaId, storageKey, visa]);

  const persistItems = (next: VisaDocumentChecklistItem[]) => {
    setItems(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleExpiryChange = (value: string) => {
    setPassportExpiryInput(value);
    try {
      window.localStorage.setItem(expiryOverrideKey, value);
    } catch {
      // ignore storage errors
    }
  };

  const uploadDocumentMutation = useMutation({
    mutationFn: async ({ docId, file }: { docId: string; file: File }) => {
      if (!visaId) {
        throw new Error("Identifiant de dossier manquant.");
      }
      return visasApi.uploadDocument(visaId, docId, file);
    },
    onMutate: ({ docId }) => {
      setUploadingDocId(docId);
      setUploadError(null);
      setUploadSuccess(null);
    },
    onSuccess: async (updatedVisa: VisaApplicationItem, variables) => {
      setUploadingDocId(null);
      setUploadSuccess(`Fichier "${variables.file.name}" téléversé avec succès.`);
      const mapped = mapBackendDocsToChecklist(updatedVisa.documents, updatedVisa.id);
      if (mapped.length > 0) {
        persistItems(mapped);
      } else {
        const today = new Date().toISOString().slice(0, 10);
        persistItems(
          items.map((it) =>
            it.id === variables.docId
              ? {
                  ...it,
                  status: "RECEIVED",
                  file_name: variables.file.name,
                  updated_at: today,
                }
              : it
          )
        );
      }
      await queryClient.invalidateQueries({ queryKey: ["visa-detail", visaId] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.visas.all });
    },
    onError: (err) => {
      setUploadingDocId(null);
      setUploadError((err as Error).message || "Échec de l'upload de la pièce.");
    },
  });

  const handleFileUploadForItem = (item: VisaDocumentChecklistItem, file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadSuccess(null);

    if (item.is_backend_doc && visaId) {
      uploadDocumentMutation.mutate({ docId: item.id, file });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    persistItems(
      items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              status: "RECEIVED",
              file_name: file.name,
              notes: it.notes || `Pièce jointe : ${file.name}`,
              updated_at: today,
            }
          : it
      )
    );
    setUploadSuccess(`Fichier "${file.name}" associé à la pièce "${item.label}".`);
  };

  const updateItemStatus = (itemId: string, status: DocumentItemStatus) => {
    const today = new Date().toISOString().slice(0, 10);
    persistItems(
      items.map((item) => (item.id === itemId ? { ...item, status, updated_at: today } : item))
    );
  };

  const updateItemNotes = (itemId: string, notes: string) => {
    const today = new Date().toISOString().slice(0, 10);
    persistItems(
      items.map((item) => (item.id === itemId ? { ...item, notes, updated_at: today } : item))
    );
  };

  const toggleItemRequired = (itemId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    persistItems(
      items.map((item) =>
        item.id === itemId ? { ...item, required: !item.required, updated_at: today } : item
      )
    );
  };

  const removeItem = (itemId: string) => {
    persistItems(items.filter((item) => item.id !== itemId));
  };

  const handleAddDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    const today = new Date().toISOString().slice(0, 10);
    const created: VisaDocumentChecklistItem = {
      id: `${visaId || "visa"}-${Date.now()}`,
      label: trimmed,
      category: newCategory.trim() || "Pièces complémentaires",
      required: newRequired,
      status: "MISSING",
      notes: newNotes.trim(),
      updated_at: today,
    };
    persistItems([...items, created]);
    setNewLabel("");
    setNewNotes("");
    setNewRequired(true);
  };

  const regenerateMutation = useMutation({
    mutationFn: () => {
      if (!visaId) {
        return Promise.reject(new Error("Identifiant de dossier manquant."));
      }
      return visasApi.regenerateChecklist(visaId);
    },
    onSuccess: async (updatedVisa: VisaApplicationItem) => {
      setRegenerateError(null);
      const mapped = mapBackendDocsToChecklist(updatedVisa.documents, updatedVisa.id);
      if (mapped.length > 0) {
        persistItems(mapped);
      } else {
        const today = new Date().toISOString().slice(0, 10);
        const fallback = getChecklistTemplatesForVisa(
          updatedVisa.visa_type,
          updatedVisa.destination_country
        ).map((tpl, idx) => ({
          id: `${updatedVisa.id}-doc-${idx + 1}`,
          label: tpl.label,
          category: tpl.category,
          required: tpl.required,
          status: "MISSING" as const,
          notes: "",
          updated_at: today,
        }));
        persistItems(fallback);
      }
      await queryClient.invalidateQueries({ queryKey: ["visa-detail", visaId] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.visas.all });
    },
    onError: (err) => {
      setRegenerateError((err as Error).message || "Échec de la régénération de la checklist.");
    },
  });

  const resetDefaultChecklist = () => {
    setRegenerateError(null);
    if (visaId) {
      regenerateMutation.mutate();
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const seeded: VisaDocumentChecklistItem[] = getChecklistTemplatesForVisa(
      visa?.visa_type,
      visa?.destination_country
    ).map((tpl, idx) => ({
      id: `${visaId || "visa"}-doc-${idx + 1}`,
      label: tpl.label,
      category: tpl.category,
      required: tpl.required,
      status: "MISSING",
      notes: "",
      updated_at: today,
    }));
    persistItems(seeded);
  };

  // Calculs financiers & mutation de sauvegarde règlement
  const numericTotal = useMemo(() => parseNumericInput(paymentAmount), [paymentAmount]);
  const numericDeposit = useMemo(() => parseNumericInput(depositAmount), [depositAmount]);
  const remainingBalance = useMemo(
    () => Math.max(0, numericTotal - numericDeposit),
    [numericTotal, numericDeposit]
  );

  const handleDepositChange = (rawValue: string) => {
    setDepositAmount(rawValue);
    const parsedDep = parseNumericInput(rawValue);
    const parsedTot = parseNumericInput(paymentAmount);
    if (parsedTot > 0 && parsedDep >= parsedTot) {
      setPaymentStatus("PAID");
    } else if (parsedDep > 0) {
      setPaymentStatus("DEPOSIT_PAID");
    } else {
      setPaymentStatus("PENDING");
    }
  };

  const savePaymentMutation = useMutation({
    mutationFn: async () => {
      if (!visaId) {
        throw new Error("Identifiant de dossier manquant.");
      }
      return apiRequest<VisaDetailPayload>(`/visa-applications/${visaId}`, {
        method: "PATCH",
        body: JSON.stringify({
          payment_total: numericTotal,
          payment_deposit: numericDeposit,
          payment_balance: remainingBalance,
          payment_status: paymentStatus,
          payment_currency: paymentCurrency.trim() || "TND",
          payment_due_date: paymentDueDate.trim() || null,
          payment_note: paymentNote.trim() || null,
        }),
      });
    },
    onMutate: () => {
      setSavePaymentError(null);
      setSavePaymentSuccess(null);
    },
    onSuccess: async () => {
      setSavePaymentSuccess("Règlement enregistré avec succès.");
      await queryClient.invalidateQueries({ queryKey: ["visa-detail", visaId] });
      await queryClient.invalidateQueries({ queryKey: queryKeys.visas.all });
    },
    onError: (err) => {
      setSavePaymentError(
        (err as Error).message || "Impossible d'enregistrer le règlement sur le serveur."
      );
    },
  });

  const compliance = useMemo(
    () => computePassportCompliance(passportExpiryInput || client?.passport_expiry),
    [passportExpiryInput, client?.passport_expiry]
  );

  const progress = useMemo(() => {
    const total = items.length;
    const verifiedCount = items.filter((i) => i.status === "VERIFIED").length;
    const receivedOrVerifiedCount = items.filter(
      (i) => i.status === "VERIFIED" || i.status === "RECEIVED"
    ).length;
    const rejectedCount = items.filter((i) => i.status === "REJECTED").length;
    const requiredItems = items.filter((i) => i.required);
    const requiredVerifiedCount = requiredItems.filter((i) => i.status === "VERIFIED").length;

    const completionPct =
      requiredItems.length > 0
        ? Math.round((requiredVerifiedCount / requiredItems.length) * 100)
        : total > 0
          ? Math.round((verifiedCount / total) * 100)
          : 0;

    const readyForSubmission =
      requiredVerifiedCount === requiredItems.length &&
      rejectedCount === 0 &&
      (compliance.state === "COMPLIANT" || compliance.state === "UNKNOWN");

    return {
      total,
      verifiedCount,
      receivedOrVerifiedCount,
      rejectedCount,
      requiredCount: requiredItems.length,
      requiredVerifiedCount,
      completionPct,
      readyForSubmission,
    };
  }, [items, compliance.state]);

  const clientFullName = client
    ? `${client.last_name || ""} ${client.first_name || ""}`.trim() || "Client"
    : "Demandeur";

  const normalizeWhatsappDigits = (rawPhone: string) => {
    const digits = rawPhone.replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("00")) return digits.slice(2);
    if (digits.length === 8) return `216${digits}`;
    return digits;
  };

  const buildWhatsappReminderText = () => {
    const missingOrRejected = items.filter(
      (it) => it.status === "MISSING" || it.status === "REJECTED"
    );
    const lines: string[] = [
      `Bonjour ${clientFullName},`,
      `Rappel concernant votre dossier visa *${visa?.reference_number || visaId || ""}* (${visa?.destination_country || "Destination"} — ${visa?.visa_type || "Catégorie"}).`,
    ];

    if (missingOrRejected.length > 0) {
      lines.push("", "Pièces justificatives à fournir ou mettre à jour :");
      missingOrRejected.forEach((doc) => {
        const tag = doc.status === "REJECTED" ? "[Non conforme]" : "[Manquante]";
        const req = doc.required ? "(Obligatoire)" : "(Facultatif)";
        const extra = doc.notes ? ` — ${doc.notes}` : "";
        lines.push(`• ${doc.label} ${tag} ${req}${extra}`);
      });
    } else {
      lines.push("", "Toutes les pièces de la checklist sont actuellement reçues ou vérifiées.");
    }

    if (compliance.state === "UNDER_6_MONTHS" || compliance.state === "EXPIRED") {
      lines.push("", `⚠️ Attention passeport : ${compliance.label}.`);
    }

    lines.push("", "Merci de nous transmettre ces éléments dès que possible.");
    return lines.join("\n");
  };

  const handleOpenWhatsappReminder = () => {
    const message = buildWhatsappReminderText();
    const digits = normalizeWhatsappDigits(whatsappPhone);
    const encodedText = encodeURIComponent(message);
    const targetUrl = digits
      ? `https://wa.me/${digits}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyWhatsappReminder = async () => {
    const message = buildWhatsappReminderText();
    try {
      await navigator.clipboard.writeText(message);
      setWhatsappCopied(true);
      window.setTimeout(() => setWhatsappCopied(false), 2500);
    } catch {
      setWhatsappCopied(false);
    }
  };

  const buildWhatsappPaymentText = () => {
    const currency = paymentCurrency.trim() || "TND";
    const statusLabel = PAYMENT_STATUS_LABELS[paymentStatus];
    const lines: string[] = [
      `Bonjour ${clientFullName},`,
      `Rappel de paiement concernant votre dossier visa *${visa?.reference_number || visaId || ""}* (${visa?.destination_country || "Destination"} — ${visa?.visa_type || "Catégorie"}).`,
      `• Statut : *${statusLabel}*`,
      `• Montant total : *${numericTotal.toFixed(2)} ${currency}*`,
      `• Acompte versé : *${numericDeposit.toFixed(2)} ${currency}*`,
      `• Solde / Reste à payer : *${remainingBalance.toFixed(2)} ${currency}*`,
    ];

    if (paymentNote.trim()) {
      lines.push(`• Objet : ${paymentNote.trim()}`);
    }
    if (paymentDueDate.trim()) {
      lines.push(`• Échéance : ${paymentDueDate.trim()}`);
    }

    lines.push("", "Merci de procéder au règlement afin de poursuivre le traitement de votre dossier.");
    return lines.join("\n");
  };

  const handleOpenWhatsappPayment = () => {
    const message = buildWhatsappPaymentText();
    const digits = normalizeWhatsappDigits(whatsappPhone);
    const encodedText = encodeURIComponent(message);
    const targetUrl = digits
      ? `https://wa.me/${digits}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyWhatsappPayment = async () => {
    const message = buildWhatsappPaymentText();
    try {
      await navigator.clipboard.writeText(message);
      setPaymentCopied(true);
      window.setTimeout(() => setPaymentCopied(false), 2500);
    } catch {
      setPaymentCopied(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (statusFilter === "ALL") return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  const cardBg = isDark ? "#212427" : "#ffffff";
  const cardBorder = isDark ? "#383b3e" : "#d2d2d2";
  const textPrimary = isDark ? "#f0f0f0" : "#151515";
  const textMuted = isDark ? "#b8bbbe" : "#6a6e73";
  const inputBg = isDark ? "#151515" : "#ffffff";
  const inputBorder = isDark ? "#4f5255" : "#8a8d90";

  if (visaLoading) {
    return (
      <div
        style={{
          background: cardBg,
          padding: "1.5rem",
          borderRadius: 4,
          border: `1px solid ${cardBorder}`,
          color: textMuted,
        }}
      >
        Chargement du dossier visa et de la checklist documentaire...
      </div>
    );
  }

  if (visaError || !visa) {
    return (
      <div
        style={{
          background: cardBg,
          padding: "1.5rem",
          borderRadius: 4,
          border: `1px solid ${cardBorder}`,
        }}
      >
        <p style={{ color: "#ee0000", fontWeight: 600 }}>
          Impossible de charger ce dossier visa ({visaId}).
        </p>
        <Link to="/visa-applications" style={{ color: "#ee0000", fontWeight: 600 }}>
          Retour au pipeline visa
        </Link>
      </div>
    );
  }

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      {/* En-tête dossier & navigation */}
      <div
        style={{
          background: cardBg,
          padding: "1.25rem 1.5rem",
          borderRadius: 4,
          border: `1px solid ${cardBorder}`,
          borderTop: "4px solid #ee0000",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div>
          <Link
            to="/visa-applications"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              color: "#ee0000",
              textDecoration: "none",
              fontSize: "0.84rem",
              fontWeight: 700,
              marginBottom: "0.45rem",
            }}
          >
            <ArrowLeft size={15} /> Retour au Pipeline Visa
          </Link>
          <h1 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700, color: textPrimary }}>
            Dossier {visa.reference_number || visa.id.slice(0, 8)} — {clientFullName}
          </h1>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.86rem", color: textMuted }}>
            Destination : <strong style={{ color: textPrimary }}>{visa.destination_country || "—"}</strong>
            {" • "}Type : <strong style={{ color: textPrimary }}>{visa.visa_type || "—"}</strong>
            {" • "}Étape actuelle : <strong style={{ color: "#ee0000" }}>{visa.stage || "DRAFT"}</strong>
            {client?.passport_number ? ` • Passeport : ${client.passport_number}` : ""}
          </p>
        </div>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            padding: "0.5rem 0.85rem",
            borderRadius: 4,
            fontSize: "0.84rem",
            fontWeight: 700,
            background: progress.readyForSubmission
              ? "rgba(62, 134, 53, 0.16)"
              : "rgba(238, 0, 0, 0.14)",
            color: progress.readyForSubmission ? "#5ba352" : "#ee0000",
            border: `1px solid ${progress.readyForSubmission ? "#3e8635" : "#ee0000"}`,
          }}
        >
          {progress.readyForSubmission ? <CheckCircle2 size={16} /> : <Clock size={16} />}
          <span>
            {progress.readyForSubmission
              ? "Dossier prêt pour soumission"
              : "Pièces ou conformité en attente"}
          </span>
        </div>
      </div>

      {/* Bloc 1 : Conformité passeport (< 6 mois) + Suivi d'avancement */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "1rem",
        }}
      >
        {/* Conformité passeport */}
        <div
          style={{
            background: cardBg,
            padding: "1.15rem 1.25rem",
            borderRadius: 4,
            border: `1px solid ${cardBorder}`,
            borderLeft: `4px solid ${
              compliance.state === "COMPLIANT"
                ? "#3e8635"
                : compliance.state === "UNKNOWN"
                  ? "#8a8d90"
                  : "#ee0000"
            }`,
            display: "grid",
            gap: "0.65rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontWeight: 700,
                color: textPrimary,
                fontSize: "0.95rem",
              }}
            >
              <ShieldAlert
                size={17}
                color={compliance.state === "COMPLIANT" ? "#5ba352" : "#ee0000"}
              />
              <span>Conformité du passeport (règle 6 mois)</span>
            </div>
          </div>

          <div
            style={{
              fontSize: "0.86rem",
              fontWeight: 700,
              color:
                compliance.state === "COMPLIANT"
                  ? "#5ba352"
                  : compliance.state === "UNKNOWN"
                    ? textMuted
                    : "#ee0000",
            }}
          >
            {compliance.label}
          </div>

          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.82rem", color: textMuted }}>
            <span>Date d'expiration du passeport (contrôle / simulation)</span>
            <input
              type="date"
              value={passportExpiryInput}
              onChange={(e) => handleExpiryChange(e.target.value)}
              style={{
                padding: "0.45rem 0.65rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.86rem",
                maxWidth: 220,
              }}
            />
          </label>
        </div>

        {/* Suivi d'avancement documentaire */}
        <div
          style={{
            background: cardBg,
            padding: "1.15rem 1.25rem",
            borderRadius: 4,
            border: `1px solid ${cardBorder}`,
            borderLeft: "4px solid #ee0000",
            display: "grid",
            gap: "0.65rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontWeight: 700,
                color: textPrimary,
                fontSize: "0.95rem",
              }}
            >
              <ClipboardCheck size={17} color="#ee0000" />
              <span>Avancement pièces obligatoires</span>
            </div>
            <strong style={{ fontSize: "1.05rem", color: "#ee0000" }}>
              {progress.completionPct}%
            </strong>
          </div>

          <div
            style={{
              width: "100%",
              height: 10,
              borderRadius: 999,
              background: isDark ? "#2c2f36" : "#e5e7eb",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progress.completionPct}%`,
                height: "100%",
                background: progress.completionPct === 100 ? "#3e8635" : "#ee0000",
                transition: "width 0.25s ease",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.85rem",
              fontSize: "0.8rem",
              color: textMuted,
            }}
          >
            <span>
              Obligatoires vérifiées :{" "}
              <strong style={{ color: textPrimary }}>
                {progress.requiredVerifiedCount}/{progress.requiredCount}
              </strong>
            </span>
            <span>
              Total vérifiées :{" "}
              <strong style={{ color: "#5ba352" }}>
                {progress.verifiedCount}/{progress.total}
              </strong>
            </span>
            <span>
              Non conformes :{" "}
              <strong style={{ color: progress.rejectedCount > 0 ? "#ee0000" : textPrimary }}>
                {progress.rejectedCount}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Bloc Rappel WhatsApp des pièces manquantes */}
      <div
        style={{
          background: cardBg,
          padding: "1.1rem 1.25rem",
          borderRadius: 4,
          border: `1px solid ${cardBorder}`,
          borderLeft: "4px solid #25d366",
          display: "grid",
          gap: "0.7rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.6rem",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              fontWeight: 700,
              color: textPrimary,
              fontSize: "0.95rem",
            }}
          >
            <MessageSquare size={18} color="#25d366" />
            <span>Rappel WhatsApp des pièces manquantes</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <input
              type="tel"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="N° WhatsApp (ex. +216 20 000 000)"
              aria-label="Numéro WhatsApp du demandeur"
              style={{
                padding: "0.38rem 0.65rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.82rem",
                minWidth: 210,
              }}
            />

            <button
              type="button"
              onClick={() => void handleCopyWhatsappReminder()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                padding: "0.4rem 0.7rem",
                borderRadius: 4,
                border: `1px solid ${cardBorder}`,
                background: "transparent",
                color: textPrimary,
                fontSize: "0.8rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Copy size={14} />
              <span>{whatsappCopied ? "Message copié" : "Copier le rappel"}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenWhatsappReminder}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.42rem 0.85rem",
                borderRadius: 4,
                border: "none",
                background: "#16a34a",
                color: "#ffffff",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <MessageSquare size={15} />
              <span>Envoyer rappel WhatsApp</span>
            </button>
          </div>
        </div>

        <pre
          style={{
            margin: 0,
            padding: "0.7rem 0.85rem",
            borderRadius: 4,
            background: isDark ? "#151515" : "#f8fafc",
            border: `1px solid ${cardBorder}`,
            color: textMuted,
            fontSize: "0.78rem",
            whiteSpace: "pre-wrap",
            fontFamily: "inherit",
            lineHeight: 1.45,
          }}
        >
          {buildWhatsappReminderText()}
        </pre>
      </div>

      {/* Bloc 2 : Checklist documentaire interactive */}
      <div
        style={{
          background: cardBg,
          padding: "1.25rem 1.35rem",
          borderRadius: 4,
          border: `1px solid ${cardBorder}`,
          display: "grid",
          gap: "1rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            <FileCheck2 size={18} color="#ee0000" />
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: textPrimary }}>
              Checklist des pièces justificatives ({filteredItems.length})
            </h2>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
            {(["ALL", "MISSING", "RECEIVED", "VERIFIED", "REJECTED"] as const).map((st) => {
              const active = statusFilter === st;
              const label = st === "ALL" ? "Toutes" : STATUS_META[st].label;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  style={{
                    padding: "0.32rem 0.65rem",
                    borderRadius: 4,
                    border: `1px solid ${active ? "#ee0000" : cardBorder}`,
                    background: active ? "#ee0000" : "transparent",
                    color: active ? "#ffffff" : textPrimary,
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              );
            })}

            <button
              type="button"
              disabled={regenerateMutation.isPending}
              onClick={resetDefaultChecklist}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                padding: "0.32rem 0.65rem",
                borderRadius: 4,
                border: `1px solid ${cardBorder}`,
                background: "transparent",
                color: textPrimary,
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: regenerateMutation.isPending ? "not-allowed" : "pointer",
                opacity: regenerateMutation.isPending ? 0.65 : 1,
              }}
            >
              <RefreshCw size={13} />
              <span>{regenerateMutation.isPending ? "Régénération..." : "Régénérer modèle"}</span>
            </button>
          </div>
        </div>

        {uploadError && (
          <div
            role="alert"
            style={{
              padding: "0.65rem 0.85rem",
              borderRadius: 4,
              background: "rgba(238, 0, 0, 0.12)",
              border: "1px solid #ee0000",
              color: isDark ? "#fca5a5" : "#a30000",
              fontSize: "0.83rem",
              fontWeight: 600,
            }}
          >
            {uploadError}
          </div>
        )}

        {uploadSuccess && (
          <div
            role="status"
            style={{
              padding: "0.65rem 0.85rem",
              borderRadius: 4,
              background: "rgba(62, 134, 53, 0.14)",
              border: "1px solid #3e8635",
              color: isDark ? "#86efac" : "#166534",
              fontSize: "0.83rem",
              fontWeight: 600,
            }}
          >
            {uploadSuccess}
          </div>
        )}

        {regenerateError && (
          <div
            role="alert"
            style={{
              padding: "0.65rem 0.85rem",
              borderRadius: 4,
              background: "rgba(238, 0, 0, 0.12)",
              border: "1px solid #ee0000",
              color: isDark ? "#fca5a5" : "#a30000",
              fontSize: "0.83rem",
              fontWeight: 600,
            }}
          >
            {regenerateError}
          </div>
        )}

        {/* Formulaire d'ajout d'une pièce */}
        <form
          onSubmit={handleAddDocument}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "0.6rem",
            padding: "0.85rem",
            borderRadius: 4,
            background: isDark ? "#151515" : "#f8fafc",
            border: `1px solid ${cardBorder}`,
            alignItems: "center",
          }}
        >
          <input
            type="text"
            placeholder="Intitulé de la pièce (ex. Prise en charge)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            required
            style={{
              padding: "0.45rem 0.65rem",
              borderRadius: 4,
              border: `1px solid ${inputBorder}`,
              background: inputBg,
              color: textPrimary,
              fontSize: "0.84rem",
            }}
          />
          <input
            type="text"
            placeholder="Catégorie"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            style={{
              padding: "0.45rem 0.65rem",
              borderRadius: 4,
              border: `1px solid ${inputBorder}`,
              background: inputBg,
              color: textPrimary,
              fontSize: "0.84rem",
            }}
          />
          <input
            type="text"
            placeholder="Remarque / observation"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            style={{
              padding: "0.45rem 0.65rem",
              borderRadius: 4,
              border: `1px solid ${inputBorder}`,
              background: inputBg,
              color: textPrimary,
              fontSize: "0.84rem",
            }}
          />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.82rem",
                color: textPrimary,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={newRequired}
                onChange={(e) => setNewRequired(e.target.checked)}
              />
              <span>Obligatoire</span>
            </label>

            <button
              type="submit"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                padding: "0.45rem 0.8rem",
                borderRadius: 4,
                border: "none",
                background: "#ee0000",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "0.82rem",
                cursor: "pointer",
              }}
            >
              <Plus size={15} /> Ajouter
            </button>
          </div>
        </form>

        {/* Liste des pièces */}
        <div style={{ display: "grid", gap: "0.6rem" }}>
          {filteredItems.map((item) => {
            const meta = STATUS_META[item.status];

            return (
              <div
                key={item.id}
                style={{
                  padding: "0.8rem 0.95rem",
                  borderRadius: 4,
                  border: `1px solid ${cardBorder}`,
                  borderLeft: `4px solid ${meta.borderColor}`,
                  background: isDark ? "#181a1f" : "#ffffff",
                  display: "grid",
                  gap: "0.55rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "0.65rem",
                  }}
                >
                  <div style={{ display: "grid", gap: "0.2rem" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <strong style={{ fontSize: "0.92rem", color: textPrimary }}>
                        {item.label}
                      </strong>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          padding: "0.14rem 0.5rem",
                          borderRadius: 4,
                          background: meta.badgeBg,
                          color: meta.badgeColor,
                          border: `1px solid ${meta.borderColor}`,
                        }}
                      >
                        {meta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleItemRequired(item.id)}
                        title="Basculer obligatoire / facultatif"
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          padding: "0.14rem 0.45rem",
                          borderRadius: 4,
                          border: `1px solid ${cardBorder}`,
                          background: "transparent",
                          color: item.required ? "#ee0000" : textMuted,
                          cursor: "pointer",
                        }}
                      >
                        {item.required ? "Obligatoire" : "Facultatif"}
                      </button>
                    </div>
                    <div style={{ fontSize: "0.76rem", color: textMuted }}>
                      Catégorie : {item.category} • Mis à jour le {item.updated_at}
                      {item.file_name ? ` • Fichier : ${item.file_name}` : ""}
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        padding: "0.32rem 0.65rem",
                        borderRadius: 4,
                        border:
                          item.status === "MISSING"
                            ? "1px solid #ee0000"
                            : `1px solid ${cardBorder}`,
                        background: item.status === "MISSING" ? "#ee0000" : "transparent",
                        color: item.status === "MISSING" ? "#ffffff" : textPrimary,
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        cursor: uploadingDocId === item.id ? "not-allowed" : "pointer",
                        opacity: uploadingDocId === item.id ? 0.65 : 1,
                      }}
                    >
                      <Upload size={13} />
                      <span>
                        {uploadingDocId === item.id
                          ? "Envoi..."
                          : item.status === "MISSING"
                            ? "Uploader la pièce"
                            : "Remplacer fichier"}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                        disabled={uploadingDocId === item.id}
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const selectedFile = e.target.files?.[0];
                          e.currentTarget.value = "";
                          handleFileUploadForItem(item, selectedFile);
                        }}
                      />
                    </label>

                    <select
                      aria-label={`Statut de ${item.label}`}
                      value={item.status}
                      onChange={(e) =>
                        updateItemStatus(item.id, e.target.value as DocumentItemStatus)
                      }
                      style={{
                        padding: "0.35rem 0.55rem",
                        borderRadius: 4,
                        border: `1px solid ${inputBorder}`,
                        background: inputBg,
                        color: textPrimary,
                        fontSize: "0.82rem",
                        fontWeight: 600,
                      }}
                    >
                      <option value="MISSING">Manquante</option>
                      <option value="RECEIVED">Reçue</option>
                      <option value="VERIFIED">Vérifiée</option>
                      <option value="REJECTED">Non conforme</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      title="Supprimer cette pièce"
                      aria-label="Supprimer cette pièce"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 30,
                        height: 30,
                        borderRadius: 4,
                        border: `1px solid ${cardBorder}`,
                        background: "transparent",
                        color: textMuted,
                        cursor: "pointer",
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="Observation de contrôle (ex. manquant cachet banque, passeport valide jusqu'en 2028)..."
                  value={item.notes}
                  onChange={(e) => updateItemNotes(item.id, e.target.value)}
                  style={{
                    padding: "0.38rem 0.6rem",
                    borderRadius: 4,
                    border: `1px solid ${cardBorder}`,
                    background: inputBg,
                    color: textPrimary,
                    fontSize: "0.8rem",
                  }}
                />
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div
              style={{
                padding: "1.25rem",
                textAlign: "center",
                color: textMuted,
                fontSize: "0.86rem",
              }}
            >
              Aucune pièce ne correspond au filtre sélectionné.
            </div>
          )}
        </div>

        {/* Rappel de vigilance si alerte passeport ou pièces rejetées */}
        {(compliance.state === "UNDER_6_MONTHS" || compliance.state === "EXPIRED") && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.55rem",
              padding: "0.75rem 0.9rem",
              borderRadius: 4,
              background: "rgba(238, 0, 0, 0.12)",
              border: "1px solid #ee0000",
              color: isDark ? "#fca5a5" : "#a30000",
              fontSize: "0.84rem",
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={16} color="#ee0000" />
            <span>
              Vigilance consulaire : le passeport ne respecte pas la marge de validité recommandée
              de 6 mois. Informez le client avant dépôt.
            </span>
          </div>
        )}

        {progress.rejectedCount > 0 && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.55rem",
              padding: "0.75rem 0.9rem",
              borderRadius: 4,
              background: "rgba(238, 0, 0, 0.12)",
              border: "1px solid #ee0000",
              color: isDark ? "#fca5a5" : "#a30000",
              fontSize: "0.84rem",
              fontWeight: 600,
            }}
          >
            <XCircle size={16} color="#ee0000" />
            <span>
              {progress.rejectedCount} pièce(s) marquée(s) comme non conforme(s) doivent être
              remplacées avant soumission.
            </span>
          </div>
        )}
      </div>

      {/* Section Facturation & Règlement */}
      <div
        style={{
          background: cardBg,
          padding: "1.15rem 1.25rem",
          borderRadius: 4,
          border: `1px solid ${cardBorder}`,
          borderLeft: "4px solid #f0ab00",
          display: "grid",
          gap: "0.85rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.6rem",
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontWeight: 700,
                color: textPrimary,
                fontSize: "1rem",
              }}
            >
              <CreditCard size={18} color="#f0ab00" />
              <span>Facturation & Règlement — Rappel WhatsApp de paiement</span>
            </div>
            <p style={{ margin: "0.18rem 0 0", fontSize: "0.8rem", color: textMuted }}>
              Suivi du montant total, de l&apos;acompte versé, du solde restant et relance client
              par WhatsApp
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              aria-label="Statut de paiement"
              style={{
                padding: "0.36rem 0.55rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.8rem",
                fontWeight: 700,
              }}
            >
              <option value="PENDING">Statut : En attente</option>
              <option value="DEPOSIT_PAID">Statut : Acompte reçu</option>
              <option value="PAID">Statut : Payé</option>
            </select>

            <input
              type="text"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="Montant total"
              aria-label="Montant total"
              style={{
                padding: "0.36rem 0.55rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.8rem",
                width: 105,
              }}
            />

            <input
              type="text"
              value={depositAmount}
              onChange={(e) => handleDepositChange(e.target.value)}
              placeholder="Acompte versé"
              aria-label="Acompte versé"
              style={{
                padding: "0.36rem 0.55rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.8rem",
                width: 105,
              }}
            />

            <select
              value={paymentCurrency}
              onChange={(e) => setPaymentCurrency(e.target.value)}
              aria-label="Devise"
              style={{
                padding: "0.36rem 0.5rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.8rem",
                fontWeight: 600,
              }}
            >
              <option value="TND">TND</option>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
            </select>

            <span
              style={{
                padding: "0.36rem 0.65rem",
                borderRadius: 4,
                background: isDark ? "#1e293b" : "#fef3c7",
                color: isDark ? "#fde68a" : "#92400e",
                fontSize: "0.8rem",
                fontWeight: 700,
              }}
            >
              Solde : {remainingBalance.toFixed(2)} {paymentCurrency || "TND"}
            </span>

            <input
              type="date"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate(e.target.value)}
              aria-label="Date d'échéance du paiement"
              style={{
                padding: "0.36rem 0.55rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.8rem",
              }}
            />

            <input
              type="text"
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder="Objet du paiement"
              aria-label="Objet du paiement"
              style={{
                padding: "0.36rem 0.6rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.8rem",
                minWidth: 200,
              }}
            />

            <button
              type="button"
              disabled={savePaymentMutation.isPending || !visaId}
              onClick={() => savePaymentMutation.mutate()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                padding: "0.4rem 0.75rem",
                borderRadius: 4,
                border: "none",
                background: "#1d4ed8",
                color: "#ffffff",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: savePaymentMutation.isPending || !visaId ? "not-allowed" : "pointer",
                opacity: savePaymentMutation.isPending || !visaId ? 0.65 : 1,
              }}
            >
              <span>
                {savePaymentMutation.isPending ? "Enregistrement..." : "Enregistrer règlement"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyWhatsappPayment()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                padding: "0.4rem 0.7rem",
                borderRadius: 4,
                border: `1px solid ${cardBorder}`,
                background: "transparent",
                color: textPrimary,
                fontSize: "0.8rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Copy size={14} />
              <span>{paymentCopied ? "Rappel copié" : "Copier rappel paiement"}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenWhatsappPayment}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.42rem 0.85rem",
                borderRadius: 4,
                border: "none",
                background: "#d97706",
                color: "#ffffff",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <MessageSquare size={15} />
              <span>Envoyer rappel paiement WhatsApp</span>
            </button>
          </div>
        </div>

        {savePaymentError && (
          <div
            role="alert"
            style={{
              padding: "0.55rem 0.75rem",
              borderRadius: 4,
              background: "rgba(238, 0, 0, 0.12)",
              border: "1px solid #ee0000",
              color: isDark ? "#fca5a5" : "#a30000",
              fontSize: "0.8rem",
              fontWeight: 600,
            }}
          >
            {savePaymentError}
          </div>
        )}

        {savePaymentSuccess && (
          <div
            role="status"
            style={{
              padding: "0.55rem 0.75rem",
              borderRadius: 4,
              background: "rgba(62, 134, 53, 0.14)",
              border: "1px solid #3e8635",
              color: isDark ? "#86efac" : "#166534",
              fontSize: "0.8rem",
              fontWeight: 600,
            }}
          >
            {savePaymentSuccess}
          </div>
        )}

        <pre
          style={{
            margin: 0,
            padding: "0.7rem 0.85rem",
            borderRadius: 4,
            background: isDark ? "#151515" : "#f8fafc",
            border: `1px solid ${cardBorder}`,
            color: textMuted,
            fontSize: "0.78rem",
            whiteSpace: "pre-wrap",
            fontFamily: "inherit",
            lineHeight: 1.45,
          }}
        >
          {buildWhatsappPaymentText()}
        </pre>
      </div>
    </section>
  );
}