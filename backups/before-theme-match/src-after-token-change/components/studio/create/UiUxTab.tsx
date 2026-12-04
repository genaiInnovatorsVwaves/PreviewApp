import { useEffect, useMemo, useState } from "react";
import { Eye, Code2, History, Maximize2, Minimize2, Folder, FileCode2, ChevronRight, ChevronDown } from "lucide-react";
import type { AppData } from "../../../data/types";
import { AppPreview } from "../preview/AppPreview";
import { LegacyScreen } from "../modernize/BeforeAfter";
import { Segmented, ToolIcon, fullscreenStyle } from "../primitives";

/**
 * UI/UX tab: Preview | Code (and the old screen, for a modernized system). The preview is the
 * running application and shows straight away; "Open application" opens it full screen. Preview starts the running app on demand
 * (here: the demo's simulated preview, or the real deployment where one exists).
 */

type View = "preview" | "before" | "code";

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
const pascal = (s: string) => s.replace(/(^|[^a-zA-Z0-9])([a-zA-Z0-9])/g, (_, __, c: string) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, "");

export function UiUxTab({ data, previewUrl, autoStart = false, startPage, startRole }: { data: AppData; previewUrl: string; autoStart?: boolean; startPage?: string; startRole?: string }) {
  const [view, setView] = useState<View>("preview");
  const [full, setFull] = useState(autoStart);
  const legacy = data.modernization?.legacyScreen;
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full]);

  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, ...fullscreenStyle(full) }}>
      <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ padding: "0.25rem 0.75rem", borderBottom: "1px solid var(--grayColor200)", background: "var(--grayColor50)" }}>
        <Segmented<View>
          items={[
            { key: "preview", label: "Preview", Icon: Eye },
            ...(legacy ? [{ key: "before" as View, label: "Old screen", Icon: History }] : []),
            { key: "code", label: "Code", Icon: Code2 },
          ]}
          active={view}
          onChange={setView}
        />
        <div className="vw-flex vw-items-center vw-gap-sm">
          {full ? (
            <button type="button" className="cx-btn is-sm" onClick={() => setFull(false)} title="Return to the workspace (Esc)">
              <Minimize2 className="size-3.5" />
              Exit expanded view
            </button>
          ) : (
            <ToolIcon Icon={Maximize2} title="Expanded view" onClick={() => setFull(true)} />
          )}
        </div>
      </div>

      {view === "preview" && (data.preview ? <AppPreview data={data} startPage={startPage} startRole={startRole} /> : <iframe title={`${data.title} preview`} src={previewUrl} className="flex-1 w-full" style={{ border: 0, background: "var(--bgColor10)" }} />)}
      {view === "before" && legacy && <LegacyScreen screen={legacy} />}
      {view === "code" && <CodeView data={data} />}
    </div>
  );
}

interface FileNode {
  name: string;
  children?: FileNode[];
  code?: string;
}

function buildTree(d: AppData): FileNode[] {
  const pkg = slug(d.title).replace(/-/g, "");
  const entityFiles = d.entities.map((e): FileNode => {
    const cls = pascal(e.name);
    return {
      name: `${cls}.java`,
      code: [
        `package com.visionwaves.${pkg}.domain;`,
        "",
        "import jakarta.persistence.*;",
        "import lombok.Getter;",
        "import lombok.Setter;",
        "",
        `/** ${e.description} */`,
        "@Entity",
        `@Table(name = "${e.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}")`,
        "@Getter",
        "@Setter",
        `public class ${cls} extends AuditableEntity {`,
        ...e.fields.flatMap((f) => [
          "",
          `    /** ${f.notes} */`,
          ...(f.modifiers.includes("PK") ? ["    @Id", "    @GeneratedValue(strategy = GenerationType.IDENTITY)"] : []),
          ...(f.modifiers.includes("Required") || f.modifiers.includes("required") ? ["    @Column(nullable = false)"] : []),
          `    private ${javaType(f.type)} ${camel(f.name)};`,
        ]),
        "}",
      ].join("\n"),
    };
  });
  const controllers = d.entities.slice(0, 6).map((e): FileNode => {
    const cls = pascal(e.name);
    const path = slug(e.name);
    return {
      name: `${cls}Controller.java`,
      code: [
        `package com.visionwaves.${pkg}.api;`,
        "",
        "@RestController",
        `@RequestMapping("${d.createData.apiBaseUrl}/${path}")`,
        "@RequiredArgsConstructor",
        `public class ${cls}Controller {`,
        "",
        `    private final ${cls}Service service;`,
        "",
        "    @GetMapping",
        `    public Page<${cls}Dto> search(@RequestParam(required = false) String filter, Pageable page) {`,
        "        return service.search(filter, page);",
        "    }",
        "",
        "    @PostMapping",
        `    public ${cls}Dto create(@Valid @RequestBody ${cls}Dto body) {`,
        "        return service.create(body);",
        "    }",
        "",
        '    @PutMapping("/{id}")',
        `    public ${cls}Dto update(@PathVariable Long id, @Valid @RequestBody ${cls}Dto body) {`,
        "        return service.update(id, body);",
        "    }",
        "}",
      ].join("\n"),
    };
  });
  const screens = d.entities.slice(0, 6).map((e): FileNode => ({
    name: `${pascal(e.name)}List.tsx`,
    code: [
      'import { DataGrid } from "@visionwaves/ui";',
      `import { use${pascal(e.name)}Search } from "../api/${slug(e.name)}";`,
      "",
      `export default function ${pascal(e.name)}List() {`,
      `  const { rows, total, query, setQuery } = use${pascal(e.name)}Search();`,
      "  return (",
      "    <DataGrid",
      `      title="${e.name}"`,
      "      rows={rows}",
      "      total={total}",
      "      query={query}",
      "      onQuery={setQuery}",
      `      columns={[${e.fields.slice(0, 5).map((f) => `"${camel(f.name)}"`).join(", ")}]}`,
      "    />",
      "  );",
      "}",
    ].join("\n"),
  }));
  return [
    {
      name: "Backend",
      children: [
        { name: "domain", children: entityFiles },
        { name: "api", children: controllers },
        { name: "pom.xml", code: `<project>\n  <groupId>com.visionwaves</groupId>\n  <artifactId>${slug(d.title)}-api</artifactId>\n  <version>1.0.0</version>\n  <parent>\n    <groupId>org.springframework.boot</groupId>\n    <artifactId>spring-boot-starter-parent</artifactId>\n    <version>3.3.4</version>\n  </parent>\n</project>` },
      ],
    },
    { name: "react", children: [{ name: "screens", children: screens }] },
  ];
}

