const fs = require('node:fs');
const path = require('node:path');
const yamlReference = require('../object-yaml.js');

const output = path.join(__dirname, '..', 'YAML-REFERENCE.md');
const sections = ['# Kubernetes object YAML reference',
  'Field excerpts for the [interactive deck](slides.html). Apply the [complete lab manifests](README.md#labs) for the terminal exercises. Generated object names vary.'];

for (const [, title, examples] of yamlReference) {
  sections.push(`## ${title}`);
  for (const [key, label, yaml] of examples) {
    sections.push(`<a name="yaml-${key}"></a>\n\n### ${label}\n\n\`\`\`yaml\n${yaml}\n\`\`\``);
  }
}

const markdown = `${sections.join('\n\n')}\n`;
if (process.argv.includes('--check')) {
  if (fs.readFileSync(output, 'utf8') !== markdown) {
    console.error('YAML-REFERENCE.md is out of sync. Run node scripts/export-yaml-reference.js.');
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(output, markdown);
}
