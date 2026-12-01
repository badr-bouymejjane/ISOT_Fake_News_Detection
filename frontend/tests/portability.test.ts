import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { matchRoutes, type RouteObject } from "react-router";
import { findDemoArticle, demoArticles } from "../src/data/articles.ts";

function filesWithin(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(directory, entry.name);
    return entry.isDirectory() ? filesWithin(name) : [name];
  });
}
const read = (file: string) => readFileSync(file, "utf8");
const sourceFiles = filesWithin("src").filter((file) => /\.tsx?$/.test(file));

test("package exports standard npm commands and a supported Node requirement", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.type, "module");
  assert.equal(pkg.scripts.dev, "vite");
  assert.match(pkg.scripts.build, /tsc --noEmit/);
  assert.match(pkg.scripts.build, /vite build/);
  assert.ok(pkg.dependencies.react && pkg.dependencies["react-dom"]);
  assert.ok(pkg.devDependencies.typescript && pkg.devDependencies.vite);
  assert.equal(pkg.engines.node, ">=22.14.0");
  const lock = JSON.parse(read("package-lock.json"));
  assert.equal(lock.name, pkg.name);
  assert.deepEqual(lock.packages[""].dependencies, pkg.dependencies);
  assert.deepEqual(lock.packages[""].devDependencies, pkg.devDependencies);
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    assert.doesNotMatch(name, /supabase|^@figma\//i);
  }
});

test("the optional environment example is exportable and documents localhost FastAPI", () => {
  assert.match(read(".env.example"), /^VITE_API_BASE_URL=http:\/\/localhost:8000$/m);
  assert.match(read(".env.example"), /No environment variables are required/);
  assert.match(read(".gitignore"), /^!\.env\.example$/m);
});

test("Vite has no imports of hosted configuration or platform plugins", () => {
  const config = ts.createSourceFile(
    "vite.config.ts",
    read("vite.config.ts"),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const statement of config.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      assert.doesNotMatch(statement.moduleSpecifier.text, /\.figma|supabase|^https?:|^@figma/);
    }
  }
  assert.doesNotMatch(
    read("vite.config.ts"),
    /siteConfiguration|figmaSiteConfiguration|figmaMakeKitPlugin|FIGMA_PUBLIC_URL/,
  );
});

