// The top bar of the pages that are not part of this app, served at /barre: barre.js with the links of menu.json in it.
import fs from 'node:fs';
import path from 'node:path';

const MARK = '/* menu.json */[]';

export function bar(root) {
  const code = fs.readFileSync(path.join(root, 'barre.js'), 'utf8');
  const menu = JSON.parse(fs.readFileSync(path.join(root, 'menu.json'), 'utf8'));
  if (code.split(MARK).length !== 2) throw new Error(`barre.js: ${MARK} not found`);
  return code.replace(MARK, () => JSON.stringify(menu));
}

/** Vite plugin: dist/barre.js in a build, /barre in development. */
export default function barPlugin() {
  let root, dir, build;
  return {
    name: 'mdl-barre',
    configResolved(c) { root = c.root; dir = path.resolve(c.root, c.build.outDir); build = c.command === 'build'; },
    configureServer(server) {
      server.middlewares.use('/barre', (req, res) => { res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(bar(root)); });
    },
    closeBundle() { if (build) fs.writeFileSync(path.join(dir, 'barre.js'), bar(root)); },
  };
}
