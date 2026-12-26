// Проверка актуальности сгенерированного SDK.
//
// Сравнивает закоммиченный frontend/src/api с результатом свежей генерации
// из backend/spec/tsp-output/@typespec/openapi3/openapi.yaml.
// Если файлы различаются — контракту изменились, а SDK не перегенерировали.
//
// Запуск: node scripts/check-sdk-gen.mjs (из frontend/)
// hoặc: mise run check-sdk-gen

import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const frontendDir = join(__dirname, '..');
const openapiPath = join(frontendDir, '..', 'backend', 'spec', 'tsp-output', '@typespec', 'openapi3', 'openapi.yaml');
const committedApiDir = join(frontendDir, 'src', 'api');

if (!existsSync(openapiPath)) {
  console.error('ОШИБКА: OpenAPI не найден:', openapiPath);
  console.error('Сначала выполните: mise run generate');
  process.exit(1);
}

if (!existsSync(committedApiDir)) {
  console.error('ОШИБКА: закоммиченный SDK не найден:', committedApiDir);
  process.exit(1);
}

// Генерируем во временную папку
const tempDir = mkdtempSync(join(tmpdir(), 'sdk-check-'));
try {
  execSync(
    `npx openapi-ts --input "${openapiPath}" --output "${tempDir}" --silent`,
    { cwd: frontendDir, stdio: 'pipe' },
  );

  // Собираем все .ts файлы из обеих папок и сравниваем содержимое.
  // Сравнение по строкам: на Windows рабочая копия может содержать CRLF,
  // а свежая генерация — LF, это не дрейф контракта.
  const collectTs = (dir) => {
    const result = new Map();
    const walk = (current) => {
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        const full = join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.name.endsWith('.ts')) {
          result.set(relative(dir, full), readFileSync(full, 'utf8'));
        }
      }
    };
    walk(dir);
    return result;
  };

  const normalizeEol = (content) => content.replace(/\r\n/g, '\n');

  const committed = collectTs(committedApiDir);
  const fresh = collectTs(tempDir);

  const diffs = [];
  const allKeys = new Set([...committed.keys(), ...fresh.keys()]);
  
  // client.gen.ts модифицируется вручную для настройки baseURL, поэтому исключаем его из сравнения
  const excludedFiles = new Set(['client.gen.ts']);

  for (const key of allKeys) {
    if (excludedFiles.has(key)) continue;
    
    const a = committed.get(key);
    const b = fresh.get(key);
    if (a === undefined) {
      diffs.push(`НОВЫЙ файл в генерации: ${key}`);
    } else if (b === undefined) {
      diffs.push(`УДАЛЁН в генерации: ${key}`);
    } else if (normalizeEol(a) !== normalizeEol(b)) {
      diffs.push(`РАЗЛИЧИЕ: ${key}`);
    }
  }

  if (diffs.length > 0) {
    console.error('ОШИБКА: сгенерированный SDK устарел относительно контракта.');
    console.error('Выполните: mise run generate\n');
    for (const d of diffs) {
      console.error('  -', d);
    }
    process.exit(1);
  }

  console.log('SDK актуален: сгенерированный код совпадает с контрактом.');
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}