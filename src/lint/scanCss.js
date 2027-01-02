// A small CSS reader for the look rules: declarations with their exact place, so a repair can replace a few characters.
// Not a full parser: it knows blocks, comments, strings and brackets, which is all the rules ask about.

const blank = (match) => match.replace(/[^\n]/gu, " ");

/**
 * Comments, strings and `url(...)` become spaces of the same length, so every offset still fits the original. The
 * closing quote and bracket are optional: an open one runs to the end of its line, so no start is scanned twice.
 */
export function maskCss(css, { lineComments = false } = {}) {
  const pattern = lineComments
    ? /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\burl\((?!\s*["'])[^)]*\)?|(?<![:\w])\/\/[^\n]*/gu
    : /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\burl\((?!\s*["'])[^)]*\)?/gu;
  return css.replace(pattern, blank);
}

/** Replace the inside of every `name(...)` call, nested brackets included, by spaces. */
export function maskCalls(value, names) {
  const start = new RegExp(`(?<![\\w-])(?:${names.join("|")})\\(`, "giu");
  let out = value;
  for (const match of value.matchAll(start)) {
    let depth = 0;
    let end = match.index + match[0].length - 1;
    for (; end < value.length; end += 1) {
      if (value[end] === "(") depth += 1;
      else if (value[end] === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    out = out.slice(0, match.index) + " ".repeat(Math.min(end + 1, value.length) - match.index) + out.slice(end + 1);
  }
  return out;
}

/**
 * Every declaration of a stylesheet: `{ prop, value, start, end, lead, first, selectors, atRules, siblings }`. `value`
 * is masked (see `maskCss`), `start` and `end` are the value's offsets, `lead` the line break and indent before the
 * property, `first` marks a block's first real property, `siblings` are the declarations of the same block. `block.start`
 * is where its rule begins (the selector), `block.end` the offset after its `}`, absent when it is never closed.
 */
export function scanCss(css, options) {
  const text = maskCss(css, options);
  const found = [];
  const stack = [{ prelude: "", declarations: [] }];
  let from = 0;
  let depth = 0;

  const declare = (to) => {
    const match = /^(\s*)(--[\w-]+|[a-z-]+)(\s*:\s*)/iu.exec(text.slice(from, to));
    if (match === null) return;
    const start = from + match[0].length;
    const value = text.slice(start, to).trimEnd();
    if (value === "") return;
    const block = stack.at(-1);
    const preludes = stack.map((entry) => entry.prelude).filter((prelude) => prelude !== "");
    const declaration = {
      prop: match[2].toLowerCase(),
      value,
      start,
      end: start + value.length,
      lead: /\n[ \t]*$/u.exec(text.slice(0, from + match[1].length))?.[0] ?? " ",
      first: !match[2].startsWith("--") && block.declarations.every((other) => other.prop.startsWith("--")),
      selectors: preludes.filter((prelude) => !prelude.startsWith("@")),
      atRules: preludes.filter((prelude) => prelude.startsWith("@")),
      siblings: block.declarations,
      block,
    };
    block.declarations.push(declaration);
    found.push(declaration);
  };

  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];
    if (char === "(") depth += 1;
    else if (char === ")") depth = Math.max(0, depth - 1);
    else if (depth > 0) continue;
    else if (char === "{") {
      const head = text.slice(from, at);
      stack.push({ prelude: head.trim().replace(/\s+/gu, " "), declarations: [], start: from + head.length - head.trimStart().length });
      from = at + 1;
    } else if (char === ";") {
      declare(at);
      from = at + 1;
    } else if (char === "}") {
      declare(at);
      if (stack.length > 1) stack.pop().end = at + 1;
      from = at + 1;
    }
  }
  declare(text.length);
  return found;
}