test("runtime styles contain no remote font, stylesheet, or image requests", () => {
  for (const file of filesWithin("src").filter((file) => file.endsWith(".css"))) {
    assert.doesNotMatch(read(file), /(?:@import\s+(?:url\()?|url\()\s*["']?https?:/i, file);
    for (const match of read(file).matchAll(/url\(["']?(\/[^"')]+)["']?\)/g)) {
      assert.ok(
        existsSync(path.join("public", match[1].slice(1))),
        `Missing local asset ${match[1]}`,
      );
    }
  }
  assert.doesNotMatch(read("index.html"), /<(?:script|link)[^>]+(?:src|href)=["']https?:/i);
});

test("the original font families have valid local variable assets and OFL licenses", () => {
  const css = read("src/index.css");
  assert.match(read("public/fonts/.gitattributes"), /^\*\.woff2 -filter -diff -merge -text$/m);
  for (const family of ["inter", "manrope"]) {
    assert.match(read(`public/fonts/${family}-OFL.txt`), /SIL OPEN FONT LICENSE/);
    for (const subset of ["latin", "latin-ext"]) {
      const name = `${family}-${subset}-variable.woff2`;
      const bytes = readFileSync(`public/fonts/${name}`);
      assert.equal(bytes.subarray(0, 4).toString(), "wOF2");
      assert.ok(bytes.length > 1000);
      assert.ok(css.includes(`/fonts/${name}`));
    }
  }
});

test("HTML entrypoints, favicons, and preloaded assets exist in the exported source", () => {
  for (const match of read("index.html").matchAll(/(?:src|href)=["'](\/[^"']+)["']/g)) {
    const file = match[1].startsWith("/src/")
      ? match[1].slice(1)
      : path.join("public", match[1].slice(1));
    assert.ok(existsSync(file), `Missing entrypoint or asset: ${match[1]}`);
  }
});

test("explicit local walkthrough links resolve without consulting live API data", () => {
  for (const article of demoArticles) {
    assert.equal(findDemoArticle(article.id!), article);
    assert.equal(findDemoArticle(article.id!)?.provenance, "synthetic");
  }
  assert.equal(findDemoArticle(null), undefined);
  assert.equal(findDemoArticle("missing"), undefined);
  const input = read("src/components/ArticleInvestigator.tsx");
  assert.match(input, /useDemoArticles\(Boolean\(exampleId\) && !localExample\)/);
  assert.match(read("src/app/providers.tsx"), /useState<WorkspaceMode>\("demo"\)/);
});

test("all application HTTP calls stay in the service layer", () => {
  for (const file of sourceFiles.filter((file) => !file.split(path.sep).includes("services"))) {
    assert.doesNotMatch(read(file), /(?:\bfetch\s*\(|\bnew\s+XMLHttpRequest\b|\baxios\.)/, file);
  }
});

function property(node: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  const item = node.properties.find(
    (entry) =>
      ts.isPropertyAssignment(entry) &&
      (ts.isIdentifier(entry.name) || ts.isStringLiteral(entry.name)) &&
      entry.name.text === name,
  );
  return item && ts.isPropertyAssignment(item) ? item.initializer : undefined;
}
function parseRoute(node: ts.Expression): RouteObject {
  assert.ok(ts.isObjectLiteralExpression(node));
  const routePath = property(node, "path");
  const children = property(node, "children");
  const index = property(node, "index");
  const result: Record<string, unknown> = {};
  if (routePath && ts.isStringLiteral(routePath)) result.path = routePath.text;
  if (index?.kind === ts.SyntaxKind.TrueKeyword) result.index = true;
  if (children && ts.isArrayLiteralExpression(children))
    result.children = children.elements.map(parseRoute);
  return result as RouteObject;
}
function literalDestinations(node: ts.Expression): string[] {
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isTemplateExpression(node))
    return [
      node.head.text + node.templateSpans.map((span) => "sample-id" + span.literal.text).join(""),
    ];
  if (ts.isConditionalExpression(node))
    return [...literalDestinations(node.whenTrue), ...literalDestinations(node.whenFalse)];
  return [];
}

test("internal links and programmatic navigation match real pages, not a fallback route", () => {
  const source = ts.createSourceFile(
    "routes.tsx",
    read("src/app/routes.tsx"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let routes: RouteObject[] = [];
  function findRoutes(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "createBrowserRouter" &&
      node.arguments[0] &&
      ts.isArrayLiteralExpression(node.arguments[0])
    ) {
      routes = node.arguments[0].elements.map(parseRoute);
    }
    ts.forEachChild(node, findRoutes);
  }
  findRoutes(source);
  assert.ok(routes.length);
  const destinations = new Set<string>();
  for (const file of sourceFiles.filter((name) => name.endsWith(".tsx"))) {
    const parsed = ts.createSourceFile(
      file,
      read(file),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    function inspect(node: ts.Node) {
      if (ts.isJsxAttribute(node) && node.name.getText(parsed) === "to" && node.initializer) {
        const value = ts.isJsxExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer;
        if (value)
          literalDestinations(value).forEach((destination) => destinations.add(destination));
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "navigate" &&
        node.arguments[0]
      ) {
        literalDestinations(node.arguments[0]).forEach((destination) =>
          destinations.add(destination),
        );
      }
      ts.forEachChild(node, inspect);
    }
    inspect(parsed);
  }
  assert.ok(destinations.size >= 15);
  for (const destination of destinations) {
    if (!destination.startsWith("/")) continue;
    const match = matchRoutes(routes, new URL(destination, "http://localhost:8443").pathname);
    assert.ok(match?.length, `No route for ${destination}`);
    assert.notEqual(
      match[match.length - 1]?.route.path,
      "*",
      `Navigation falls through to 404: ${destination}`,
    );
  }
});
