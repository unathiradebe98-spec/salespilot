from pathlib import Path
p=Path('app/dashboard/pilot/pilot.tsx')
s=p.read_text().replace('import "./pilot.css";','import "./pilot.css";\nimport QuoteOfDay from "../../../.quote-check/QuoteOfDay";')
s=s.replace('  spaces,\n}: {','  spaces,\n  quoteDay,\n}: {',1).replace('  spaces: Space[];\n})','  spaces: Space[];\n  quoteDay: string;\n})',1)
t='''              {tab === 0 && (
                <>
                  <article>'''
assert s.count(t)==1
s=s.replace(t,'''              {tab === 0 && (
                <>
                  <QuoteOfDay key={user + ":" + quoteDay} account={user} day={quoteDay} />
                  <article>''')
Path('app/dashboard/pilot/quote-fixture.tsx').write_text(s)
