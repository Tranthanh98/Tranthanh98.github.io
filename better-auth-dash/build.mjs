#!/usr/bin/env node
// Builds static HTML documentation pages from better-auth-dashboard/docs/*.md,
// syncs the shared header, footer and docs sidebar across hand-written pages,
// and writes sitemap.xml.
// Zero dependencies. Run: node better-auth-dash/build.mjs [path-to-product-docs-dir]

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ORIGIN = "https://better-auth-panel.bythanh.dev";
const REPO_URL = "https://github.com/Tranthanh98/better-auth-dashboard";
const DEFAULT_DOCS_SRC = path.resolve(__dirname, "../../better-auth-dashboard/docs");
const docsSrcDir = path.resolve(process.argv[2] || process.env.DOCS_SRC || DEFAULT_DOCS_SRC);
const docsOutDir = path.join(__dirname, "docs");

const NAV_TABS = [
  { id: "overview", label: "Overview", path: "" },
  { id: "install", label: "Install", path: "install/" },
  { id: "features", label: "Features", path: "features/" },
  { id: "customize", label: "Customize", path: "customize/" },
  { id: "docs", label: "Docs", path: "docs/" },
];

/** Ordered docs pages (both hand-written and generated from product Markdown). */
const DOCS_PAGES = [
  {
    slug: "",
    file: null,
    navTitle: "Overview",
    description: "Guides and reference for setting up and configuring Better Auth Panel.",
  },
  {
    slug: "configuration",
    file: "configuration.md",
    navTitle: "Configuration",
    description: "Plugin options, theming and additionalFields configuration for Better Auth Panel.",
    editPath: "docs/configuration.md",
  },
  {
    slug: "actions",
    file: "actions.md",
    navTitle: "Custom actions",
    description: "Add custom buttons and server-side actions to user and organization pages in Better Auth Panel.",
    editPath: "docs/actions.md",
  },
  {
    slug: "pages",
    file: "pages.md",
    navTitle: "Custom pages",
    description: "Add your own data pages and menu links to Better Auth Panel with one server function.",
    editPath: "docs/pages.md",
  },
  {
    slug: "access",
    file: "access.md",
    navTitle: "Access and security",
    description: "First admin setup, limited dashboard roles, sign-in security and the security model.",
    editPath: "docs/access.md",
  },
  {
    slug: "audit-log",
    file: "audit-log.md",
    navTitle: "Audit log",
    description: "Opt-in audit log for admin actions and user account events in your own database.",
    editPath: "docs/audit-log.md",
  },
  {
    slug: "analytics",
    file: "analytics.md",
    navTitle: "Analytics",
    description: "Opt-in sign-in counts, active users, cohort retention and country map configuration.",
    editPath: "docs/analytics.md",
  },
  {
    slug: "upgrade",
    file: "upgrade-from-0.1.md",
    navTitle: "Upgrade from 0.1",
    description: "How to upgrade from the 0.1 Express adapter to the Better Auth plugin.",
    editPath: "docs/upgrade-from-0.1.md",
  },
  {
    slug: "upgrade-from-better-auth-admin",
    file: "upgrade-from-better-auth-admin.md",
    navTitle: "Upgrade from better-auth-admin",
    description: "How to switch from better-auth-admin to better-auth-panel with no database migration or URL changes.",
    editPath: "docs/upgrade-from-better-auth-admin.md",
  },
  {
    slug: "questions",
    file: null,
    navTitle: "Questions",
    description: "Answers to common questions about Better Auth Panel.",
  },
];

/** Hand-written pages whose header/footer (and docs sidebar / agent prompt) are synced between comment markers. */
const HANDWRITTEN_PAGES = [
  { file: "index.html", rootRel: "", activeTab: "overview", agentPrompt: "hidden" },
  { file: "install/index.html", rootRel: "../", activeTab: "install", agentPrompt: "code" },
  { file: "features/index.html", rootRel: "../", activeTab: "features" },
  { file: "customize/index.html", rootRel: "../", activeTab: "customize" },
  { file: "docs/index.html", rootRel: "../", activeTab: "docs", docsSlug: "" },
  { file: "docs/questions/index.html", rootRel: "../../", activeTab: "docs", docsSlug: "questions" },
  { file: "404.html", rootRel: "/", activeTab: null },
];

