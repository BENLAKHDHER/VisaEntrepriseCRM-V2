import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { clientsApi } from "../../clients/api/clientsApi";
import { queryKeys } from "../../../shared/query/queryKeys";

export const CUSTOM_OPTION_VALUE = "__CUSTOM__";

export const DESTINATION_COUNTRY_GROUPS: { group: string; options: string[] }[] = [
  {
    group: "Espace Schengen",
    options: [
      "France (Schengen)",
      "Allemagne (Schengen)",
      "Italie (Schengen)",
      "Espagne (Schengen)",
      "Belgique (Schengen)",
      "Pays-Bas (Schengen)",
      "Suisse (Schengen)",
      "Portugal (Schengen)",
      "Autriche (Schengen)",
      "Grèce (Schengen)",
      "Suède (Schengen)",
      "Pologne (Schengen)",
      "République tchèque (Schengen)",
      "Malte (Schengen)",
      "Luxembourg (Schengen)",
      "Danemark (Schengen)",
      "Norvège (Schengen)",
      "Finlande (Schengen)",
      "Hongrie (Schengen)",
      "Croatie (Schengen)",
      "Roumanie (Schengen)",
      "Bulgarie (Schengen)",
      "Slovénie (Schengen)",
      "Slovaquie (Schengen)",
      "Estonie (Schengen)",
      "Lettonie (Schengen)",
      "Lituanie (Schengen)",
      "Islande (Schengen)",
      "Liechtenstein (Schengen)",
    ],
  },
  {
    group: "Europe hors Schengen",
    options: [
      "Royaume-Uni",
      "Irlande",
      "Turquie",
      "Russie",
      "Chypre",
      "Serbie",
      "Bosnie-Herzégovine",
      "Monténégro",
      "Albanie",
      "Ukraine",
      "Biélorussie",
    ],
  },
  {
    group: "Amérique du Nord & Amérique latine",
    options: [
      "Canada",
      "États-Unis (USA)",
      "Mexique",
      "Brésil",
      "Argentine",
      "Chili",
      "Colombie",
      "Pérou",
      "Cuba",
    ],
  },
  {
    group: "Moyen-Orient & Pays du Golfe",
    options: [
      "Émirats arabes unis (Dubaï / Abu Dhabi)",
      "Arabie saoudite",
      "Qatar",
      "Koweït",
      "Oman",
      "Bahreïn",
      "Jordanie",
      "Liban",
      "Égypte",
      "Irak",
    ],
  },
  {
    group: "Maghreb & Afrique",
    options: [
      "Tunisie",
      "Algérie",
      "Maroc",
      "Libye",
      "Mauritanie",
      "Sénégal",
      "Côte d'Ivoire",
      "Cameroun",
      "Mali",
      "Gabon",
      "Congo",
      "République démocratique du Congo",
      "Afrique du Sud",
      "Kenya",
      "Éthiopie",
    ],
  },
  {
    group: "Asie & Océanie",
    options: [
      "Chine",
      "Japon",
      "Corée du Sud",
      "Inde",
      "Thaïlande",
      "Malaisie",
      "Indonésie",
      "Singapour",
      "Vietnam",
      "Philippines",
      "Australie",
      "Nouvelle-Zélande",
    ],
  },
];

export const VISA_CATEGORY_GROUPS: { group: string; options: string[] }[] = [
  {
    group: "Court séjour (Tourisme, Affaires & Visites)",
    options: [
      "Court séjour — Tourisme",
      "Court séjour — Affaires / Professionnel",
      "Court séjour — Visite familiale ou privée",
      "Court séjour — Conférence, congrès ou salon",
      "Court séjour — Soins médicaux",
      "Court séjour — Événement culturel ou sportif",
      "Transit aéroportuaire / terrestre",
    ],
  },
  {
    group: "Études, Stages & Recherche",
    options: [
      "Long séjour — Études supérieures",
      "Court / Long séjour — Stage ou formation",
      "Long séjour — Chercheur / Scientifique",
      "Visa concours / examen d'entrée",
    ],
  },
  {
    group: "Travail & Mobilité professionnelle",
    options: [
      "Long séjour — Travail salarié",
      "Passeport Talent / Travailleur hautement qualifié",
      "Travailleur saisonnier",
      "Mutation intragroupe (ICT)",
      "Investisseur / Création d'entreprise",
    ],
  },
  {
    group: "Famille & Résidence",
    options: [
      "Regroupement familial",
      "Conjoint de ressortissant",
      "Parent d'enfant ressortissant",
      "Visiteur long séjour / Retraité",
    ],
  },
  {
    group: "Régimes spécifiques",
    options: [
      "Visa électronique (e-Visa)",
      "Mission officielle / Diplomatique",
      "Visa humanitaire",
    ],
  },
];