function camel(s: string) {
  const p = pascal(s);
  return p.charAt(0).toLowerCase() + p.slice(1);
}
function javaType(t: string) {
  const k = t.toLowerCase();
  if (k.includes("int") || k.includes("number") || k === "id") return "Long";
  if (k.includes("decimal") || k.includes("money") || k.includes("currency")) return "BigDecimal";
  if (k.includes("bool")) return "Boolean";
  if (k.includes("date") || k.includes("time")) return "Instant";
  return "String";
}

function CodeView({ data }: { data: AppData }) {
  const tree = useMemo(() => buildTree(data), [data]);
  const first = tree[0].children![0].children![0];
  const [file, setFile] = useState<FileNode>(first);
  const [open, setOpen] = useState<Set<string>>(new Set(["Backend", "Backend/domain"]));

  function render(nodes: FileNode[], base: string, depth: number) {
    return nodes.map((n) => {
      const path = base ? `${base}/${n.name}` : n.name;
      if (n.children) {
        const isOpen = open.has(path);
        return (
          <div key={path}>
            <button
              type="button"
              onClick={() => setOpen((s) => { const x = new Set(s); if (x.has(path)) x.delete(path); else x.add(path); return x; })}
              className="vw-flex vw-items-center w-full text-left"
              style={{ gap: "0.25rem", padding: `0.25rem 0.5rem 0.25rem ${0.5 + depth * 0.875}rem`, fontSize: "0.8125rem", color: "var(--grayColor800)" }}
            >
              {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
              <Folder className="size-3.5" style={{ color: "var(--grayColor600)" }} />
              {n.name}
            </button>
            {isOpen && render(n.children, path, depth + 1)}
          </div>
        );
      }
      const on = file === n;
      return (
        <button
          key={path}
          type="button"
          onClick={() => setFile(n)}
          className="vw-flex vw-items-center w-full text-left truncate"
          style={{ gap: "0.375rem", padding: `0.25rem 0.5rem 0.25rem ${1.375 + depth * 0.875}rem`, fontSize: "0.8125rem", color: on ? "var(--grayColor900)" : "var(--grayColor700)", background: on ? "var(--grayColor100)" : "transparent", fontWeight: on ? 500 : 400 }}
        >
          <FileCode2 className="size-3.5 shrink-0" style={{ color: "var(--grayColor600)" }} />
          {n.name}
        </button>
      );
    });
  }

  return (
    <div className="vw-flex flex-1" style={{ minHeight: 0 }}>
      <div className="shrink-0 overflow-y-auto" style={{ width: "16rem", padding: "0.5rem 0", borderRight: "1px solid var(--grayColor100)", background: "var(--grayColor50)" }}>
        {render(tree, "", 0)}
      </div>
      <div className="vw-flex vw-flex-col flex-1" style={{ minWidth: 0 }}>
        <div style={{ padding: "0.5rem 1rem", fontSize: "0.8125rem", fontWeight: 500, color: "var(--grayColor800)", borderBottom: "1px solid var(--grayColor100)" }}>{file.name}</div>
        <pre className="flex-1 overflow-auto" style={{ margin: 0, padding: "0.875rem 1rem", fontSize: "0.78rem", lineHeight: 1.65, color: "var(--grayColor900)", background: "var(--bgColor10)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
          {file.code?.split("\n").map((l, i) => (
            <div key={i} className="vw-flex">
              <span style={{ width: "2.5rem", flexShrink: 0, color: "var(--grayColor400)", userSelect: "none" }}>{i + 1}</span>
              <span>{l || " "}</span>
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