const SITEMAP_PATHS = [
  "/",
  "/install/",
  "/features/",
  "/customize/",
  ...DOCS_PAGES.map((p) => (p.slug ? `/docs/${p.slug}/` : "/docs/")),
];

const MD_FILE_TO_SLUG = new Map(
  DOCS_PAGES.filter((p) => p.file).map((p) => [p.file, p.slug])
);

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveTabHref(rootRel, tabPath) {
  if (rootRel === "/") return `/${tabPath}`;
  if (tabPath === "") return rootRel || "./";
  return `${rootRel}${tabPath}`;
}

function renderHeader(rootRel, activeTab) {
  const brandHref = rootRel === "/" ? "/" : rootRel || "./";
  const tabsHtml = NAV_TABS.map((tab) => {
    const href = resolveTabHref(rootRel, tab.path);
    const current = tab.id === activeTab ? ' aria-current="page"' : "";
    return `      <a href="${href}"${current}>${tab.label}</a>`;
  }).join("\n");

  return `<header class="site-header">
  <div class="wrap">
    <div class="header-top">
      <a class="brand" href="${brandHref}">
        <span class="logo-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="24" height="24"><path class="logo-tile" d="M0 0h64v64H0z"/><circle class="logo-head" cx="32" cy="23.5" r="12"/><path class="logo-body" d="M26 33.5h12l6 19H20z"/></svg>
        </span>
        <span>Better Auth Panel</span>
      </a>
      <div class="header-actions">
        <a class="icon-btn" href="${REPO_URL}">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>
          <span>GitHub</span>
        </a>
        <button type="button" class="icon-btn theme-toggle" data-theme-toggle aria-label="Switch color mode">
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          <span class="btn-label-sm-hide" data-theme-text>Dark</span>
        </button>
      </div>
    </div>
    <nav class="header-nav" aria-label="Main">
${tabsHtml}
    </nav>
  </div>
</header>`;
}

function renderFooter(rootRel) {
  const docsHref = resolveTabHref(rootRel, "docs/");
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-links">
        <a href="${docsHref}">Docs</a>
        <a href="${REPO_URL}">GitHub</a>
        <a href="https://www.npmjs.com/package/better-auth-panel">npm</a>
        <a href="${REPO_URL}/blob/master/CHANGELOG.md">Changelog</a>
        <a href="${REPO_URL}/blob/master/ROADMAP.md">Roadmap</a>
        <a href="${REPO_URL}/blob/master/CONTRIBUTING.md">Contributing</a>
        <a href="${REPO_URL}/blob/master/LICENSE">License</a>
        <a href="https://github.com/sponsors/Tranthanh98">GitHub Sponsors</a>
        <a href="https://ko-fi.com/thanhtran2412">Ko-fi</a>
      </div>
      <div class="footer-meta">
        <a href="https://bythanh.dev/">More about Thanh Tran</a>
        <span>Not affiliated with Better Auth.</span>
      </div>
    </div>
  </div>
</footer>`;
}

function renderDocsSidebar(currentSlug) {
  const docsRel = currentSlug === "" ? "" : "../";
  const items = DOCS_PAGES.map((p) => {
    const href = p.slug === "" ? (currentSlug === "" ? "./" : "../") : `${docsRel}${p.slug}/`;
    const current = p.slug === currentSlug ? ' aria-current="page"' : "";
    return `        <li><a href="${href}"${current}>${escapeHtml(p.navTitle)}</a></li>`;
  }).join("\n");

  return `<nav class="docs-sidebar" aria-label="Documentation">
      <div class="docs-sidebar-title">Documentation</div>
      <ul>
${items}
      </ul>
    </nav>`;
}

function replaceBetweenMarkers(html, name, replacement, filePath) {
  const startMarker = `<!-- ${name}:START -->`;
  const endMarker = `<!-- ${name}:END -->`;
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`${filePath}: Missing ${startMarker} ... ${endMarker} markers`);
  }
  return (
    html.slice(0, startIdx + startMarker.length) +
    "\n" +
    replacement +
    "\n" +
    html.slice(endIdx)
  );
}

/** GitHub-compatible heading slugger. */
function createSlugger() {
  const seen = new Map();
  return function slug(text) {
    const base = text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/\s/g, "-");
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

/** Strip inline markdown to plain text (for heading slugs and titles). */
function stripInline(md) {
  return md
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

function rewriteHref(rawHref, currentSlug, sourceName, lineNo, linkTargets) {
  if (/^https?:\/\//.test(rawHref)) {
    return rawHref;
  }
  if (rawHref.startsWith("#")) {
    linkTargets.push({ targetSlug: currentSlug, hash: rawHref.slice(1), sourceName, lineNo, rawHref });
    return rawHref;
  }
  const match = rawHref.match(/^(?:\.\/)?([a-z0-9.-]+\.md)(?:#([a-z0-9-]+))?$/i);
  if (!match) {
    throw new Error(`${sourceName}:${lineNo}: Unsupported link target "${rawHref}"`);
  }
  const [, mdFile, hash] = match;
  if (!MD_FILE_TO_SLUG.has(mdFile)) {
    throw new Error(`${sourceName}:${lineNo}: Unknown Markdown link "${rawHref}"`);
  }
  const targetSlug = MD_FILE_TO_SLUG.get(mdFile);
  if (hash) {
    linkTargets.push({ targetSlug, hash, sourceName, lineNo, rawHref });
  }
  const prefix = currentSlug === "" ? "" : "../";
  const dest = targetSlug === "" ? (currentSlug === "" ? "./" : "../") : `${prefix}${targetSlug}/`;
  return hash ? `${dest}#${hash}` : dest;
}

