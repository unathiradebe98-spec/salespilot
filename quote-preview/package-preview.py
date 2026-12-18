from pathlib import Path
root=Path('/tmp/salespilot-quote')
js=(root/'mount.js').read_text().replace('</script','<\\/script')
css=(root/'mount.css').read_text()
page='''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>SalesPilot | Quote of the Day preview</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#f4f8fc}.preview-label{background:#fff3c7;padding:.4rem .6rem;text-align:center;color:#3d3107;font-size:.85rem}.preview-label button{min-height:44px;border:1px solid #655020;border-radius:8px;background:#fffaf0;color:#3d3107;padding:2px 8px}button,input,select,textarea{font-family:inherit}input,select,textarea{box-sizing:border-box}</style>
<style>'''+css+'''</style></head><body><div id="root"></div><script>'''+js+'''
document.addEventListener("click",function(e){const ctl=e.target.closest('a[href^="/dashboard"], button.logout');if(ctl){e.preventDefault();e.stopPropagation();}},true);
</script></body></html>'''
(root/'index.html').write_text(page)
