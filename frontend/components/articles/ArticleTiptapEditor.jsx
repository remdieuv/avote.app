"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { useEffect } from "react";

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
      onChange(ed.getJSON());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  // Sync externe (chargement article) sans boucle.
  useEffect(() => {
    if (!editor || !value) return;
    const current = JSON.stringify(editor.getJSON());
    const next = JSON.stringify(value);
    if (current !== next) {
      editor.commands.setContent(value, false);
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <p style={{ color: "#64748b", margin: 0 }}>Chargement de l’éditeur…</p>
    );
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.35rem",
          marginBottom: "0.55rem",
          paddingBottom: "0.55rem",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <ToolbarBtn
          label="Gras"
          active={editor.isActive("bold")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
        />
        <ToolbarBtn
          label="Italique"
          active={editor.isActive("italic")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        />
        <ToolbarBtn
          label="Titre"
          active={editor.isActive("heading", { level: 2 })}
          disabled={disabled}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
        />
        <ToolbarBtn
          label="Sous-titre"
          active={editor.isActive("heading", { level: 3 })}
          disabled={disabled}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
        />
        <ToolbarBtn
          label="Liste"
          active={editor.isActive("bulletList")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        />
        <ToolbarBtn
          label="Numérotée"
          active={editor.isActive("orderedList")}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarBtn
          label="Lien"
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
          disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <ToolbarBtn
          label="Rétablir"
          disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        />
      </div>
      <style>{`
        .avote-article-tiptap {
          min-height: 280px;
          outline: none;
          font-size: 1.02rem;
          line-height: 1.65;
          color: #0f172a;
        }
        .avote-article-tiptap p { margin: 0 0 0.85rem; }
        .avote-article-tiptap h2 {
          margin: 1.2rem 0 0.5rem;
          font-size: 1.35rem;
          font-weight: 780;
          letter-spacing: -0.025em;
        }
        .avote-article-tiptap h3 {
          margin: 1rem 0 0.4rem;
          font-size: 1.12rem;
          font-weight: 750;
        }
        .avote-article-tiptap ul, .avote-article-tiptap ol {
          margin: 0 0 0.85rem;
          padding-left: 1.35rem;
        }
        .avote-article-tiptap a {
          color: #0f766e;
          font-weight: 650;
        }
      `}</style>
      <EditorContent editor={editor} />
    </div>
  );
}

function ToolbarBtn({ label, onClick, active = false, disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      style={{
        padding: "0.35rem 0.65rem",
        borderRadius: 8,
        border: active ? "1px solid #0f766e" : "1px solid #cbd5e1",
        background: active ? "#ecfdf5" : "#fff",
        color: active ? "#0f766e" : "#334155",
        fontSize: "0.78rem",
        fontWeight: 650,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        fontFamily: "inherit",
      }}
    >
      {label}
    </button>
  );
}