function rewriteMdHref(rawHref, currentSlug, sourceName, lineNo) {
  if (/^https?:\/\//.test(rawHref) || rawHref.startsWith("#")) {
    return rawHref;
  }
  const match = rawHref.match(/^(?:\.\/)?([a-z0-9.-]+\.md)(?:#([a-z0-9-]+))?$/i);
  if (!match) {
    throw new Error(`${sourceName}:${lineNo}: Unsupported link target "${rawHref}"`);
  }
  const [, mdFile, hash] = match;
  if (!MD_FILE_TO_SLUG.has(mdFile)) {
    throw new Error(`${sourceName}:${lineNo}: Unknown Markdown link "${rawHref}"`);
  }
  const targetSlug = MD_FILE_TO_SLUG.get(mdFile);
  const prefix = currentSlug === "" ? "" : "../";
  const dest = `${prefix}${targetSlug}/index.md`;
  return hash ? `${dest}#${hash}` : dest;
}

/** Rewrite relative Markdown links for served /docs/<slug>/index.md files, preserving code blocks and inline code. */
function rewriteMarkdownForSite(markdown, currentSlug, sourceName) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let inFence = false;
  return lines
    .map((line, idx) => {
      const lineNo = idx + 1;
      if (line.startsWith("```")) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;

      let out = "";
      let i = 0;
      while (i < line.length) {
        if (line[i] === "`") {
          const end = line.indexOf("`", i + 1);
          if (end === -1) {
            out += line.slice(i);
            break;
          }
          out += line.slice(i, end + 1);
          i = end + 1;
          continue;
        }
        if (line[i] === "[") {
          let j = i + 1;
          while (j < line.length && line[j] !== "]") {
            if (line[j] === "`") {
              const codeEnd = line.indexOf("`", j + 1);
              j = codeEnd === -1 ? line.length : codeEnd + 1;
            } else {
              j += 1;
            }
          }
          if (j < line.length && line[j] === "]" && line[j + 1] === "(") {
            const closeParen = line.indexOf(")", j + 2);
            if (closeParen !== -1) {
              const label = line.slice(i + 1, j);
              const rawHref = line.slice(j + 2, closeParen).trim();
              const nextHref = rewriteMdHref(rawHref, currentSlug, sourceName, lineNo);
              out += `[${label}](${nextHref})`;
              i = closeParen + 1;
              continue;
            }
          }
        }
        out += line[i];
        i += 1;
      }
      return out;
    })
    .join("\n");
}

/** Strict inline Markdown parser: supports `code`, **bold**, and [text](url). Rejects anything else. */
function parseInline(text, ctx, lineNo) {
  let out = "";
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (ch === "<") {
      throw new Error(`${ctx.sourceName}:${lineNo}: Unsupported raw HTML or autolink near "${text.slice(i, i + 24)}"`);
    }
    if (ch === "!" && text[i + 1] === "[") {
      throw new Error(`${ctx.sourceName}:${lineNo}: Unsupported inline image near "${text.slice(i, i + 24)}"`);
    }
    if (ch === "~" && text[i + 1] === "~") {
      throw new Error(`${ctx.sourceName}:${lineNo}: Unsupported strikethrough near "${text.slice(i, i + 24)}"`);
    }

    if (ch === "`") {
      if (text[i + 1] === "`") {
        throw new Error(`${ctx.sourceName}:${lineNo}: Unsupported multi-backtick code span`);
      }
      const end = text.indexOf("`", i + 1);
      if (end === -1) {
        throw new Error(`${ctx.sourceName}:${lineNo}: Unclosed inline code span`);
      }
      out += `<code>${escapeHtml(text.slice(i + 1, end))}</code>`;
      i = end + 1;
      continue;
    }

    if (ch === "*" && text[i + 1] === "*") {
      const end = text.indexOf("**", i + 2);
      if (end === -1) {
        throw new Error(`${ctx.sourceName}:${lineNo}: Unclosed bold marker`);
      }
      const inner = text.slice(i + 2, end);
      out += `<strong>${parseInline(inner, ctx, lineNo)}</strong>`;
      i = end + 2;
      continue;
    }

    if (ch === "*" && text[i + 1] && text[i + 1] !== " ") {
      throw new Error(`${ctx.sourceName}:${lineNo}: Unsupported emphasis syntax near "${text.slice(i, i + 20)}"`);
    }

    if (ch === "[") {
      const closeBracket = text.indexOf("]", i + 1);
      if (closeBracket === -1) {
        throw new Error(`${ctx.sourceName}:${lineNo}: Unclosed "[" in link`);
      }
      if (text[closeBracket + 1] === "(") {
        const closeParen = text.indexOf(")", closeBracket + 2);
        if (closeParen === -1) {
          throw new Error(`${ctx.sourceName}:${lineNo}: Unclosed "(" in link`);
        }
        const label = text.slice(i + 1, closeBracket);
        const rawHref = text.slice(closeBracket + 2, closeParen).trim();
        const href = rewriteHref(rawHref, ctx.currentSlug, ctx.sourceName, lineNo, ctx.linkTargets);
        out += `<a href="${escapeHtml(href)}">${parseInline(label, ctx, lineNo)}</a>`;
        i = closeParen + 1;
        continue;
      }
      if (text[closeBracket + 1] === "[") {
        throw new Error(`${ctx.sourceName}:${lineNo}: Unsupported reference-style link`);
      }
      out += "[";
      i += 1;
      continue;
    }

    out += escapeHtml(ch);
    i += 1;
  }

  return out;
}

