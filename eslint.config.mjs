import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The ground rules, as checks. A rule that is not in this file, in the schema
// check or in the comment check is a preference, not a rule.

const block = (groups, message) => ({ group: groups, message });
const within = (...layers) => layers.flatMap((layer) => [`@/${layer}`, `@/${layer}/*`, `@/${layer}/**`]);

const DESIGN_RULES = [
  {
    selector: "JSXAttribute[name.name='className'] :matches(Literal, TemplateElement)[value.raw=/(^|\\s)(text-(xs|sm|base|lg|xl|[2-9]xl)|font-(thin|light|normal|medium|semibold|bold|black)|leading-|tracking-)/]",
    message: "Set type with <Text role=…>. Screens never choose a size or weight.",
  },
  {
    selector: "JSXAttribute[name.name='className'] Literal[value=/(^|\\s)(text-(xs|sm|base|lg|xl|[2-9]xl)|font-(thin|light|normal|medium|semibold|bold|black)|leading-|tracking-)/]",
    message: "Set type with <Text role=…>. Screens never choose a size or weight.",
  },
  {
    selector: "JSXAttribute[name.name='className'] Literal[value=/\\[[^\\]]+\\]/]",
    message: "No one-off values in a screen. Use a token, or add the part to src/ui.",
  },
  {
    selector: "JSXAttribute[name.name='className'] Literal[value=/(^|\\s)(bg|text|border|ring|fill|stroke)-(white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)\\b/]",
    message: "Use a colour token (foreground, muted, signal, positive, caution, destructive).",
  },
  {
    selector: "JSXAttribute[name.name='style']",
    message: "No inline styles in a screen. Add the part to src/ui.",
  },
  {
    selector: "JSXOpeningElement[name.name='img']",
    message: "Show images through PieceImage, PhotoTile or LookPreview.",
  },
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "drizzle/**", "src/components/ui/**", "packages/engines/**"]),

  { rules: { "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }] } },

  // Layers. Each folder may only reach the ones beneath it.
  { files: ["src/core/**"], rules: { "no-restricted-imports": ["error", { patterns: [block(within("engine", "server", "client", "ui", "screens", "dev", "app", "components", "copy"), "core depends on nothing else in the app.")] }] } },
  { files: ["src/engine/**"], rules: { "no-restricted-imports": ["error", { patterns: [block(within("server", "client", "ui", "screens", "dev", "app", "components", "copy"), "The engine knows core only.")] }] } },
  // The server may read the words of its emails, of posts and the shared names, and no other copy.
  {
    files: ["src/server/**", "src/app/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            block(within("client", "ui", "screens", "dev", "components"), "Server code never imports screen code."),
            { regex: "^@/copy(/(?!(email|post|names)$).*)?$", message: "Server code reads the words of emails, posts and names only." },
          ],
        },
      ],
    },
  },
  {
    files: ["src/client/**", "src/ui/**", "src/screens/**", "src/dev/**", "src/copy/**"],
    rules: {
      "no-restricted-imports": "off",
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            block(within("server", "engine"), "The browser reaches the server through src/client/api only."),
            block(["@/core/db", "@/core/schema"], "The browser never touches the database."),
            { group: ["@/core/contracts"], allowTypeImports: true, message: "Import contracts as types only, so validation code stays on the server." },
          ],
        },
      ],
    },
  },

  // Screens are assembled from src/ui and src/copy, nothing else.
  {
    files: ["src/screens/**"],
    rules: {
      "no-restricted-syntax": ["error", ...DESIGN_RULES],
      "react/jsx-no-literals": ["error", { noStrings: true, ignoreProps: true }],
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            block(within("server", "engine"), "The browser reaches the server through src/client/api only."),
            block(["@/core/db", "@/core/schema"], "The browser never touches the database."),
            block(within("components"), "Screens use the parts in src/ui only."),
            { group: ["@/core/contracts"], allowTypeImports: true, message: "Import contracts as types only, so validation code stays on the server." },
          ],
        },
      ],
    },
  },

  { files: ["src/ui/**"], rules: { "@next/next/no-img-element": "off" } },
]);
