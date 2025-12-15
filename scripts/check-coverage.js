#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const COVERAGE_THRESHOLD = process.env.COVERAGE_THRESHOLD ? parseInt(process.env.COVERAGE_THRESHOLD, 10) : 90;

// Buscar todos los coverage-final.json en el repo (depth-limited)
function findCoverageFiles(root) {
  const results = [];
  function walk(dir, depth = 0) {
    if (depth > 5) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full, depth + 1);
      } else if (e.isFile() && e.name === 'coverage-final.json') {
        results.push(full);
      }
    }
  }
  try {
    walk(root, 0);
  } catch (err) {
    // ignore
  }
  return results;
}

function readCoverage(file) {
  try {
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.error('Error parsing coverage file', file, e.message);
    return null;
  }
}

function getPct(coverageJson) {
  if (!coverageJson) return null;
  const total = coverageJson.total || coverageJson;
  if (!total) return null;

  const candidates = [
    total.statements && (total.statements.pct || total.statements.percent),
    total.lines && (total.lines.pct || total.lines.percent),
    total.functions && (total.functions.pct || total.functions.percent),
    total.branches && (total.branches.pct || total.branches.percent),
  ];

  for (const c of candidates) {
    if (typeof c === 'number') return c;
  }

  if (typeof total.pct === 'number') return total.pct;
  // Fallback: cobertura estilo v8 (objeto por archivo sin "total")
  try {
    const files = Object.keys(coverageJson);
    if (files.length === 0) return null;
    let totalStatements = 0;
    let coveredStatements = 0;
    files.forEach(f => {
      const entry = coverageJson[f];
      if (entry && entry.s) {
        const counts = Object.values(entry.s);
        totalStatements += counts.length;
        coveredStatements += counts.filter(c => typeof c === 'number' && c > 0).length;
      }
    });
    if (totalStatements === 0) return null;
    return Math.round((coveredStatements / totalStatements) * 100);
  } catch (e) {
    return null;
  }
}

const files = findCoverageFiles(process.cwd());
let failing = false;

console.log(`Checking coverage threshold: ${COVERAGE_THRESHOLD}%`);

if (files.length === 0) {
  console.error('No coverage files found. Failing CI.');
  process.exit(1);
}

files.forEach(f => {
  const cov = readCoverage(f);
  if (!cov) {
    console.error(`Coverage file not found or invalid: ${f}`);
    failing = true;
    return;
  }
  const pct = getPct(cov);
  if (pct === null) {
    console.error(`Could not determine coverage percent for file: ${f}`);
    failing = true;
    return;
  }
  console.log(`- ${path.relative(process.cwd(), f)}: ${pct}%`);
  if (pct < COVERAGE_THRESHOLD) {
    console.error(`Coverage below threshold (${COVERAGE_THRESHOLD}%). Failing.`);
    failing = true;
  }
});

if (failing) {
  console.error('One or more coverage checks failed.');
  process.exit(1);
}

console.log('Coverage checks passed.');
process.exit(0);