interface CreateVisaModalProps {
  preselectedClientId?: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    client_id: string;
    destination_country: string;
    visa_type: string;
    travel_date: string | null;
    notes: string | null;
  }) => Promise<void>;
}

export function CreateVisaModal({
  preselectedClientId = "",
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: CreateVisaModalProps) {
  const [clientId, setClientId] = useState(preselectedClientId);
  const [selectedDestination, setSelectedDestination] = useState("France (Schengen)");
  const [customDestination, setCustomDestination] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Court séjour — Tourisme");
  const [customVisaType, setCustomVisaType] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [notes, setNotes] = useState("");

  const { data: clientsData } = useQuery({
    queryKey: queryKeys.clients.list({ page: 1, page_size: 100 }),
    queryFn: () => clientsApi.list({ page: 1, page_size: 100 }),
  });

  const isCustomDestination = selectedDestination === CUSTOM_OPTION_VALUE;
  const resolvedDestination = isCustomDestination ? customDestination.trim() : selectedDestination;

  const isCustomCategory = selectedCategory === CUSTOM_OPTION_VALUE;
  const resolvedVisaType = isCustomCategory ? customVisaType.trim() : selectedCategory;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resolvedDestination || !resolvedVisaType) return;
    await onSubmit({
      client_id: clientId,
      destination_country: resolvedDestination,
      visa_type: resolvedVisaType,
      travel_date: travelDate || null,
      notes: notes.trim() || null,
    });
  };

  const inputStyle = {
    width: "100%",
    padding: "0.55rem 0.7rem",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: "0.9rem",
    background: "#fff",
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.45)", display: "grid", placeItems: "center", padding: "1rem", zIndex: 50 }}>
      <div style={{ width: "100%", maxWidth: 540, background: "#fff", borderRadius: 12, padding: "1.5rem", maxHeight: "92vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.15rem" }}>Ouvrir un dossier visa</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer" }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.85rem" }}>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
            Demandeur *
            <select required value={clientId} onChange={(e) => setClientId(e.target.value)} style={inputStyle}>
              <option value="">-- Sélectionner un client --</option>
              {clientsData?.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.last_name} {c.first_name} ({c.passport_number ?? "sans passeport"}{c.national_id ? ` • CIN ${c.national_id}` : ""})
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
            Pays / Zone de destination *
            <select
              required
              value={selectedDestination}
              onChange={(e) => setSelectedDestination(e.target.value)}
              style={inputStyle}
            >
              {DESTINATION_COUNTRY_GROUPS.map((grp) => (
                <optgroup key={grp.group} label={grp.group}>
                  {grp.options.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Destination personnalisée">
                <option value={CUSTOM_OPTION_VALUE}>+ Autre pays / zone (saisir manuellement)...</option>
              </optgroup>
            </select>
          </label>

          {isCustomDestination && (
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Intitulé du pays / zone de destination *
              <input
                required
                autoFocus
                value={customDestination}
                onChange={(e) => setCustomDestination(e.target.value)}
                placeholder="Ex. Nouvelle-Calédonie, Territoires d'outre-mer..."
                style={{ ...inputStyle, borderColor: "#1d4ed8", background: "#f8fafc" }}
              />
            </label>
          )}

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
            Catégorie de visa *
            <select
              required
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              style={inputStyle}
            >
              {VISA_CATEGORY_GROUPS.map((grp) => (
                <optgroup key={grp.group} label={grp.group}>
                  {grp.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Catégorie personnalisée">
                <option value={CUSTOM_OPTION_VALUE}>+ Autre catégorie (saisir manuellement)...</option>
              </optgroup>
            </select>
          </label>

          {isCustomCategory && (
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Intitulé de la catégorie de visa *
              <input
                required
                value={customVisaType}
                onChange={(e) => setCustomVisaType(e.target.value)}
                placeholder="Ex. Visa vacances-travail (PVT), Visa au pair, Visa marin..."
                style={{ ...inputStyle, borderColor: "#1d4ed8", background: "#f8fafc" }}
              />
            </label>
          )}

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
            Date de voyage envisagée
            <input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} style={inputStyle} />
          </label>

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
            Notes d'instruction
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} style={inputStyle} />
          </label>

          {errorMessage && (
            <div role="alert" style={{ padding: "0.6rem", borderRadius: 8, background: "#fef2f2", color: "#b91c1c", fontSize: "0.85rem" }}>
              {errorMessage}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <button type="button" onClick={onClose} style={{ padding: "0.55rem 0.9rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !resolvedDestination || !resolvedVisaType}
              style={{
                padding: "0.55rem 1rem",
                borderRadius: 8,
                border: "none",
                background: "#1d4ed8",
                color: "#fff",
                fontWeight: 600,
                cursor: isSubmitting || !resolvedDestination || !resolvedVisaType ? "not-allowed" : "pointer",
              }}
            >
              {isSubmitting ? "Création..." : "Créer le dossier"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}