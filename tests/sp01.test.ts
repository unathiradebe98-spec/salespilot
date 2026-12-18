import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeadReport } from '../app/dashboard/reporting';
import { requestActions, historyRows, wishlistRows } from '../app/dashboard/pilot/permission-policy';

// Fixed SAST clock: 2027-02-01 00:30. Date boundaries are intentionally UTC-crossing.
const clock = new Date('2027-01-31T22:30:00Z');
const leads = [
  {id:'old', created_at:'2026-12-31T21:59:00Z', status:'won', estimated_value:100},
  {id:'year', created_at:'2026-12-31T22:00:00Z', status:'won', estimated_value:200},
  {id:'rolling', created_at:'2027-01-02T22:00:00Z',status:'new',estimated_value:300},
  {id:'beforeMonth', created_at:'2027-01-31T21:59:00Z',status:'won',estimated_value:400},
  {id:'month', created_at:'2027-01-31T22:00:00Z',status:'won',estimated_value:500},
  {id:'future', created_at:'2027-02-01T22:00:00Z',status:'won',estimated_value:600},
  {id:'invalid', created_at:'not a date',status:'won',estimated_value:700},
];
test('period means lead creation date in South Africa, excluding future and invalid dates', () => {
  assert.deepEqual(buildLeadReport(leads,'30 days',clock).leads.map(l=>l.id), ['rolling','beforeMonth','month']);
  assert.deepEqual(buildLeadReport(leads,'This month',clock).leads.map(l=>l.id), ['month']);
  assert.deepEqual(buildLeadReport(leads,'This quarter',clock).leads.map(l=>l.id), ['year','rolling','beforeMonth','month']);
  assert.deepEqual(buildLeadReport(leads,'This year',clock).leads.map(l=>l.id), ['year','rolling','beforeMonth','month']);
});
test('estimated won value and pipeline use the same report period as counts and trend', () => {
  const r=buildLeadReport(leads,'30 days',clock);
  assert.equal(r.estimatedWon,900); assert.equal(r.estimatedPipeline,300); assert.equal(r.active.length,1);
  assert.deepEqual(r.months.map(m=>[m.label,m.value]),[['Jan',700],['Feb',500]]);
  const empty=buildLeadReport([], 'This month',clock);
  assert.equal(empty.estimatedWon,0); assert.equal(empty.estimatedPipeline,0);
  assert.deepEqual(empty.months.map(m=>[m.label,m.value]),[['Feb',0]]);
});
test('only open, ready requests expose review; closed history has no outreach action', () => {
  assert.deepEqual(requestActions({state:'Open',readiness:'Ready'}),{review:true,withdraw:true,renew:false});
  for(const readiness of ['Waiting','Expired','Paused','Blocked','Scheduled','Unavailable']) assert.deepEqual(requestActions({state:'Open',readiness}),{review:false,withdraw:true,renew:false});
  for(const state of ['Reached','Purchased','Withdrawn']) assert.deepEqual(requestActions({state,readiness:'Ready'}),{review:false,withdraw:false,renew:false});
  assert.deepEqual(requestActions({state:'Reconfirm',readiness:'Reconfirm'}),{review:false,withdraw:false,renew:true});
});
test('wishlist and history stay separate even when stale or mixed rows arrive', () => {
  const rows=[{id:'a',state:'Open',readiness:'Ready'},{id:'b',state:'Open',readiness:'Blocked'},{id:'c',state:'Reconfirm',readiness:'Reconfirm'},{id:'d',state:'Reached',readiness:'Reached'}];
  assert.deepEqual(wishlistRows(rows,'Open').map(r=>r.id),['a','b']);
  assert.deepEqual(wishlistRows(rows,'Blocked').map(r=>r.id),['b']);
  assert.deepEqual(historyRows(rows).map(r=>r.id),['c','d']);
  assert.deepEqual(wishlistRows(rows,'History').map(r=>r.id),[]);
});
