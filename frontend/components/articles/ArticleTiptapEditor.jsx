"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { useEffect, useRef } from "react";
import { canonicalizeTipTapDocForCompare } from "@/lib/articleEditor";

/**
 * Éditeur TipTap (chargé uniquement via dynamic import côté page rédaction).
 * Schéma aligné allowlist serveur Lot 1 (pas d’image / tableau / HTML libre).
 *
 * @param {{
 *   value: object;
 *   onChange: (doc: object) => void;
 *   disabled?: boolean;
 * }} props
 */
export function ArticleTiptapEditor({ value, onChange, disabled = false }) {
  const suppressUpdatesRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: {
          rel: "noopener noreferrer",
          target: "_blank",
        },
        validate: (href) => /^https?:\/\//i.test(String(href || "").trim()),
      }),
    ],
    content: value || { type: "doc", content: [{ type: "paragraph" }] },
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "avote-article-tiptap",
        "data-testid": "article-tiptap",
      },
      // Le schéma TipTap retire déjà les nœuds hors allowlist au collage.
      transformPastedHTML(html) {
        return String(html || "");
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (suppressUpdatesRef.current) return;
      onChangeRef.current(ed.getJSON());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  // Sync externe (chargement / sauvegarde) sans marquer dirty.
  useEffect(() => {
    if (!editor || !value) return;
    const currentCanon = JSON.stringify(
      canonicalizeTipTapDocForCompare(editor.getJSON()),
    );
    const nextCanon = JSON.stringify(canonicalizeTipTapDocForCompare(value));
    if (currentCanon === nextCanon) return;
    suppressUpdatesRef.current = true;
    try {
      editor.commands.setContent(value, false);
    } finally {
      // Laisse passer d’éventuels updates sync différés TipTap.
      window.setTimeout(() => {
        suppressUpdatesRef.current = false;
      }, 0);
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <p style={{ color: "#64748b", margin: 0 }}>Chargement de l’éditeur…</p>
    );
  }

  return (
    <div data-testid="article-tiptap-shell">
      <div
        role="toolbar"
        aria-label="Mise en forme"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 4,
          display: "flex",
          flexWrap: "wrap",
          gap: "0.28rem",
          margin: "0 0 0.65rem",
          padding: "0.45rem 0.35rem",
          borderBottom: "1px solid #e2e8f0",
          background: "rgba(255,255,255,0.96)",
          backdropFilter: "blur(6px)",
        }}
      >
        <ToolbarBtn
          label="Gras"
          icon={<IconBold />}
          active={editor.isActive("bold")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
        />
        <ToolbarBtn
          label="Italique"
          icon={<IconItalic />}
          active={editor.isActive("italic")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        />
        <ToolbarBtn
          label="Titre"
          icon={<IconHeading level={2} />}
          active={editor.isActive("heading", { level: 2 })}
          disabled={disabled}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
        />
        <ToolbarBtn
          label="Sous-titre"
          icon={<IconHeading level={3} />}
          active={editor.isActive("heading", { level: 3 })}
          disabled={disabled}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
        />
        <ToolbarBtn
          label="Liste à puces"
          icon={<IconBulletList />}
          active={editor.isActive("bulletList")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        />
        <ToolbarBtn
          label="Liste numérotée"
          icon={<IconOrderedList />}
          active={editor.isActive("orderedList")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarBtn
          label="Lien"
          icon={<IconLink />}
          active={editor.isActive("link")}
          disabled={disabled}
          onClick={() => {
            if (editor.isActive("link")) {
              editor.chain().focus().unsetLink().run();
              return;
            }
            const prev = editor.getAttributes("link").href;
            const raw = window.prompt(
              "URL du lien (http:// ou https://)",
              typeof prev === "string" ? prev : "https://",
            );
            if (raw == null) return;
            const href = raw.trim();
            if (!/^https?:\/\//i.test(href)) {
              window.alert("Lien invalide : HTTP ou HTTPS uniquement.");
              return;
            }
            editor
              .chain()
              .focus()
              .extendMarkRange("link")
              .setLink({ href })
              .run();
          }}
        />
        <ToolbarBtn
          label="Annuler"
          icon={<IconUndo />}
          disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <ToolbarBtn
          label="Rétablir"
          icon={<IconRedo />}
          disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        />
      </div>
      <style>{`
        .avote-article-tiptap {
          min-height: min(52vh, 520px);
          outline: none;
          font-size: 1.05rem;
          line-height: 1.7;
          color: #0f172a;
          padding: 0.15rem 0.15rem 1.25rem;
        }
        .avote-article-tiptap p { margin: 0 0 0.9rem; }
        .avote-article-tiptap h2 {
          margin: 1.25rem 0 0.55rem;
          font-size: 1.4rem;
          font-weight: 780;
          letter-spacing: -0.025em;
        }
        .avote-article-tiptap h3 {
          margin: 1.05rem 0 0.45rem;
          font-size: 1.15rem;
          font-weight: 750;
        }
        .avote-article-tiptap ul, .avote-article-tiptap ol {
          margin: 0 0 0.9rem;
          padding-left: 1.4rem;
        }
        .avote-article-tiptap a {
          color: #0f766e;
          font-weight: 650;
        }
        @media (max-width: 640px) {
          .avote-article-tiptap {
            min-height: 280px;
            font-size: 1rem;
          }
        }
      `}</style>
      <EditorContent editor={editor} />
    </div>
  );
}

function ToolbarBtn({ label, icon, onClick, active = false, disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      style={{
        width: 36,
        height: 36,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 9,
        border: active ? "1.5px solid #0f766e" : "1px solid #cbd5e1",
        background: active ? "#ecfdf5" : "#fff",
        color: active ? "#0f766e" : "#334155",
        boxShadow: active ? "inset 0 0 0 1px rgba(15,118,110,0.12)" : "none",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        fontFamily: "inherit",
        padding: 0,
      }}
    >
      {icon}
    </button>
  );
}

function IconBold() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M7 5h6.2a3.8 3.8 0 0 1 0 7.6H7V5zm0 7.6h7.1A3.95 3.95 0 0 1 14.1 21H7v-8.4zM9.2 7.1v3.4h3.8a1.7 1.7 0 0 0 0-3.4H9.2zm0 5.5V18.9h4.7a1.85 1.85 0 1 0 0-3.7H9.2z" />
    </svg>
  );
}

function IconItalic() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M10 5h9v2.1h-3.1l-3.6 9.8H16V19H7v-2.1h3.1L13.7 7.1H10V5z" />
    </svg>
  );
}

