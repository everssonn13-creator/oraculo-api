// Gera public/jornada/upa-grana.html: o jogo inteiro num arquivo só, sem servidor (salva no navegador).
import fs from "node:fs";
const dir = new URL("../public/jornada/", import.meta.url);
const ler = (f) => fs.readFileSync(new URL(f, dir), "utf8");
const regras = ler("regras.js");
const nomes = [...regras.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
const modR = `const R = (() => {\n${regras.replace(/^export /gm, "")}\nreturn { ${nomes.join(", ")} };\n})();`;
const sprites = ler("sprites.js");
const nomesS = [...sprites.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
const modS = `const S = (() => {\n${sprites.replace(/^export /gm, "")}\nreturn { ${nomesS.join(", ")} };\n})();`;
const app = ler("app.js").replace(/^import \* as R from "\.\/regras\.js";\n/m, "").replace(/^import \* as S from "\.\/sprites\.js";\n/m, "");
const html = ler("index.html")
  .replace('<link rel="stylesheet" href="style.css">', `<style>\n${ler("style.css")}\n</style>`)
  .replace('<script type="module" src="app.js"></script>', () => `<script>globalThis.UPA_SEM_SERVIDOR = true;</script>\n<script type="module">\n${modR}\n${modS}\n${app}\n</script>`);
fs.writeFileSync(new URL("upa-grana.html", dir), html);
console.log("ok", html.length, "bytes");
