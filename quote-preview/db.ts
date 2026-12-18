const fake = "sample-existing";
const leads = [{id:fake,business_name:"Fictional Buyer",phone:"0000000000",email:""}];
const sastToday = new Date(Date.now() + 7200000).toISOString().slice(0,10);
const dateAt = (offset:number) => new Date(Date.parse(sastToday + "T09:00:00+02:00") + offset * 86400000).toISOString();
const tasks = [
  {id:"t1",lead_id:fake,title:"Past task fixture",due_at:dateAt(-1)},
  {id:"t2",lead_id:fake,title:"Today task fixture",due_at:dateAt(0)},
  {id:"t3",lead_id:fake,title:"Future task fixture",due_at:dateAt(1)}
];
const fixture = {fail: false, inserts: 0};
Object.assign(window,{fixture});
export function createClient() {
 return {
  auth: {async signOut(){return {}},onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}}},
  from(table:string){
    let pending: any, single=false, insert=false;
    const q:any = {select:()=>q,eq:()=>q,is:()=>q,order:()=>q,limit:()=>q,gte:()=>q,lt:()=>q,maybeSingle:()=>q,single:()=>{single=true;return q},
     insert:(value:any)=>{pending=value;insert=true;return q},
     then(resolve:(value:any)=>void){
       let data:any = [], error:any=null;
       if (insert && table==="leads") {
         fixture.inserts++;
         data={id:fixture.inserts===1?"saved-fictional":"saved-fictional-"+fixture.inserts}; leads.push({...pending,id:data.id});
       } else if (insert && table==="follow_ups") {
         tasks.push({...pending,id:"sample-task-"+tasks.length});
       } else if (table==="leads") {
         data=leads;
         if (fixture.fail) error={code:"synthetic_refresh"};
       } else if (table==="follow_ups") data=tasks;
       resolve({data,error,count:0});
     }};
     return q;
  }
 };
}
