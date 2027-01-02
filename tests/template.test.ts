// `@evocaslab/ui/template` beyond the shared cases: the places and words of mistakes, limits, check and insertion.
import { check, decimal, insertionFor, LAYOUT_MARKS, layOut, parse, render, stripMarks, textWidth } from "../src/template";
import type { TemplateFieldInfo } from "../src/template";

const mistakes = (template: string, data: unknown = {}): unknown[] => {
  const result = render(template, data);
  return "mistakes" in result ? result.mistakes : [];
};

describe("mistakes", () => {
  it.each([
    ["a\n  {{ b", { key: "unclosed", name: "{{", line: 2, column: 3 }],
    ["{{ a + 1 }}", { key: "unsupported", name: "+", line: 1, column: 6 }],
    ["{{ a b }}", { key: "unsupported", name: "b", line: 1, column: 6 }],
    ["x\n{% for i in l %}", { key: "noEnd", name: "for", line: 2, column: 1 }],
    ["{% endif %}", { key: "noStart", name: "endif", line: 1, column: 4 }],
    ["{% set a = 1 %}", { key: "unsupported", name: "=", line: 1, column: 10 }],
    ["{% include 'x' %}", { key: "unsupported", name: "include", line: 1, column: 4 }],
    ["{{ a | shout }}", { key: "unknownFilter", name: "shout", line: 1, column: 8 }],
    ["{{ a | decimals }}", { key: "argument", name: "decimals", line: 1, column: 8 }],
    ["{{ a | decimals(99) }}", { key: "argument", name: "decimals", line: 1, column: 8 }],
    ["{% for loop in l %}{% endfor %}", { key: "name", name: "loop", line: 1, column: 8 }],
  ])("%j", (template, first) => {
    expect(mistakes(template)[0]).toMatchObject(first);
  });

  it("reports each wrong tag, and no end for a block that has one", () => {
    expect(mistakes("{{ + }}\n{% if a + %}\n{% endif %}\n{{ - }}")).toMatchObject([{ line: 1 }, { line: 2 }, { line: 4 }]);
    expect(mistakes("{% if a %}\n{% endif + %}")).toMatchObject([{ key: "unsupported", line: 2 }]);
  });

  it("gives the place of a value that cannot be used", () => {
    expect(mistakes("ok\n{{ list }}", { list: [1] })).toMatchObject([{ key: "type", line: 2, column: 1 }]);
    expect(mistakes("{% if a < 1 %}{% endif %}", { a: "x" })).toMatchObject([{ key: "type", name: "<" }]);
    expect(mistakes("{% for x in a %}{% endfor %}", { a: "ab" })).toMatchObject([{ key: "type", name: "for" }]);
  });

  it("counts places with one kind of line break", () => {
    expect(mistakes("a\r\nb\r\n{{ + }}")[0]).toMatchObject({ line: 3, column: 4, index: 7 });
  });
});

describe("limits", () => {
  const list = Array.from({ length: 300 }, (_, i) => i);

  it("stops loops that would run too long", () => {
    const template = "{% for a in l %}{% for b in l %}{% for c in l %}{% endfor %}{% endfor %}{% endfor %}";
    expect(render(template, { l: list })).toMatchObject({ mistakes: [{ key: "limit", name: "steps" }] });
    expect(render("{% for a in l %}x{% endfor %}", { l: list }, { maxSteps: 10 })).toMatchObject({ mistakes: [{ name: "steps" }] });
  });

  it("stops a result that grows too long", () => {
    expect(render("{% for a in l %}{{ big }}{% endfor %}", { l: list, big: "x".repeat(10_000) })).toMatchObject({ mistakes: [{ key: "limit", name: "length" }] });
    expect(render("abc", {}, { maxLength: 2 })).toMatchObject({ mistakes: [{ name: "length" }] });
  });

  it("refuses blocks or words nested without end instead of running out of stack", () => {
    const deep = `${"{% if a %}".repeat(5000)}${"{% endif %}".repeat(5000)}`;
    expect(mistakes(deep)).toMatchObject([{ key: "tooDeep" }]);
    expect(mistakes(`{{ ${"not ".repeat(5000)}a }}`)).toMatchObject([{ key: "tooDeep" }]);
  });

  it("calls no function of the data", () => {
    let called = false;
    const data = { f: () => (called = true), o: { toString: () => "x" } };
    expect(mistakes("{{ f }}", data)).toMatchObject([{ key: "type" }]);
    expect(mistakes("{{ f() }}", data)).toMatchObject([{ key: "unsupported" }]);
    expect(called).toBe(false);
  });
});