function IconHeading({ level }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <text
        x="3"
        y="17"
        fontSize="13"
        fontWeight="800"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {`H${level}`}
      </text>
    </svg>
  );
}

function IconBulletList() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <circle cx="5" cy="7" r="1.6" />
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="5" cy="17" r="1.6" />
      <rect x="9" y="6" width="12" height="2" rx="1" />
      <rect x="9" y="11" width="12" height="2" rx="1" />
      <rect x="9" y="16" width="12" height="2" rx="1" />
    </svg>
  );
}

function IconOrderedList() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <text x="2" y="8.5" fontSize="7" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
        1
      </text>
      <text x="2" y="13.5" fontSize="7" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
        2
      </text>
      <text x="2" y="18.5" fontSize="7" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
        3
      </text>
      <rect x="9" y="6" width="12" height="2" rx="1" />
      <rect x="9" y="11" width="12" height="2" rx="1" />
      <rect x="9" y="16" width="12" height="2" rx="1" />
    </svg>
  );
}

function IconLink() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L11 4.93" />
      <path d="M14 11a5 5 0 0 0-7.07 0L4.81 13.12a5 5 0 0 0 7.07 7.07L13 19.07" />
    </svg>
  );
}

function IconUndo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </svg>
  );
}

function IconRedo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </svg>
  );
}
