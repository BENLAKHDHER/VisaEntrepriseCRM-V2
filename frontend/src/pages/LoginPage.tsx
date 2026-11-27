import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { useAuth } from "../shared/auth/AuthContext";
import { useTheme } from "../shared/theme/ThemeContext";
import { ApiError } from "../shared/api/client";

export function LoginPage() {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState("admin@visacrm.tn");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate("/", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Impossible de contacter le serveur d'authentification.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardBg = isDark ? "#1c1e22" : "#ffffff";
  const cardBorder = isDark ? "#2c2f36" : "#d2d2d2";
  const textPrimary = isDark ? "#f5f5f5" : "#151515";
  const textSecondary = isDark ? "#b8bbbe" : "#4f5255";
  const inputBg = isDark ? "#151515" : "#ffffff";
  const inputBorder = isDark ? "#3a3f47" : "#8a8d90";

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateRows: "auto 1fr auto",
        background: isDark
          ? "radial-gradient(circle at top, #24272e 0%, #151515 62%)"
          : "radial-gradient(circle at top, #26292e 0%, #151515 70%)",
        fontFamily: '"Red Hat Text", "Red Hat Display", system-ui, -apple-system, sans-serif',
        color: "#f5f5f5",
      }}
    >
      {/* Barre supérieure type Red Hat SSO */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "0.85rem 1.75rem",
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          background: "rgba(21, 21, 21, 0.92)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <span
            style={{
              display: "inline-block",
              width: 10,
              height: 22,
              background: "#ee0000",
              borderRadius: 2,
            }}
          />
          <span style={{ fontWeight: 700, letterSpacing: "0.03em", fontSize: "0.95rem", color: "#ffffff" }}>
            VisaEnterpriseCRM
          </span>
          <span style={{ fontSize: "0.78rem", color: "#a3a7ad", borderLeft: "1px solid #33373f", paddingLeft: "0.6rem" }}>
            Single Sign-On
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.35rem",
            padding: "0.38rem 0.7rem",
            borderRadius: 4,
            border: "1px solid #3a3f47",
            background: "#1f2228",
            color: "#f5f5f5",
            fontSize: "0.8rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
          <span>{isDark ? "Mode Clair" : "Profil Dark"}</span>
        </button>
      </header>

      {/* Carte centrale d'authentification */}
      <main style={{ display: "grid", placeItems: "center", padding: "1.5rem 1rem" }}>
        <form
          onSubmit={handleSubmit}
          autoComplete="off"
          style={{
            width: "100%",
            maxWidth: 440,
            background: cardBg,
            color: textPrimary,
            borderRadius: 4,
            borderTop: "4px solid #ee0000",
            borderLeft: `1px solid ${cardBorder}`,
            borderRight: `1px solid ${cardBorder}`,
            borderBottom: `1px solid ${cardBorder}`,
            padding: "2.1rem 2rem",
            boxShadow: "0 20px 45px rgba(0, 0, 0, 0.5)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.4rem" }}>
            <ShieldCheck size={24} color="#ee0000" />
            <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700, color: textPrimary }}>
              Connexion à votre compte
            </h1>
          </div>
          <p style={{ margin: "0 0 1.6rem", color: textSecondary, fontSize: "0.88rem", lineHeight: 1.45 }}>
            Authentifiez-vous pour accéder à l'espace opérationnel <strong>VisaEnterpriseCRM V2</strong>.
          </p>

          <label style={{ display: "block", marginBottom: "1.1rem" }}>
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                fontSize: "0.85rem",
                fontWeight: 600,
                color: textPrimary,
                marginBottom: "0.4rem",
              }}
            >
              <Mail size={14} color="#ee0000" /> Adresse email
            </span>
            <input
              type="email"
              name="visa_crm_admin_email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.62rem 0.75rem",
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                borderBottomWidth: 2,
                background: inputBg,
                color: textPrimary,
                fontSize: "0.94rem",
              }}
            />
          </label>

          <label style={{ display: "block", marginBottom: "1.35rem" }}>
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                fontSize: "0.85rem",
                fontWeight: 600,
                color: textPrimary,
                marginBottom: "0.4rem",
              }}
            >
              <Lock size={14} color="#ee0000" /> Mot de passe
            </span>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"}
                name="visa_crm_admin_password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••••"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "0.62rem 2.4rem 0.62rem 0.75rem",
                  borderRadius: 4,
                  border: `1px solid ${inputBorder}`,
                  borderBottomWidth: 2,
                  background: inputBg,
                  color: textPrimary,
                  fontSize: "0.94rem",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: textSecondary,
                  cursor: "pointer",
                  display: "inline-flex",
                  padding: 4,
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {errorMessage && (
            <div
              role="alert"
              style={{
                padding: "0.65rem 0.8rem",
                borderRadius: 4,
                borderLeft: "4px solid #c9190b",
                background: isDark ? "rgba(201, 25, 11, 0.16)" : "#fef2f2",
                color: isDark ? "#fca5a5" : "#a30000",
                fontSize: "0.85rem",
                marginBottom: "1.15rem",
              }}
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              width: "100%",
              padding: "0.72rem 1rem",
              borderRadius: 4,
              border: "none",
              background: isSubmitting ? "#9e2a2b" : "#ee0000",
              color: "#ffffff",
              fontSize: "0.95rem",
              fontWeight: 700,
              letterSpacing: "0.02em",
              cursor: isSubmitting ? "not-allowed" : "pointer",
            }}
          >
            {isSubmitting ? "Connexion en cours..." : "Se connecter"}
          </button>
        </form>
      </main>

      <footer
        style={{
          padding: "0.75rem 1.75rem",
          fontSize: "0.78rem",
          color: "#8a8d90",
          borderTop: "1px solid rgba(255, 255, 255, 0.06)",
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <span>VisaEnterpriseCRM V2 — Accès restreint au personnel autorisé</span>
        <span>Identité visuelle inspirée Red Hat SSO</span>
      </footer>
    </div>
  );
}