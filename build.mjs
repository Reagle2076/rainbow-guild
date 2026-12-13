import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';

// Builds the whole game into one offline file: index.html.
// Music and painted backgrounds are embedded so the page also works from file://.
const license = await readFile('node_modules/three/LICENSE', 'utf8');

let shell = await readFile('src/merc-page.html', 'utf8');
const music = await readFile('src/mercTitle.ogg');
shell = shell.replace('<!--TITLE_TRACK-->', music.toString('base64'));
for (const name of ['mercVistas', 'mercTitle', 'mercTitleTall', 'mercTitleDuck', 'mercTitleDuckTall']) {
  const image = await readFile('src/' + name + '.webp');
  shell = shell.replaceAll('url(' + name + '.webp)', 'url(data:image/webp;base64,' + image.toString('base64') + ')');
}

const result = await build({
  entryPoints: ['src/mercenary.ts'], format: 'iife', bundle: true, write: false,
  platform: 'browser', minify: true, target: 'es2020', legalComments: 'inline', charset: 'utf8'
});
const source = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = shell.replace('<!--BUNDLE-->', () => '<script>' + source + '</script>\n<!-- Three.js\n' + license + '\n-->');

await writeFile('index.html', html);
console.log('Rainbow Guild | index.html | ' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB');