describe("formats and filters", () => {
  it("writes numbers the app's way", () => {
    const format = (value: number | boolean | null) => `<${String(value)}>`;
    expect(render("{{ a }} {{ none }} {{ 'text' }}", { a: 1 }, { format })).toEqual({ text: "<1> <null> text" });
  });

  it("takes filters of the app's own", () => {
    const filters = { twice: (value: unknown) => `${String(value)}${String(value)}`, join: (value: unknown, by: unknown) => (value as string[]).join(String(by)) };
    expect(render("{{ a | twice }} {{ l | join(', ') }}", { a: "x", l: ["p", "q"] }, { filters })).toEqual({ text: "xx p, q" });
  });

  it("takes a parsed template, to parse once", () => {
    const parsed = parse("{{ n }}");
    expect([render(parsed, { n: decimal(0.5) }), render(parsed, { n: 2 })]).toEqual([{ text: "0.5" }, { text: "2" }]);
  });
});

describe("layOut", () => {
  const { center, fill, right } = LAYOUT_MARKS;

  it("centres, pushes right and fills to the longest line", () => {
    expect(layOut(`${center}ab\n${right}ab\na${fill}b\n123456`)).toBe("  ab\n    ab\na    b\n123456");
  });

  it("takes a width and a pad, and counts letters as people do", () => {
    expect(layOut(`a${fill}b`, { width: 4, pad: "." })).toBe("a..b");
    expect(textWidth("\u0456\u0308")).toBe(1);
    expect(stripMarks(`a${center}${fill}b`)).toBe("ab");
  });
});

const fields: TemplateFieldInfo[] = [
  { name: "group", title: "Group", value: "North" },
  { name: "note", title: "Note", value: "" },
  { name: "total.count", title: "Rows", value: 2 },
  { name: "items[].name", title: "Name" },
  { name: "items[].count", title: "Count" },
];

describe("check", () => {
  it("says what is used and what has no value", () => {
    expect(check("{{ group }} {{ note }}{% for item in items %}{{ item.name }}{{ loop.index }}{% endfor %}", fields)).toEqual({
      used: ["group", "note", "items[].name"],
      unknown: [],
      empty: ["note"],
      mistakes: [],
    });
  });

  it("names an unknown field with its place and the nearest one, as written there", () => {
    expect(check("{% for item in items %}\n{{ item.cuont }}\n{% endfor %}", fields).unknown).toEqual([
      { name: "items[].cuont", written: "item.cuont", meant: "item.count", line: 2, column: 4, index: 27 },
    ]);
    expect(check("{{ grup }} {{ zzzzzzzz }}", fields).unknown).toMatchObject([{ written: "grup", meant: "group" }, { written: "zzzzzzzz" }]);
  });

  it("looks in a branch that is not taken, but not at what is only asked for", () => {
    expect(check("{% if false %}{{ nope }}{% endif %}{% if other is defined %}{% endif %}", fields).unknown).toMatchObject([{ name: "nope" }]);
  });

  it("reports a loop over an unknown list once", () => {
    expect(check("{% for x in rows %}{{ x.name }}{% endfor %}", fields).unknown).toMatchObject([{ name: "rows" }]);
  });

  it("refuses a loop name that hides a field, and an unknown loop attribute", () => {
    expect(check("{% for group in items %}{% endfor %}", fields).mistakes).toMatchObject([{ key: "name", name: "group" }]);
    expect(check("{% for x in items %}{{ loop.revindex }}{% endfor %}", fields).mistakes).toMatchObject([{ key: "unsupported", name: "loop.revindex" }]);
  });

  it("keeps the parse mistakes", () => {
    expect(check("{{ group", fields).mistakes).toMatchObject([{ key: "unclosed" }]);
  });
});

describe("insertionFor", () => {
  it("writes the field, with the loop it needs", () => {
    expect(insertionFor("", 0, "group")).toBe("{{ group }}");
    expect(insertionFor("a", 1, "items[].count")).toBe("\n{% for item in items %}\n{{ item.count }}\n{% endfor %}\n");
    expect(insertionFor("", 0, "items[].tags[].name")).toBe("{% for item in items %}\n{% for tag in item.tags %}\n{{ tag.name }}\n{% endfor %}\n{% endfor %}\n");
  });

  it("uses the variable of a loop that is open there", () => {
    const template = "{% for row in items %}\n{% if true %}\n\n{% endif %}\n{% endfor %}\n";
    expect(insertionFor(template, template.indexOf("\n\n") + 1, "items[].name")).toBe("{{ row.name }}");
    expect(insertionFor(template, template.length, "items[].name")).toContain("{% for item in items %}");
  });

  it("passes over a tag it cannot read", () => {
    expect(insertionFor("{% + %}", 7, "group")).toBe("{{ group }}");
  });
});
