import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: "",
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Erreur inattendue de rendu de la page.",
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("UI ErrorBoundary:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            margin: "1.5rem auto",
            maxWidth: 720,
            padding: "1.25rem",
            borderRadius: 12,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            display: "grid",
            gap: "0.75rem",
          }}
        >
          <strong>Erreur d'affichage détectée</strong>
          <div style={{ fontFamily: "monospace", fontSize: "0.85rem" }}>{this.state.message}</div>
          <div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: "0.45rem 0.9rem",
                borderRadius: 8,
                border: "none",
                background: "#991b1b",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}