"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ARTICLE_QUESTION_MAX,
  ARTICLE_QUESTION_NODE,
  ARTICLE_RESULT_MAX,
  ARTICLE_RESULT_NODE,
  articleQuestionDisplayTitle,
  articleResultInsertLockMessage,
  canInsertArticleResults,
  canonicalizeTipTapDocForCompare,
  collectArticleQuestionPollIds,
  collectArticleResultPollIds,
  isArticleQuestionCompatiblePoll,
  isArticleResultSelectablePoll,
} from "@/lib/articleEditor";
import { ArticleQuestionExtension } from "@/components/articles/articleQuestionExtension";
import { ArticleResultExtension } from "@/components/articles/articleResultExtension";
import { ArticleQuestionCatalogProvider } from "@/components/articles/ArticleQuestionCatalogContext";

/**
 * Éditeur TipTap (chargé uniquement via dynamic import côté page rédaction).
 * Schéma aligné allowlist serveur (V1 + articleQuestion + articleResult).
 *
 * @param {{
 *   value: object;
 *   onChange: (doc: object) => void;
 *   disabled?: boolean;
 *   polls?: Array<{
 *     id: string;
 *     question?: string | null;
 *     title?: string | null;
 *     type?: string | null;
 *     leadEnabled?: boolean;
 *     status?: string | null;
 *     landingResultHidden?: boolean;
 *   }> | null;
 *   eventMeta?: {
 *     liveState?: string | null;
 *     isLocked?: boolean;
 *     isLiveConsumed?: boolean | null;
 *     consultationMode?: string | null;
 *     landingKeepResultsAfter?: boolean | null;
 *     selfServiceSelectedPollIds?: string[] | null;
 *   } | null;
 * }} props
 */