/** Simple, safe tokenizer for ts/bash/sql syntax highlighting. */
function highlightCode(code, lang) {
  if (lang === "ts" || lang === "js") {
    const tokenRe =
      /(\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|export|from|const|let|var|async|await|return|new|default|true|false|null|undefined)\b|\b\d+\b|\b[A-Za-z_$][\w$]*(?=\s*\())/g;
    let out = "";
    let last = 0;
    for (const m of code.matchAll(tokenRe)) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      let cls = "syn-fn";
      if (tok.startsWith("//")) cls = "syn-cm";
      else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) cls = "syn-str";
      else if (/^\d+$/.test(tok)) cls = "syn-num";
      else if (/^(?:import|export|from|const|let|var|async|await|return|new|default|true|false|null|undefined)$/.test(tok)) cls = "syn-kw";
      out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
      last = m.index + tok.length;
    }
    return out + escapeHtml(code.slice(last));
  }

  if (lang === "bash" || lang === "sh") {
    return code
      .split("\n")
      .map((line) => {
        const hashIdx = line.indexOf("#");
        if (hashIdx !== -1 && (hashIdx === 0 || /\s/.test(line[hashIdx - 1]))) {
          const before = line.slice(0, hashIdx);
          const comment = line.slice(hashIdx);
          return `${escapeHtml(before)}<span class="syn-cm">${escapeHtml(comment)}</span>`;
        }
        return escapeHtml(line);
      })
      .join("\n");
  }

  if (lang === "sql") {
    const tokenRe = /('(?:''|[^'])*'|\b(?:UPDATE|SET|WHERE|SELECT|FROM|INSERT|INTO|VALUES|DELETE|AND|OR|NULL)\b)/g;
    let out = "";
    let last = 0;
    for (const m of code.matchAll(tokenRe)) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      const cls = tok.startsWith("'") ? "syn-str" : "syn-kw";
      out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
      last = m.index + tok.length;
    }
    return out + escapeHtml(code.slice(last));
  }

  if (lang === "diff") {
    return code
      .split("\n")
      .map((line) => {
        if (line.startsWith("+") && !line.startsWith("+++")) {
          return `<span class="syn-add">${escapeHtml(line)}</span>`;
        }
        if (line.startsWith("-") && !line.startsWith("---")) {
          return `<span class="syn-del">${escapeHtml(line)}</span>`;
        }
        if (line.startsWith("@@") || line.startsWith("+++") || line.startsWith("---")) {
          return `<span class="syn-cm">${escapeHtml(line)}</span>`;
        }
        return escapeHtml(line);
      })
      .join("\n");
  }

  return escapeHtml(code);
}

