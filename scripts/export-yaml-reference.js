const fs = require('node:fs');
const path = require('node:path');
const yamlReference = require('../object-yaml.js');

const root = path.join(__dirname, '..');
const outputs = new Map();
const sections = ['# Kubernetes object YAML reference',
  'Field excerpts and the complete observed Lab 10 Pod spec for the [interactive deck](slides.html). Apply the [lab manifests](README.md#labs) for the terminal exercises. Generated object names vary.'];

for (const [, title, examples] of yamlReference) {
  sections.push(`## ${title}`);
  for (const [key, label, yaml] of examples) {
    sections.push(`<a name="yaml-${key}"></a>\n\n### ${label}\n\n\`\`\`yaml\n${yaml}\n\`\`\``);
    if (key === 'lab10-pod') {
      outputs.set('labs/10-serve/observed-pod.yaml', `${yaml}\n`);
    }
  }
}

outputs.set('YAML-REFERENCE.md', `${sections.join('\n\n')}\n`);
const check = process.argv.includes('--check');
for (const [file, contents] of outputs) {
  const output = path.join(root, file);
  if (!check) {
    fs.writeFileSync(output, contents);
  } else if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== contents) {
    console.error(`${file} is out of sync. Run node scripts/export-yaml-reference.js.`);
    process.exitCode = 1;
  }
}
