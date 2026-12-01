"use client";

/**
 * Rendu sécurisé d’un document TipTap JSON (allowlist Lot 1).
 * Aucun HTML libre — compatible futur affichage public Lot 3.
 *
 * @param {{
 *   doc?: unknown;
 *   className?: string;
 * }} props
 */
export function ArticleBodyView({ doc, className }) {
  if (!doc || typeof doc !== "object") {
    return (
      <p style={{ color: "#94a3b8", fontStyle: "italic", margin: 0 }}>
        Aucun contenu.
      </p>
    );
  }
  const root = /** @type {Record<string, unknown>} */ (doc);
  const children = Array.isArray(root.content) ? root.content : [];
  return (
    <div
      className={className}
      data-testid="article-body-view"
      style={{
        fontSize: "1.05rem",
        lineHeight: 1.65,
        color: "#334155",
      }}
    >
      {children.map((node, i) => (
        <ArticleNode key={i} node={node} />
      ))}
    </div>
  );
}

/**
 * @param {{ node: unknown }} props
 */
function ArticleNode({ node }) {
  if (!node || typeof node !== "object") return null;
  const raw = /** @type {Record<string, unknown>} */ (node);
  const type = typeof raw.type === "string" ? raw.type : "";
  const content = Array.isArray(raw.content) ? raw.content : [];

  if (type === "paragraph") {
    return (
      <p style={{ margin: "0 0 1rem" }}>
        {content.length === 0 ? <br /> : content.map((c, i) => (
          <ArticleNode key={i} node={c} />
        ))}
      </p>
    );
  }

  if (type === "heading") {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const level = Number(attrs.level) === 3 ? 3 : 2;
    const Tag = level === 3 ? "h3" : "h2";
    const style =
      level === 3
        ? {
            margin: "1.35rem 0 0.55rem",
            fontSize: "1.15rem",
            fontWeight: 750,
            letterSpacing: "-0.02em",
            color: "#0f172a",
            lineHeight: 1.3,
          }
        : {
            margin: "1.55rem 0 0.65rem",
            fontSize: "1.35rem",
            fontWeight: 780,
            letterSpacing: "-0.025em",
            color: "#0f172a",
            lineHeight: 1.25,
          };
    return (
      <Tag style={style}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} />
        ))}
      </Tag>
    );
  }

  if (type === "bulletList") {
    return (
      <ul style={{ margin: "0 0 1rem", paddingLeft: "1.35rem" }}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} />
        ))}
      </ul>
    );
  }

  if (type === "orderedList") {
    return (
      <ol style={{ margin: "0 0 1rem", paddingLeft: "1.35rem" }}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} />
        ))}
      </ol>
    );
  }

  if (type === "listItem") {
    return (
      <li style={{ marginBottom: "0.35rem" }}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} />
        ))}
      </li>
    );
  }

  if (type === "hardBreak") {
    return <br />;
  }

  if (type === "text") {
    const text = typeof raw.text === "string" ? raw.text : "";
    const marks = Array.isArray(raw.marks) ? raw.marks : [];
    let el = /** @type {import("react").ReactNode} */ (text);
    for (const mark of marks) {
      if (!mark || typeof mark !== "object") continue;
      const m = /** @type {Record<string, unknown>} */ (mark);
      if (m.type === "bold") {
        el = <strong>{el}</strong>;
      } else if (m.type === "italic") {
        el = <em>{el}</em>;
      } else if (m.type === "link") {
        const attrs =
          m.attrs && typeof m.attrs === "object"
            ? /** @type {Record<string, unknown>} */ (m.attrs)
            : {};
        const href =
          typeof attrs.href === "string" &&
          /^https?:\/\//i.test(attrs.href.trim())
            ? attrs.href.trim()
            : null;
        if (href) {
          el = (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0f766e", fontWeight: 650 }}
            >
              {el}
            </a>
          );
        }
      }
    }
    return <>{el}</>;
  }

  // Types non autorisés : ignorés (défense en profondeur).
  return null;
}