function splitTableRow(line, sourceName, lineNo) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
    throw new Error(`${sourceName}:${lineNo}: Malformed table row "${line}"`);
  }
  return trimmed
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
}

/** Strict block-level Markdown parser. Throws on any syntax not used by these docs. */
function parseMarkdown(markdown, currentSlug, sourceName) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const slug = createSlugger();
  const headings = [];
  const headingIds = new Set();
  const linkTargets = [];
  const ctx = { currentSlug, sourceName, linkTargets };

  let title = null;
  let titleId = null;
  let titleHtml = null;
  let codeCounter = 0;
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const lineNo = i + 1;

    if (line.trim() === "") {
      i += 1;
      continue;
    }
    if (/^(?: {2,}|\t)/.test(line)) {
      throw new Error(`${sourceName}:${lineNo}: Unsupported indented block or nested list: "${line}"`);
    }
    if (line.startsWith(">")) {
      throw new Error(`${sourceName}:${lineNo}: Unsupported blockquote: "${line}"`);
    }
    if (/^(?:-{3,}|\*{3,}|_{3,}|={3,})\s*$/.test(line)) {
      throw new Error(`${sourceName}:${lineNo}: Unsupported horizontal rule or setext heading`);
    }
    if (/^</.test(line)) {
      throw new Error(`${sourceName}:${lineNo}: Unsupported raw HTML block: "${line}"`);
    }
    if (line.startsWith("~~~")) {
      throw new Error(`${sourceName}:${lineNo}: Unsupported tilde code fence`);
    }

    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      if (!/^(?:ts|js|bash|sh|sql|diff)?$/.test(lang)) {
        throw new Error(`${sourceName}:${lineNo}: Unsupported code fence language "${lang}"`);
      }
      const codeLines = [];
      i += 1;
      let closed = false;
      while (i < lines.length) {
        if (lines[i] === "```") {
          closed = true;
          i += 1;
          break;
        }
        codeLines.push(lines[i]);
        i += 1;
      }
      if (!closed) {
        throw new Error(`${sourceName}:${lineNo}: Unclosed fenced code block`);
      }
      codeCounter += 1;
      const codeId = `code-${codeCounter}`;
      const rawCode = codeLines.join("\n");
      const label = lang || "text";
      const highlighted = highlightCode(rawCode, lang);
      blocks.push(
        `<div class="code-panel"><div class="code-panel-bar"><span class="code-filename">${escapeHtml(label)}</span><button type="button" class="copy-btn" data-copy-target="${codeId}">Copy</button></div><pre><code id="${codeId}">${highlighted}</code></pre></div>`
      );
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      if (level > 3) {
        throw new Error(`${sourceName}:${lineNo}: Unsupported heading level H${level}`);
      }
      const rawHeading = headingMatch[2];
      const plain = stripInline(rawHeading);
      const id = slug(plain);
      headingIds.add(id);
      if (level === 1) {
        if (title !== null) {
          throw new Error(`${sourceName}:${lineNo}: Multiple H1 headings are not supported`);
        }
        title = plain;
        titleId = id;
        titleHtml = parseInline(rawHeading, ctx, lineNo);
      } else {
        if (level === 2) headings.push({ id, text: plain });
        blocks.push(`<h${level} id="${escapeHtml(id)}">${parseInline(rawHeading, ctx, lineNo)}</h${level}>`);
      }
      i += 1;
      continue;
    }
    if (line.startsWith("#")) {
      throw new Error(`${sourceName}:${lineNo}: Malformed heading "${line}"`);
    }

    if (line.startsWith("|")) {
      const headers = splitTableRow(line, sourceName, lineNo);
      if (i + 1 >= lines.length) {
        throw new Error(`${sourceName}:${lineNo}: Table missing separator row`);
      }
      const sepCells = splitTableRow(lines[i + 1], sourceName, lineNo + 1);
      if (
        sepCells.length !== headers.length ||
        !sepCells.every((cell) => /^:?-+:?$/.test(cell))
      ) {
        throw new Error(`${sourceName}:${lineNo + 1}: Invalid table separator row`);
      }
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const row = splitTableRow(lines[i], sourceName, i + 1);
        if (row.length !== headers.length) {
          throw new Error(`${sourceName}:${i + 1}: Table row column mismatch`);
        }
        bodyRows.push({ cells: row, lineNo: i + 1 });
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${parseInline(h, ctx, lineNo)}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map(
          (r) =>
            `<tr>${r.cells.map((c) => `<td>${parseInline(c, ctx, r.lineNo)}</td>`).join("")}</tr>`
        )
        .join("")}</tbody>`;
      blocks.push(`<div class="docs-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    if (line.startsWith("- ")) {
      const items = [];
      while (i < lines.length && lines[i].startsWith("- ")) {
        items.push(`<li>${parseInline(lines[i].slice(2), ctx, i + 1)}</li>`);
        i += 1;
      }
      blocks.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (/^[*+]\s+/.test(line)) {
      throw new Error(`${sourceName}:${lineNo}: Unsupported list bullet (use "-")`);
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\d+\.\s+/, "");
        items.push(`<li>${parseInline(content, ctx, i + 1)}</li>`);
        i += 1;
      }
      blocks.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    const paraLines = [];
    const startLine = lineNo;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("#") &&
      !lines[i].startsWith("```") &&
      !lines[i].startsWith("~~~") &&
      !lines[i].startsWith("|") &&
      !lines[i].startsWith("- ") &&
      !lines[i].startsWith(">") &&
      !/^\d+\.\s+/.test(lines[i])
    ) {
      if (/^(?: {2,}|\t)/.test(lines[i])) {
        throw new Error(`${sourceName}:${i + 1}: Unexpected indented line inside paragraph`);
      }
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(`<p>${parseInline(paraLines.join(" "), ctx, startLine)}</p>`);
  }

  if (!title) {
    throw new Error(`${sourceName}: Missing H1 heading`);
  }

  return { title, titleId, titleHtml, html: blocks.join("\n"), headings, headingIds, linkTargets };
}

