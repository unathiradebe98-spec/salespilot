const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const css=readFileSync('public/preview/style.css');
assert.equal(createHash('sha256').update(css).digest('hex'),'4920316868707ff80b9445901cc45e67cbeb23f496762ec785b9a66bf9aab701');
const src=readFileSync('public/preview/index.html','utf8');
assert.ok(src.includes('quote-notice.js')&&src.includes('onboarding.js')&&src.includes('href="/icon.svg"'));
assert.ok(!src.includes('/api/')&&!src.includes('supabase'));
console.log('Original base layout locked; no connection to signed-in data.');
