import { useEffect, useRef } from "react";
import { useLanguage } from "./LanguageContext";

interface TProps {
  children: string;
  translationKey?: string;
}

/**
 * Composant JSX minimaliste : <T>Nouveau dossier</T>
 * Traduit automatiquement vers la langue active et met en cache le résultat.
 */
export function T({ children, translationKey }: TProps) {
  const { t } = useLanguage();
  return <>{translationKey ? t(translationKey, children) : t(children)}</>;
}

// Motifs métier à ne JAMAIS traduire (noms propres, passeports, références, dates, montants)
const NON_TRANSLATABLE_PATTERN =
  /^(VISA-\d{4}-[A-Z0-9]+|[A-Z0-9]{6,12}|\d+([.,]\d+)?\s*(TND|EUR|USD|%)?|\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}|.+@.+\..+)$/;

/**
 * Observateur DOM automatique sur le conteneur <main> :
 * Traduit automatiquement les titres (h1-h4), boutons, en-têtes de tableaux (th)
 * et labels des pages Dashboard, Clients et Pipeline Visa lors du changement de langue.
 */
export function AutoSectionTranslator({ containerRef }: { containerRef: React.RefObject<HTMLElement | null> }) {
  const { language, t } = useLanguage();
  const originalsMap = useRef<WeakMap<Text, string>>(new WeakMap());

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const TARGET_TAGS = new Set(["H1", "H2", "H3", "H4", "TH", "BUTTON", "LABEL", "CAPTION"]);

    const isEligibleNode = (node: Text): boolean => {
      const parent = node.parentElement;
      if (!parent) return false;
      if (parent.closest("[data-no-translate='true']")) return false;

      // Vérifier si l'élément ou un parent proche est un titre, th, button ou label
      let el: HTMLElement | null = parent;
      let matched = false;
      while (el && el !== root) {
        if (TARGET_TAGS.has(el.tagName) || el.hasAttribute("data-translate")) {
          matched = true;
          break;
        }
        el = el.parentElement;
      }
      if (!matched) return false;

      const raw = (originalsMap.current.get(node) ?? node.nodeValue ?? "").trim();
      if (raw.length < 2 || raw.length > 120) return false;
      if (NON_TRANSLATABLE_PATTERN.test(raw)) return false;

      return true;
    };

    const translateTree = () => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let current = walker.nextNode();
      while (current) {
        if (current.nodeType === Node.TEXT_NODE && isEligibleNode(current as Text)) {
          nodes.push(current as Text);
        }
        current = walker.nextNode();
      }

      for (const textNode of nodes) {
        const currentText = textNode.nodeValue ?? "";
        if (!originalsMap.current.has(textNode)) {
          originalsMap.current.set(textNode, currentText);
        }
        const original = originalsMap.current.get(textNode)!;
        const trimmed = original.trim();
        if (!trimmed) continue;

        if (language === "FR") {
          if (textNode.nodeValue !== original) {
            textNode.nodeValue = original;
          }
        } else {
          const translated = t(trimmed);
          const leadingSpace = original.match(/^\s*/)?.[0] ?? "";
          const trailingSpace = original.match(/\s*$/)?.[0] ?? "";
          const nextValue = `${leadingSpace}${translated}${trailingSpace}`;
          if (textNode.nodeValue !== nextValue) {
            textNode.nodeValue = nextValue;
          }
        }
      }
    };

    translateTree();

    const observer = new MutationObserver(() => {
      translateTree();
    });
    observer.observe(root, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [language, t, containerRef]);

  return null;
}