function renderMarkdownDocPage({ page, index, parsed }) {
  const rootRel = "../../";
  const docsRel = "../";
  const canonicalPath = `/docs/${page.slug}/`;
  const pageTitle = `${parsed.title}: Better Auth Panel`;

  const tocHtml =
    parsed.headings.length > 0
      ? `<aside class="docs-toc" aria-label="On this page">
      <div class="docs-toc-title">On this page</div>
      <ul>
${parsed.headings.map((h) => `        <li><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`).join("\n")}
      </ul>
    </aside>`
      : `<div class="docs-toc" aria-hidden="true"></div>`;

  const prev = index > 0 ? DOCS_PAGES[index - 1] : null;
  const next = index < DOCS_PAGES.length - 1 ? DOCS_PAGES[index + 1] : null;
  const prevHref = prev ? (prev.slug === "" ? "../" : `${docsRel}${prev.slug}/`) : null;
  const nextHref = next ? `${docsRel}${next.slug}/` : null;

  const pagerHtml = `<nav class="docs-pager" aria-label="Documentation pages">
        ${
          prev
            ? `<a class="docs-pager-link" href="${prevHref}"><span class="docs-pager-label">Previous</span><span class="docs-pager-title">${escapeHtml(prev.navTitle)}</span></a>`
            : `<div class="docs-pager-empty" aria-hidden="true"></div>`
        }
        ${
          next
            ? `<a class="docs-pager-link is-next" href="${nextHref}"><span class="docs-pager-label">Next</span><span class="docs-pager-title">${escapeHtml(next.navTitle)}</span></a>`
            : `<div class="docs-pager-empty" aria-hidden="true"></div>`
        }
      </nav>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(pageTitle)}</title>
<meta name="description" content="${escapeHtml(page.description)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${escapeHtml(pageTitle)}">
<meta property="og:description" content="${escapeHtml(page.description)}">
<meta property="og:image" content="${SITE_ORIGIN}/og.png">
<meta property="og:url" content="${SITE_ORIGIN}${canonicalPath}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="${SITE_ORIGIN}${canonicalPath}">
<link rel="alternate" type="text/markdown" href="index.md">
<link rel="icon" type="image/svg+xml" href="${rootRel}favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="${rootRel}favicon-32.png">
<link rel="apple-touch-icon" href="${rootRel}apple-touch-icon.png">
<link rel="stylesheet" href="${rootRel}site.css">
<script>try{var m=localStorage.getItem("better-auth-admin-site-mode");if(m==="light"||m==="dark")document.documentElement.dataset.mode=m;}catch(e){}</script>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>

${renderHeader(rootRel, "docs")}

<div class="wrap">
  <div class="docs-layout">
    ${renderDocsSidebar(page.slug)}

    <main id="main" class="docs-main">
      <article class="docs-article">
<header class="docs-title-row">
  <h1 id="${escapeHtml(parsed.titleId)}">${parsed.titleHtml}</h1>
  <div class="docs-md-actions">
    <button type="button" class="copy-btn" data-copy-url="index.md">Copy as Markdown</button>
    <a class="docs-md-link" href="index.md">View as Markdown</a>
  </div>
</header>
${parsed.html}
      </article>

      <div class="docs-meta">
        <a href="${REPO_URL}/edit/master/${page.editPath}">Edit this page on GitHub</a>
      </div>

      ${pagerHtml}
    </main>

    ${tocHtml}
  </div>
</div>

${renderFooter(rootRel)}

<script src="${rootRel}site.js" defer></script>
</body>
</html>
`;
}