export function ArticleTiptapEditor({
  value,
  onChange,
  disabled = false,
  polls = null,
  eventMeta = null,
}) {
  const suppressUpdatesRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [resultPickerOpen, setResultPickerOpen] = useState(false);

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
      ArticleQuestionExtension,
      ArticleResultExtension,
    ],
    content: value || { type: "doc", content: [{ type: "paragraph" }] },
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "avote-article-tiptap",
        "data-testid": "article-tiptap",
      },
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
      window.setTimeout(() => {
        suppressUpdatesRef.current = false;
      }, 0);
    }
  }, [editor, value]);

  const insertedIds = useMemo(
    () => collectArticleQuestionPollIds(value),
    [value],
  );
  const insertedResultIds = useMemo(
    () => collectArticleResultPollIds(value),
    [value],
  );
  const questionCount = insertedIds.length;
  const resultCount = insertedResultIds.length;
  const atLimit = questionCount >= ARTICLE_QUESTION_MAX;
  const atResultLimit = resultCount >= ARTICLE_RESULT_MAX;
  const resultsUnlocked = canInsertArticleResults(eventMeta);
  const resultLockMessage = articleResultInsertLockMessage(eventMeta);

  const compatiblePolls = useMemo(() => {
    const list = Array.isArray(polls) ? polls : [];
    return list.filter(
      (p) =>
        p &&
        typeof p.id === "string" &&
        p.id.trim() &&
        isArticleQuestionCompatiblePoll(p),
    );
  }, [polls]);

  const availablePolls = useMemo(() => {
    const used = new Set(insertedIds);
    return compatiblePolls.filter((p) => !used.has(String(p.id).trim()));
  }, [compatiblePolls, insertedIds]);

  const availableResultPolls = useMemo(() => {
    const list = Array.isArray(polls) ? polls : [];
    const used = new Set(insertedResultIds);
    return list.filter(
      (p) =>
        p &&
        typeof p.id === "string" &&
        p.id.trim() &&
        !used.has(String(p.id).trim()) &&
        isArticleResultSelectablePoll({ event: eventMeta || {}, poll: p }),
    );
  }, [polls, insertedResultIds, eventMeta]);

  function insertPoll(pollId) {
    if (!editor || disabled || atLimit) return;
    const id = String(pollId || "").trim();
    if (!id || insertedIds.includes(id)) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: ARTICLE_QUESTION_NODE,
        attrs: { pollId: id },
      })
      .run();
    setPickerOpen(false);
  }

  function insertResult(pollId) {
    if (!editor || disabled || !resultsUnlocked || atResultLimit) return;
    const id = String(pollId || "").trim();
    if (!id || insertedResultIds.includes(id)) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: ARTICLE_RESULT_NODE,
        attrs: { pollId: id },
      })
      .run();
    setResultPickerOpen(false);
  }

  if (!editor) {
    return (
      <p style={{ color: "#64748b", margin: 0 }}>Chargement de l’éditeur…</p>
    );
  }

  return (
    <ArticleQuestionCatalogProvider polls={polls} eventMeta={eventMeta}>
      <div data-testid="article-tiptap-shell">
        <div
          role="toolbar"
          aria-label="Mise en forme"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 2,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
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
            label="Insérer une question"
            icon={<IconQuestion />}
            disabled={disabled || atLimit}
            onClick={() => setPickerOpen(true)}
            wide
          />
          <ToolbarBtn
            label="Insérer un résultat"
            icon={<IconResult />}
            disabled={disabled || !resultsUnlocked || atResultLimit}
            onClick={() => {
              if (!resultsUnlocked) return;
              setResultPickerOpen(true);
            }}
            wide
            testId="article-insert-result"
            titleExtra={
              !resultsUnlocked && resultLockMessage
                ? resultLockMessage
                : atResultLimit
                  ? `Limite de ${ARTICLE_RESULT_MAX} blocs résultats atteinte.`
                  : undefined
            }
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
          <span
            data-testid="article-question-counter"
            style={{
              marginLeft: "auto",
              fontSize: "0.75rem",
              fontWeight: 650,
              color: atLimit || atResultLimit ? "#b45309" : "#64748b",
              padding: "0.2rem 0.35rem",
            }}
          >
            {questionCount}/{ARTICLE_QUESTION_MAX} questions · {resultCount}/
            {ARTICLE_RESULT_MAX} résultats
          </span>
        </div>
        {!resultsUnlocked && resultLockMessage ? (
          <p
            data-testid="article-result-lock-hint"
            style={{
              margin: "0 0 0.65rem",
              fontSize: "0.8rem",
              color: "#64748b",
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            {resultLockMessage}
          </p>
        ) : null}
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

        {pickerOpen ? (
          <QuestionPickerModal
            polls={availablePolls}
            atLimit={atLimit}
            onClose={() => setPickerOpen(false)}
            onPick={insertPoll}
          />
        ) : null}
        {resultPickerOpen ? (
          <ResultPickerModal
            polls={availableResultPolls}
            atLimit={atResultLimit}
            onClose={() => setResultPickerOpen(false)}
            onPick={insertResult}
          />
        ) : null}
      </div>
    </ArticleQuestionCatalogProvider>
  );
}

function ResultPickerModal({ polls, atLimit, onClose, onPick }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insérer un résultat"
      data-testid="article-result-picker"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "rgba(15, 23, 42, 0.45)",
        display: "grid",
        placeItems: "center",
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(440px, 100%)",
          maxHeight: "min(70vh, 520px)",
          overflow: "auto",
          background: "#fff",
          borderRadius: 14,
          border: "1px solid #e2e8f0",
          boxShadow: "0 18px 50px rgba(15,23,42,0.18)",
          padding: "1rem 1rem 0.85rem",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            marginBottom: "0.75rem",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: "1.05rem",
              fontWeight: 780,
              color: "#0f172a",
            }}
          >
            Insérer un résultat
          </h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: "1px solid #cbd5e1",
              background: "#fff",
              borderRadius: 8,
              padding: "0.3rem 0.55rem",
              cursor: "pointer",
              fontWeight: 650,
              color: "#64748b",
              fontFamily: "inherit",
            }}
          >
            Fermer
          </button>
        </div>
        {atLimit ? (
          <p style={{ margin: 0, color: "#b45309", fontSize: "0.9rem" }}>
            Limite de {ARTICLE_RESULT_MAX} blocs résultats atteinte.
          </p>
        ) : polls.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
            Aucune question exposable pour un bloc résultat (déjà insérées,
            masquées, type non supporté ou restrictions de visibilité).
          </p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: "0.4rem",
            }}
          >
            {polls.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  data-testid="article-result-pick"
                  onClick={() => onPick(p.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    borderRadius: 10,
                    padding: "0.65rem 0.75rem",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      fontWeight: 700,
                      color: "#0f172a",
                      fontSize: "0.92rem",
                      lineHeight: 1.35,
                    }}
                  >
                    {articleQuestionDisplayTitle(p)}
                  </span>
                  <span
                    style={{
                      display: "block",
                      marginTop: 4,
                      fontSize: "0.72rem",
                      color: "#64748b",
                      fontWeight: 650,
                    }}
                  >
                    {questionTypeLabel(p)} · Résultats
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function QuestionPickerModal({ polls, atLimit, onClose, onPick }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insérer une question"
      data-testid="article-question-picker"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "rgba(15, 23, 42, 0.45)",
        display: "grid",
        placeItems: "center",
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(440px, 100%)",
          maxHeight: "min(70vh, 520px)",
          overflow: "auto",
          background: "#fff",
          borderRadius: 14,
          border: "1px solid #e2e8f0",
          boxShadow: "0 18px 50px rgba(15,23,42,0.18)",
          padding: "1rem 1rem 0.85rem",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            marginBottom: "0.75rem",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: "1.05rem",
              fontWeight: 780,
              color: "#0f172a",
            }}
          >
            Insérer une question
          </h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: "1px solid #cbd5e1",
              background: "#fff",
              borderRadius: 8,
              padding: "0.3rem 0.55rem",
              cursor: "pointer",
              fontWeight: 650,
              color: "#64748b",
              fontFamily: "inherit",
            }}
          >
            Fermer
          </button>
        </div>
        {atLimit ? (
          <p style={{ margin: 0, color: "#b45309", fontSize: "0.9rem" }}>
            Limite de {ARTICLE_QUESTION_MAX} questions atteinte.
          </p>
        ) : polls.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
            Aucune question compatible disponible (déjà insérées, absentes ou
            type non supporté).
          </p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: "0.4rem",
            }}
          >
            {polls.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  data-testid="article-question-pick"
                  onClick={() => onPick(p.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    borderRadius: 10,
                    padding: "0.65rem 0.75rem",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      fontWeight: 700,
                      color: "#0f172a",
                      fontSize: "0.92rem",
                      lineHeight: 1.35,
                    }}
                  >
                    {articleQuestionDisplayTitle(p)}
                  </span>
                  <span
                    style={{
                      display: "block",
                      marginTop: 4,
                      fontSize: "0.72rem",
                      color: "#64748b",
                      fontWeight: 650,
                    }}
                  >
                    {questionTypeLabel(p)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** @param {{ type?: unknown; leadEnabled?: unknown }} poll */
function questionTypeLabel(poll) {
  if (Boolean(poll.leadEnabled)) return "Lead";
  const t = String(poll.type || "").toUpperCase();
  if (t === "MULTIPLE_CHOICE") return "Choix multiple";
  if (t === "QUIZ") return "Quiz";
  if (t === "CONTEST_ENTRY") return "Concours";
  if (t === "YES_NO") return "Oui / Non";
  if (t === "RATING") return "Échelle de notation";
  if (t === "RANKING") return "Classement par préférence";
  if (t === "OPEN_TEXT") return "Texte libre";
  if (t === "WORD_CLOUD") return "Nuage de mots";
  return "Choix unique";
}

function ToolbarBtn({
  label,
  icon,
  onClick,
  active = false,
  disabled = false,
  wide = false,
  testId,
  titleExtra,
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={titleExtra || label}
      data-testid={testId}
      aria-pressed={active}
      style={{
        width: wide ? "auto" : 36,
        minWidth: wide ? undefined : 36,
        height: 36,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: wide ? 6 : 0,
        borderRadius: 9,
        border: active ? "1.5px solid #0f766e" : "1px solid #cbd5e1",
        background: active ? "#ecfdf5" : "#fff",
        color: active ? "#0f766e" : "#334155",
        boxShadow: active ? "inset 0 0 0 1px rgba(15,118,110,0.12)" : "none",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        fontFamily: "inherit",
        padding: wide ? "0 0.55rem" : 0,
        fontSize: wide ? "0.72rem" : undefined,
        fontWeight: wide ? 700 : undefined,
      }}
    >
      {icon}
      {wide ? <span>{label}</span> : null}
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

function IconQuestion() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.25c-.7.35-1.1.85-1.1 1.75" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconResult() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <rect x="4" y="13" width="3.5" height="7" rx="1" />
      <rect x="10.25" y="8" width="3.5" height="12" rx="1" />
      <rect x="16.5" y="4" width="3.5" height="16" rx="1" />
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
