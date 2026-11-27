import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  ChevronDown,
  FileText,
  FolderKanban,
  Globe,
  Home,
  LogOut,
  Menu,
  Moon,
  Sun,
  User,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { AutoSectionTranslator } from "../i18n/AutoText";
import { useLanguage } from "../i18n/LanguageContext";
import { useTheme } from "../theme/ThemeContext";

/**
 * Pour ajouter une nouvelle section : ajoutez simplement un objet ici.
 * Son `label` en français sera traduit automatiquement dans toutes les langues actives.
 */
const navItems = [
  { to: "/", labelKey: "nav.home", label: "Accueil", icon: Home, end: true },
  { to: "/clients", labelKey: "nav.clients", label: "Clients", icon: Users, end: false },
  { to: "/visa-applications", labelKey: "nav.pipeline", label: "Pipeline Visa", icon: FolderKanban, end: false },
  { to: "/groups", labelKey: "nav.groups", label: "Groupes", icon: UsersRound, end: false },
  { to: "/appointments", labelKey: "nav.appointments", label: "Rendez-vous", icon: CalendarClock, end: false },
  { to: "/billing", labelKey: "nav.billing", label: "Facturation", icon: Banknote, end: false },
  { to: "/compliance", labelKey: "nav.compliance", label: "Conformité", icon: AlertTriangle, end: false },
  { to: "/audit-logs", labelKey: "nav.audit", label: "Journal d'Audit", icon: FileText, end: false },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { language, currentConfig, nextConfig, cycleLanguage, t } = useLanguage();
  const location = useLocation();

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userHovered, setUserHovered] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const isIconOnlyViewport = viewportWidth <= 1100 && viewportWidth > 700;
  const isCompactViewport = viewportWidth <= 700;

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      setViewportWidth(width);
      if (width > 700) {
        setMobileMenuOpen(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const barBg = isCompactViewport
    ? isDark
      ? "#1c1e22"
      : "#ffffff"
    : "#151515";
  const barText = isCompactViewport
    ? isDark
      ? "#ffffff"
      : "#151515"
    : "#ffffff";
  const borderCol = isDark ? "#2c2f36" : "#d2d2d2";
  const drawerBg = isDark ? "#1c1e22" : "#ffffff";
  const drawerText = isDark ? "#f5f5f5" : "#151515";

  const userDisplayName = user?.full_name || t("header.users");
  const langButtonTitle = `${currentConfig.label} → ${nextConfig.label}`;

  const renderLanguageButton = (compact: boolean) => (
    <button
      type="button"
      onClick={cycleLanguage}
      title={langButtonTitle}
      aria-label={langButtonTitle}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.28rem",
        height: compact ? 36 : 34,
        padding: compact ? "0 0.45rem" : "0 0.55rem",
        borderRadius: 4,
        border: compact ? "none" : "1px solid #3a3f47",
        background: compact ? "transparent" : "#1f2228",
        color: compact ? barText : "#f5f5f5",
        fontSize: "0.76rem",
        fontWeight: 700,
        letterSpacing: "0.03em",
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      <Globe size={compact ? 17 : 14} color={compact ? barText : "#ee0000"} />
      <span>{language}</span>
    </button>
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: isDark ? "#151515" : "#f0f0f0",
        fontFamily: '"Red Hat Text", "Red Hat Display", system-ui, -apple-system, sans-serif',
        color: isDark ? "#f5f5f5" : "#151515",
      }}
    >
      <header
        style={{
          background: barBg,
          borderTop: isCompactViewport ? "none" : "3px solid #ee0000",
          borderBottom: `1px solid ${isCompactViewport ? borderCol : "#2c2f36"}`,
          boxShadow: isCompactViewport ? "0 2px 6px rgba(0, 0, 0, 0.08)" : "none",
          position: "sticky",
          top: 0,
          zIndex: 40,
          color: barText,
        }}
      >
        <div
          style={{
            maxWidth: 1380,
            margin: "0 auto",
            padding: isCompactViewport ? "0 0.75rem 0 1rem" : "0 1.25rem",
            height: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            flexWrap: "nowrap",
          }}
        >
          {/* Gauche : Marque + Navigation */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: isCompactViewport ? "0.65rem" : "0.9rem",
              flexWrap: "nowrap",
              minWidth: 0,
            }}
          >
            <Link
              to="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                textDecoration: "none",
                color: barText,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: "#ee0000",
                  color: "#ffffff",
                  fontSize: "0.72rem",
                  fontWeight: 900,
                }}
              >
                V
              </span>
              <strong style={{ fontSize: "0.95rem", letterSpacing: "0.01em", color: barText }}>
                VisaEnterpriseCRM V2
              </strong>
            </Link>

            {isCompactViewport ? (
              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-label={t("header.openMenu")}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 44,
                  height: 56,
                  border: "none",
                  borderRadius: 0,
                  background: mobileMenuOpen ? "#b80000" : "#ee0000",
                  color: "#ffffff",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            ) : (
              <nav
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: isIconOnlyViewport ? "0.25rem" : "0.15rem",
                  flexWrap: "nowrap",
                }}
              >
                {navItems.map(({ to, labelKey, label, icon: Icon, end }) => {
                  const translatedLabel = t(labelKey, label);
                  return (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      title={translatedLabel}
                      aria-label={translatedLabel}
                      style={({ isActive }) => ({
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: isIconOnlyViewport ? 0 : "0.3rem",
                        height: 36,
                        width: isIconOnlyViewport ? 36 : "auto",
                        padding: isIconOnlyViewport ? 0 : "0 0.55rem",
                        borderRadius: 4,
                        textDecoration: "none",
                        fontSize: "0.81rem",
                        fontWeight: isActive ? 700 : 500,
                        whiteSpace: "nowrap",
                        background: isActive ? "#24272e" : "transparent",
                        color: isActive ? "#ffffff" : "#b8bbbe",
                        borderBottom: isActive ? "2px solid #ee0000" : "2px solid transparent",
                      })}
                    >
                      <Icon size={isIconOnlyViewport ? 17 : 14} />
                      {!isIconOnlyViewport && <span>{translatedLabel}</span>}
                    </NavLink>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Droite : Actions */}
          {isCompactViewport ? (
            <div style={{ display: "flex", alignItems: "center", gap: "0.2rem", flexShrink: 0 }}>
              {/* Remplace l'ancienne cloche : changement de langue direct au clic */}
              {renderLanguageButton(true)}

              <button
                type="button"
                title={t("header.logout")}
                aria-label={t("header.logout")}
                onClick={() => void logout()}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36,
                  height: 36,
                  border: "none",
                  borderRadius: 4,
                  background: "transparent",
                  color: barText,
                  cursor: "pointer",
                }}
              >
                <LogOut size={18} />
              </button>

              <button
                type="button"
                title={isDark ? t("header.theme.light") : t("header.theme.dark")}
                aria-label={isDark ? t("header.theme.light") : t("header.theme.dark")}
                onClick={toggleTheme}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36,
                  height: 36,
                  border: "none",
                  borderRadius: 4,
                  background: "transparent",
                  color: barText,
                  cursor: "pointer",
                }}
              >
                {isDark ? <Sun size={18} /> : <Moon size={18} />}
              </button>

              <div
                style={{ position: "relative", display: "inline-flex" }}
                onMouseEnter={() => setUserHovered(true)}
                onMouseLeave={() => setUserHovered(false)}
              >
                <Link
                  to="/users"
                  title={userDisplayName}
                  aria-label={userDisplayName}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 36,
                    height: 36,
                    borderRadius: 4,
                    color: barText,
                    textDecoration: "none",
                  }}
                >
                  <User size={18} />
                </Link>
                {userHovered && user?.full_name && (
                  <div
                    role="tooltip"
                    style={{
                      position: "absolute",
                      top: "calc(100% + 6px)",
                      right: 0,
                      background: "#151515",
                      color: "#ffffff",
                      border: "1px solid #3a3f47",
                      borderRadius: 4,
                      padding: "0.35rem 0.6rem",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.25)",
                      pointerEvents: "none",
                      zIndex: 50,
                    }}
                  >
                    {user.full_name}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.55rem",
                fontSize: "0.82rem",
                flexWrap: "nowrap",
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                onClick={() => void logout()}
                title={t("header.logout")}
                aria-label={t("header.logout")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 34,
                  height: 34,
                  borderRadius: 4,
                  border: "1px solid #3a3f47",
                  background: "#1c1e22",
                  color: "#ffffff",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                }}
              >
                <LogOut size={15} />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={isDark ? t("header.theme.light") : t("header.theme.dark")}
                aria-label={isDark ? t("header.theme.light") : t("header.theme.dark")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 34,
                  height: 34,
                  borderRadius: 4,
                  border: "1px solid #3a3f47",
                  background: "#1f2228",
                  color: "#f5f5f5",
                  cursor: "pointer",
                }}
              >
                {isDark ? <Sun size={15} color="#ee0000" /> : <Moon size={15} color="#ee0000" />}
              </button>

              <div
                style={{ position: "relative", display: "inline-flex" }}
                onMouseEnter={() => setUserHovered(true)}
                onMouseLeave={() => setUserHovered(false)}
              >
                <Link
                  to="/users"
                  title={userDisplayName}
                  aria-label={userDisplayName}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 34,
                    height: 34,
                    borderRadius: 4,
                    border: "1px solid #3a3f47",
                    background: "#1f2228",
                    color: "#f5f5f5",
                    textDecoration: "none",
                  }}
                >
                  <User size={15} />
                </Link>
                {userHovered && user?.full_name && (
                  <div
                    role="tooltip"
                    style={{
                      position: "absolute",
                      top: "calc(100% + 6px)",
                      right: 0,
                      background: "#1f2228",
                      color: "#ffffff",
                      border: "1px solid #3a3f47",
                      borderRadius: 4,
                      padding: "0.35rem 0.65rem",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                      pointerEvents: "none",
                      zIndex: 50,
                    }}
                  >
                    {user.full_name}
                  </div>
                )}
              </div>

              {/* À droite de l'icône utilisateur : changement de langue direct au clic */}
              {renderLanguageButton(false)}
            </div>
          )}
        </div>

        {/* Menu accordéon vertical quand la largeur <= 700px */}
        {isCompactViewport && mobileMenuOpen && (
          <nav
            aria-label="Navigation mobile"
            style={{
              background: drawerBg,
              color: drawerText,
              borderTop: `1px solid ${borderCol}`,
              boxShadow: "0 10px 24px rgba(0, 0, 0, 0.14)",
              maxHeight: "calc(100vh - 56px)",
              overflowY: "auto",
            }}
          >
            {navItems.map(({ to, labelKey, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                style={({ isActive }) => ({
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0.95rem 1.5rem",
                  textDecoration: "none",
                  fontSize: "0.98rem",
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? "#ee0000" : drawerText,
                  background: isActive ? (isDark ? "#24272e" : "#fafafa") : "transparent",
                  borderBottom: `1px solid ${borderCol}`,
                })}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.65rem" }}>
                  <Icon size={17} color="#ee0000" />
                  {t(labelKey, label)}
                </span>
                <ChevronDown size={17} color={isDark ? "#b8bbbe" : "#6a6e73"} />
              </NavLink>
            ))}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.9rem 1.5rem",
                background: isDark ? "#151515" : "#f5f5f5",
                fontSize: "0.88rem",
              }}
            >
              <Link
                to="/users"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  color: drawerText,
                  textDecoration: "none",
                }}
              >
                <User size={15} />
                <strong>{user?.full_name}</strong>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                title={t("header.logout")}
                aria-label={t("header.logout")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 34,
                  height: 34,
                  borderRadius: 4,
                  border: "1px solid #ee0000",
                  background: "#ee0000",
                  color: "#ffffff",
                  cursor: "pointer",
                }}
              >
                <LogOut size={15} />
              </button>
            </div>
          </nav>
        )}
      </header>

      <main ref={mainRef} style={{ maxWidth: 1380, margin: "1.5rem auto", padding: "0 1.25rem" }}>
        <AutoSectionTranslator containerRef={mainRef} />
        <Outlet />
      </main>
    </div>
  );
}