function writeIfChanged(filePath, content) {
  const prev = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null;
  if (prev === content) return false;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  return true;
}

function renderLlmsTxt(mdPages) {
  const docLines = mdPages
    .map(({ page }) => `- [${page.navTitle}](${SITE_ORIGIN}/docs/${page.slug}/index.md): ${page.description}`)
    .join("\n");

  return `# Better Auth Panel

> The open-source admin panel and dashboard plugin for Better Auth. Add one line to your config to manage users, organizations, teams, sessions, custom actions, custom pages, audit logs and analytics inside your own app at \`/api/auth/dashboard\`, with no extra server.

## Setup

- [Agent setup guide](${SITE_ORIGIN}/agent-setup.md): Step-by-step instructions for coding agents to install and configure Better Auth Panel in an existing Better Auth project.

## Docs

${docLines}

## Links

- [Live demo](${SITE_ORIGIN}/demo/): Interactive admin panel running in the browser with sample data.
- [GitHub](${REPO_URL}): Source code, issue tracker and releases.
- [npm](https://www.npmjs.com/package/better-auth-panel): Published package for Better Auth Panel.
- [Changelog](${REPO_URL}/blob/master/CHANGELOG.md): Release notes and version history.
`;
}

// 1. Parse all Markdown docs pages first and validate all internal links/anchors
const parsedMdPages = DOCS_PAGES.map((page, index) => {
  if (!page.file) return null;
  const sourceName = path.join(docsSrcDir, page.file);
  const md = fs.readFileSync(sourceName, "utf8");
  const parsed = parseMarkdown(md, page.slug, sourceName);
  const siteMd = rewriteMarkdownForSite(md, page.slug, sourceName);
  return { page, index, parsed, siteMd };
}).filter(Boolean);

