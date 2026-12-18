/* Static SalesPilot onboarding review. No auth provider, requests, or saved credentials. */
(() => {
  const priorAction=extraAction, priorSave=extraSave, originalHome=pages.home;
  const state={pending:null,started:false,hide:false,client:false,task:false,kind:"individual",workspace:"My workspace",storeHidden:false,storeProduct:false,storePractice:false,expanded:false};
  const button=(action,text,style="btn soft")=>btn(action,text,style);
  visible=false;discover=false;

  function setup(invite=false){
    const choose=invite
      ? '<p class="card note"><strong>Sample Retail Team</strong><br>Invited as a salesperson. The invitation chooses your workspace and access.</p>'
      : select("Workspace type","choice",["Individual","Create a company workspace"],0)+
        '<div id="sp-company-name" hidden>'+field("Company name","companyName","","text",'maxlength="100" disabled')+'</div>';
    const content='<small>Fictional details only. This preview never creates an account or sends an email.</small>'+
      choose+field("Email address","sampleEmail","","email",'required autocomplete="off"')+
      field("Password","samplePassword","","password",'required minlength="6" autocomplete="new-password"')+
      button("setupPassword","Show password","link")+
      '<details><summary>Privacy and preview terms</summary><p>All records and emails are simulated. Public ranking and talent visibility start off. They can be enabled separately in Privacy settings.</p></details>'+
      requiredCheck("I accept the preview terms","accepted");
    popup("Create a sample account",form(invite?"setupDraftInvite":"setupDraft",content,"Continue")+
      (!invite?button("setupTryInvite","Try a sample invitation","link"):""));
    if(!invite){
      const choice=modal.querySelector("[name=choice]"), group=modal.querySelector("#sp-company-name");
      const name=group.querySelector("input");choice.addEventListener("change",()=>{
        const ask=choice.value==="1";group.hidden=!ask;name.disabled=!ask;name.required=ask;
      });
    }
  }

  function verification(status="waiting"){
    if(!state.pending)return;
    const text={waiting:"Open your confirmation link to continue.",expired:"This sample link has expired. Request a fresh one below.",resent:"Fresh sample link ready. No email was sent."};
    popup("Check your email",stack('<p role="status">'+text[status]+'</p><small>Preview only. No email was sent or stored.</small>'+
      (status==="expired"?"":button("setupVerify","Open sample confirmation link","btn teal"))+
      button("setupResend","Resend sample link")+(status==="expired"?"":button("setupExpired","Simulate expired link","link"))+
      button(state.pending.kind==="invite"?"setupTryInvite":"onboard","Back to sign-up","link")));
  }

  const canAddGuideProduct=()=>canEditPreviewCatalogue();
  function storeGuide(inSettings,priority){
    if(!inSettings&&(state.storeHidden||products.length>0||!canAddGuideProduct()))return "";
    const n=Number(products.length>0)+Number(state.storePractice);
    const productButton=products.length?'<span>✓ Catalogue item ready</span>':
      !canAddGuideProduct()?'<small>Ask your manager to add a product. You can still try an alert below.</small>':
      button("storeAdd","Add my product",priority==="storeAdd"?"btn spSetupPrimary":"btn soft");
    return '<section class="card stack" aria-label="Store setup"><div class="section"><h3>Store setup</h3><span>'+n+' of 2 steps</span></div>'+
      '<div class="track" role="progressbar" aria-label="Store setup progress" aria-valuemin="0" aria-valuemax="2" aria-valuenow="'+n+'"><div style="width:'+(n*50)+'%"></div></div>'+
      '<small>Optional. Start with one product or bundle, then practise how alerts work.</small>'+productButton+
      (state.storePractice?'<span>✓ Practice alert completed</span>'+button("storeSample","Try another sample","link"):button("storeSample","Try a sample"))+
      (inSettings?(state.storeHidden?button("storeShow","Show Store setup on Home","link"):""):button("storeSkip","Skip for now","link"))+'</section>';
  }

  function sampleAlert(kind){
    if(kind==="price"||kind==="stock"){
      state.storePractice=true;
      const event=kind==="price"?"R850 → R750":"Out of stock → In stock";
      popup("Practice alert",stack('<h3>Sample follow-up ready</h3><p>Grey curtains · '+event+'</p>'+
        '<small>In this example, the customer asked for that update. In real use, check the request before contacting them. No alert, task, or message was sent.</small>'+
        button("storeDone","Done","btn teal")));
    }else{
      popup("Try a product alert",stack('<p><strong>Grey curtains · R850</strong></p><small>Fictional sample. This item is not added to your catalogue. A customer asked to hear about a change to this item.</small>'+
        button("storePrice","Simulate price drop","btn teal")+button("storeStock","Simulate restock")));
    }
  }

  function addSampleProduct(){
    if(!canAddGuideProduct())return popup("Company catalogue",stack('<p>Ask your manager to create or edit products. You can use the existing catalogue or practise an alert.</p>'+button("storeSample","Try a sample")));
    popup("Add your first product",form("storeProduct",
      '<small>Use fictional details in this preview. A variant is optional.</small>'+
      field("Product or bundle name","title","","text",'required maxlength="80"')+
      field("Price (R)","price","","number",'required min="0.01" step="0.01"')+
      check("In stock","stock",true)+field("Variant (optional)","variant","","text",'maxlength="45"'),
      "Save sample product"));
  }

  function checklist(inSettings=false){
    if(!state.started||(!inSettings&&state.hide))return "";
    const needCustomer=people.length===0, needTask=people.length>0&&tasks.length===0;
    const needStore=products.length===0&&!state.storeHidden&&canAddGuideProduct();
    const next=needCustomer?["add","Add your first customer"]:
      needTask?["newtask","Set your first follow-up"]:
      needStore?["storeAdd","Add my product"]:null;
    if(!inSettings&&!next)return "";
    const label=next?.[1];
    const style=action=>next?.[0]===action?"btn spSetupPrimary":"btn soft";
    const body='<div class="stack spSetupBody">'+
      (inSettings?section("Get started"):button("setupHide","Hide for now","link"))+
      '<small>Optional. You can use SalesPilot without finishing these steps.</small>'+
      (needCustomer?button("add","Add your first customer",style("add")):"")+
      (needTask?button("newtask","Set your first follow-up",style("newtask")):"")+
      (inSettings?(state.hide&&next?button("setupShow","Show this on Home","link"):""):button("settings","Open settings","link"))+
      storeGuide(inSettings,next?.[0])+'</div>';
    return '<section class="card spSetupCard" aria-label="Get started">'+(inSettings?body:
      '<details class="spSetupFold"'+(state.expanded?' open':'')+'><summary><span><strong>Get started</strong><small class="spSetupNext">Next: '+
      label+'</small></span><span class="spSetupChevron" aria-hidden="true">⌄</span></summary>'+body+'</details>')+'</section>';
  }

  function settings(){
    const workspace=state.kind==="invite"
      ? '<p>Workspace: <strong>Sample Retail Team</strong></p><small>Your team invitation sets the workspace and role.</small>'
      : field("Workspace name","workspaceLabel",state.workspace,"text",'maxlength="100"');
    popup("Workspace settings",form("setupPreferences",
      field("Display name (optional)","displayName",user==="SalesPro"?"":user,"text",'maxlength="20" pattern="[a-zA-Z0-9_]+"')+
      workspace,"Save settings")+checklist(true));
  }

  pages.home=()=>originalHome()+checklist();
  extraAction=function(k,i,a,step){
    switch(k){
      case "demo":state.started=true;return priorAction(k,i,a,step);
      case "storeAdd":addSampleProduct();return true;
      case "storeUseCatalogue":
        if(!company||!products.length)return true;
        state.storeProduct=true;state.storeHidden=false;go("products");return true;
      case "storeSample":sampleAlert();return true;
      case "storePrice":sampleAlert("price");return true;
      case "storeStock":sampleAlert("stock");return true;
      case "storeDone":render();notice("Practice complete · nothing sent");return true;
      case "storeSkip":state.storeHidden=true;render();return true;
      case "storeShow":state.storeHidden=false;settings();return true;
      case "onboard":setup();return true;
      case "setupTryInvite":setup(true);return true;
      case "setupPassword":{
        const input=modal.querySelector("[name=samplePassword]");
        const show=input.type==="password";input.type=show?"text":"password";
        modal.querySelector("[data-a=setupPassword]").textContent=show?"Hide password":"Show password";return true;
      }
      case "setupExpired":if(state.pending){state.pending.expired=true;verification("expired")}return true;
      case "setupResend":if(state.pending){state.pending.expired=false;verification("resent")}return true;
      case "setupVerify":{
        if(!state.pending||state.pending.expired)return true;
        state.kind=state.pending.kind;state.workspace=state.pending.workspace;
        state.pending=null;state.started=true;state.hide=false;state.client=false;state.task=false;state.storeProduct=false;state.storePractice=false;state.storeHidden=false;state.expanded=false;
        visible=false;discover=false;user="SalesPro";entered=true;previewCatalogueOwner=state.kind==="company";
        switchMode(state.kind==="individual"?0:1);
        if(state.kind!=="invite"){
          people=[];tasks=[];products=[];wishes=[];cases=[];tickets=[];ledger=[];
          count=0;sales=0;goal=20;interactionDays=Object.create(null);
        }
        go("home");return true;
      }
      case "settings":if(state.started){settings();return true}break;
      case "setupHide":state.hide=true;render();return true;
      case "setupShow":state.hide=false;settings();return true;
    }
    return priorAction(k,i,a,step);
  };
  extraSave=function(k,i,d,target){
    if(k==="setupDraft"||k==="setupDraftInvite"){
      const kind=k==="setupDraftInvite"?"invite":d.choice==="1"?"company":"individual";
      if(!d.accepted)return error("Accept the preview terms to continue."),true;
      if(kind==="company"&&!d.companyName?.trim())return error("Enter your company name."),true;
      state.pending={kind,workspace:kind==="company"?d.companyName.trim():kind==="invite"?"Sample Retail Team":"My workspace",expired:false};
      verification();return true;
    }
    if(k==="storeProduct"){
      if(!canAddGuideProduct())return error("Only a catalogue editor can add products."),true;
      const name=d.title.trim(),price=+d.price,variant=d.variant.trim()||"Standard";
      if(!name||!Number.isFinite(price)||price<=0)return error("Enter a product name and a valid price."),true;
      if(products.some(x=>normal(x.name)===normal(name)&&normal(x.variant)===normal(variant)))return error("That product is already listed."),true;
      products.push({name,variant,price,stock:!!d.stock,restock:0});
      state.storeProduct=true;render();notice("Fictional catalogue item saved in this tab");return true;
    }
    if(k==="setupPreferences"){
      user=d.displayName.trim()||"SalesPro";
      if(state.kind!=="invite")state.workspace=d.workspaceLabel.trim()||"My workspace";
      render();notice("Settings saved in preview");return true;
    }
    const before=people.length, result=priorSave(k,i,d,target);
    if(state.started&&k==="add"&&people.length>before)state.client=true;
    return result;
  };
  document.addEventListener("submit",e=>{
    if(state.started&&e.target.dataset.form?.split(":")[0]==="newtask")state.task=true;
  });

  document.addEventListener("toggle",e=>{
    const el=e.target;
    if(el.matches?.("details.spSetupFold")&&el.isConnected)state.expanded=el.open;
  },true);
  let foldGesture=null, suppressFoldClickUntil=0;
  document.addEventListener("touchstart",e=>{
    const handle=e.target.closest?.(".spSetupFold[open] > summary");
    if(handle&&e.touches.length===1){
      const t=e.touches[0];
      foldGesture={handle,identifier:t.identifier,y:t.clientY,x:t.clientX};
    }else foldGesture=null;
  },{passive:true});
  document.addEventListener("touchcancel",()=>{foldGesture=null},{passive:true});
  document.addEventListener("touchend",e=>{
    if(!foldGesture)return;
    const {handle,identifier,y,x}=foldGesture;foldGesture=null;
    const t=[...e.changedTouches].find(v=>v.identifier===identifier);
    if(!t||!handle.isConnected||y-t.clientY<52||Math.abs(x-t.clientX)>(y-t.clientY)*.6)return;
    const details=handle.parentElement;
    if(details.open){
      details.open=false;state.expanded=false;
      suppressFoldClickUntil=performance.now()+260;
    }
  },{passive:true});
  document.addEventListener("click",e=>{
    if(e.target.closest?.(".spSetupFold > summary")&&e.sourceCapabilities?.firesTouchEvents&&performance.now()<suppressFoldClickUntil)e.preventDefault();
  },true);

  // Reorder only the optional checklist, using the existing Home styles and sections.
  const moveChecklist=()=>{
    const wrap=document.querySelector("#app .wrap"), section=wrap?.querySelector(':scope > section[aria-label="Get started"]');
    if(section&&section.previousElementSibling?.classList.contains("hero")===false){
      const hero=wrap.querySelector(":scope > .hero");
      if(hero)hero.after(section);
    }
  };
  new MutationObserver(moveChecklist).observe(document.querySelector("#app"),{childList:true});
  moveChecklist();
})();
