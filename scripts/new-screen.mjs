// Adds a screen the standard way: the screen file, its page, its address and
// its words. Usage: npm run new:screen -- Help help "Need a hand?"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [name, segment, title] = process.argv.slice(2);
if (!/^[A-Z][A-Za-z]+$/.test(name ?? "") || !/^[a-z-]+$/.test(segment ?? "") || !title) {
  console.error('Usage: npm run new:screen -- <Name> <address-part> "<Title>"');
  process.exit(1);
}

const key = name.charAt(0).toLowerCase() + name.slice(1);
const root = process.cwd();
const screenPath = join(root, "src", "screens", `${name}Screen.tsx`);
const pageDir = join(root, "src", "app", "b", "[brandId]", segment);
if (existsSync(screenPath)) {
  console.error(`${name}Screen already exists`);
  process.exit(1);
}

writeFileSync(
  screenPath,
  `"use client";

import { useRouter } from "next/navigation";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { Button, Screen } from "@/ui";
import { useIds } from "./shared";

export function ${name}Screen() {
  const router = useRouter();
  const { brandId } = useIds();
  const copy = words.${key};

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      back={{ href: paths.set(brandId), label: words.common.backToSet }}
      next={copy.next}
      action={
        <Button size="touch" onClick={() => router.push(paths.set(brandId))}>
          {copy.action}
        </Button>
      }
    >
      {null}
    </Screen>
  );
}
`,
);

mkdirSync(pageDir, { recursive: true });
writeFileSync(join(pageDir, "page.tsx"), `import { ${name}Screen } from "@/screens/${name}Screen";\n\nexport default function Page() {\n  return <${name}Screen />;\n}\n`);

const pathsFile = join(root, "src", "client", "paths.ts");
writeFileSync(pathsFile, readFileSync(pathsFile, "utf8").replace('  steps: () => "/dev/steps",', `  ${key}: (brandId: string) => \`/b/\${brandId}/${segment}\`,\n  steps: () => "/dev/steps",`));

const wordsFile = join(root, "src", "copy", "words.ts");
const block = `  ${key}: {\n    title: ${JSON.stringify(title)},\n    lead: "Say what this screen is for in one sentence.",\n    action: "Continue",\n    next: "Say what happens next.",\n  },\n};\n`;
writeFileSync(wordsFile, readFileSync(wordsFile, "utf8").replace(/};\n$/, block));

console.log(`Added ${name}Screen at /b/[brandId]/${segment}. Fill in words.${key} in src/copy/words.ts.`);