const idsBySlug = new Map(parsedMdPages.map(({ page, parsed }) => [page.slug, parsed.headingIds]));
for (const { parsed } of parsedMdPages) {
  for (const link of parsed.linkTargets) {
    const targetIds = idsBySlug.get(link.targetSlug);
    if (!targetIds || !targetIds.has(link.hash)) {
      throw new Error(
        `${link.sourceName}:${link.lineNo}: Broken internal anchor "${link.rawHref}" (missing #${link.hash} in "${link.targetSlug || "index"}")`
      );
    }
  }
}

for (const { page, index, parsed, siteMd } of parsedMdPages) {
  const outPath = path.join(docsOutDir, page.slug, "index.html");
  const html = renderMarkdownDocPage({ page, index, parsed });
  const changed = writeIfChanged(outPath, html);
  console.log(`${changed ? "Built" : "Unchanged"} ${path.relative(__dirname, outPath)} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);

  const mdOutPath = path.join(docsOutDir, page.slug, "index.md");
  const mdChanged = writeIfChanged(mdOutPath, siteMd);
  console.log(`${mdChanged ? "Built" : "Unchanged"} ${path.relative(__dirname, mdOutPath)} (${(Buffer.byteLength(siteMd) / 1024).toFixed(1)} KB)`);
}

// 2. Sync shared header, footer, docs sidebar and agent setup prompt into hand-written pages
const agentPromptPath = path.join(__dirname, "agent-setup.md");
const agentPromptRaw = fs.readFileSync(agentPromptPath, "utf8").replace(/\r\n/g, "\n").trim();

for (const entry of HANDWRITTEN_PAGES) {
  const fullPath = path.join(__dirname, entry.file);
  let html = fs.readFileSync(fullPath, "utf8");
  html = replaceBetweenMarkers(html, "HEADER", renderHeader(entry.rootRel, entry.activeTab), entry.file);
  html = replaceBetweenMarkers(html, "FOOTER", renderFooter(entry.rootRel), entry.file);
  if (entry.docsSlug !== undefined) {
    html = replaceBetweenMarkers(html, "DOCS_SIDEBAR", renderDocsSidebar(entry.docsSlug), entry.file);
  }
  if (entry.agentPrompt === "hidden") {
    html = replaceBetweenMarkers(
      html,
      "AGENT_PROMPT",
      `<div id="agent-setup-prompt" hidden>${escapeHtml(agentPromptRaw)}</div>`,
      entry.file
    );
  } else if (entry.agentPrompt === "code") {
    html = replaceBetweenMarkers(
      html,
      "AGENT_PROMPT",
      `<pre class="agent-prompt-pre" tabindex="0" aria-label="Agent setup prompt"><code id="agent-setup-prompt">${escapeHtml(agentPromptRaw)}</code></pre>`,
      entry.file
    );
  }
  const changed = writeIfChanged(fullPath, html);
  console.log(`${changed ? "Synced" : "Unchanged"} ${entry.file}`);
}

// 3. Write llms.txt
const llmsTxt = renderLlmsTxt(parsedMdPages);
const llmsPath = path.join(__dirname, "llms.txt");
const llmsChanged = writeIfChanged(llmsPath, llmsTxt);
console.log(`${llmsChanged ? "Wrote" : "Unchanged"} llms.txt`);

// 4. Write sitemap.xml
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${SITEMAP_PATHS.map((p) => `  <url><loc>${SITE_ORIGIN}${p}</loc></url>`).join("\n")}
</urlset>
`;
const sitemapPath = path.join(__dirname, "sitemap.xml");
const sitemapChanged = writeIfChanged(sitemapPath, sitemapXml);
console.log(`${sitemapChanged ? "Wrote" : "Unchanged"} sitemap.xml`);
