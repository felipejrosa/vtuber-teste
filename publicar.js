// Envia a pasta dist para a branch gh-pages
import { execSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
const ler = c => execSync(c, { encoding: 'utf8' }).trim(), url = ler('git remote get-url origin'), nome = ler('git config user.name'), email = ler('git config user.email');
rmSync('dist/.git', { recursive: true, force: true }); writeFileSync('dist/.nojekyll', '');
for (const c of ['git init -q -b gh-pages', `git config user.name "${nome}"`, `git config user.email "${email}"`, 'git config core.autocrlf false', 'git add -A', 'git commit -qm "Publica o site"', `git push -qf ${url} gh-pages`]) execSync(c, { cwd: 'dist', stdio: 'inherit' });
console.log('Publicado: https://felipejrosa.github.io/vtuber-teste/');
