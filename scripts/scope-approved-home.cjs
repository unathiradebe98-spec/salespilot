// Rebuild the signed-in layout adapter from the approved static stylesheet.
const fs = require("node:fs");
const postcss = require("postcss");
const css = postcss.parse(fs.readFileSync("public/preview/style.css","utf8"));
css.walkAtRules("keyframes", rule => rule.params = "spApproved" + rule.params);
css.walkDecls("animation", decl => { decl.value = decl.value.replace(/^(enter|progress)\b/,"spApproved$1"); });
css.walkDecls(/src|background/, decl => {
  decl.value = decl.value.replace(/url\((400.ttf|700.ttf|room.png)\)/g,"url(/preview/$1)");
});
css.walkRules(rule => {
  if (rule.parent?.type === "atrule" && rule.parent.name === "keyframes") return;
  // Keep unrelated demo-only welcome/manager, dialog/toast and typography out of the working UI.
  const selected = rule.selectors.filter(s => !/welcome|manage|#toast|dialog|body:has/.test(s));
  if (!selected.length) return rule.remove();
  rule.selectors = selected.map(s => s === "body" ? ".spApproved" :
    ".spApproved " + s.replace(/^aside\b/,".approved-sidebar").replace(/^main\b/,".approved-main"));
});
fs.writeFileSync("app/dashboard/pilot/approved-source.css","/* Generated from public/preview/style.css. Rebuild with node scripts/scope-approved-home.cjs. */\n"+css);
