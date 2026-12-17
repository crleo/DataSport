import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("src/components");
const MAX_LINES = 250;

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];
const allFiles = walk(ROOT);
for (const file of allFiles) {
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/).length;
  if (lines > MAX_LINES) {
    violations.push({ file: path.relative(process.cwd(), file), lines });
  }
}

if (violations.length > 0) {
  console.error(`Component line limit (${MAX_LINES}) exceeded:`);
  for (const v of violations) {
    console.error(`  - ${v.file}: ${v.lines} lines`);
  }
  process.exit(1);
} else {
  console.log(`OK: All ${allFiles.length} component files are <= ${MAX_LINES} lines.`);
}
