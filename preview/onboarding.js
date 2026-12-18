/* Static SalesPilot onboarding review. No auth provider, requests, or saved credentials. */
(() => {
  const priorAction=extraAction, priorSave=extraSave, originalHome=pages.home;
  const state={pending:null,started:false,hide:false,client:false,task:false,kind:"individual",workspace:"My workspace"};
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

  function checklist(inSettings=false){
    if(!state.started||(!inSettings&&state.hide))return "";
    return '<section class="card stack" aria-label="Get started">'+
      section("Get started",inSettings?null:"setupHide",inSettings?"":"Hide for now")+
      '<small>Optional. You can use SalesPilot without finishing these steps.</small>'+
      (state.client?'<span>✓ <span>Customer added</span></span>':button("add","Add your first customer"))+
      (state.task?'<span>✓ <span>Follow-up set</span></span>':button("newtask","Set your first follow-up"))+
      (inSettings?(state.hide?button("setupShow","Show this on Home","link"):""):button("settings","Open settings","link"))+'</section>';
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
        state.pending=null;state.started=true;state.hide=false;state.client=false;state.task=false;
        visible=false;discover=false;user="SalesPro";entered=true;
        switchMode(state.kind==="individual"?0:1);go("home");return true;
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
