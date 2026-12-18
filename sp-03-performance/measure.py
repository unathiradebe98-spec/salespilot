from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta, timezone
import sys,json
from pathlib import Path
root=Path(sys.argv[1]).resolve()
url="file://"+str(root/"index.html")+"#home"
result={}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
 page=b.new_page(viewport={"width":390,"height":850},reduced_motion="reduce")
 page.add_init_script("""{const RealDate=Date;const ms=RealDate.parse('2026-12-18T05:00:00Z');window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[ms]))}static now(){return ms}};}""")
 page.goto(url)
 page.locator('[data-a="demo"]').click()
 for size in [50,250,1000]:
  result[size]=page.evaluate("""(size)=>{
   people=Array.from({length:size},(_,i)=>({name:'Synthetic Person '+String(i).padStart(4,'0'),phone:'000'+String(i).padStart(7,'0'),product:i%size,notes:[]}));
   products=Array.from({length:size},(_,i)=>({name:'Synthetic Item '+String(i).padStart(4,'0'),variant:'Sample SKU '+i,price:800+i,stock:true,restock:0}));
   tasks=people.map((_,i)=>({i,title:'Synthetic Reminder '+String(i).padStart(4,'0'),dueDate:taskDay(),when:i%2?'14:00':'08:00'}));
   wishes=[];cases=[];filter=0;taskSearch='';
   const snap=performance.now.bind(performance);
   function observe(f){const nums=[];for(let i=0;i<31;i++){const start=snap();f(i);void document.body.offsetHeight;nums.push(snap()-start)}nums.sort((a,b)=>a-b);return {p50:+nums[15].toFixed(2),p95:+nums[29].toFixed(2)}}
   const metrics={};
   for (const [route,selector,id] of [['customers','[data-a^="customer:"]','#search'],['products','[data-a^="product:"]','#product-search'],['tasks','[data-a^="task:"]','#task-search']]){
     location.hash=route;
     if(typeof resetListState==='function')resetListState();
     taskSearch='';
     const ms=observe(()=>render());
     const rows=document.querySelectorAll('#app '+selector).length;
     const field=document.querySelector(id);
     const search=field?observe(i=>{field.value=i%2?'Synthetic':String(size-1).padStart(4,'0');field.dispatchEvent(new Event('input',{bubbles:true}))}):null;
     metrics[route]={rows,render_ms:ms,search_ms:search}
   }
   return metrics
  }""",size)
 b.close()
print(json.dumps(result,indent=2))
