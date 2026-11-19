import test from 'node:test';
import assert from 'node:assert/strict';
import {createSavedStore} from '../src/modules/saved/client/index.js';
import {createOrdersStore} from '../src/modules/orders/client/index.js';
import {flush} from '../src/framework/index.js';

const memory=initial=>{const values=new Map(Object.entries(initial));return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}};

test('Saved and Orders own separate storage, validate commands, survive reload and dispose effects',()=>{
 const storage=memory({'malchin:favorites':'[1,-1,"2",null]','malchin:drafts':'[{"id":"old","productId":4,"delivery":"pickup"},{"id":"bad","productId":-1,"delivery":"pickup"}]'});
 const saved=createSavedStore({storage}),orders=createOrdersStore({storage,newId:()=> 'new'});
 try{
  assert.deepEqual(saved.favorites(),[1]);assert.equal(orders.drafts().length,1);
  const savedSnapshot=saved.favorites();savedSnapshot.push(999);
  const draftSnapshot=orders.drafts();draftSnapshot[0].delivery='invalid';
  assert.deepEqual(saved.favorites(),[1]);assert.equal(orders.drafts()[0].delivery,'pickup');
  saved.favorite(2,true);saved.favorite(2,true);saved.favorite(-1,true);
  orders.addDraft(3,'delivery');orders.addDraft(0,'delivery');orders.addDraft(2,'invalid');flush();
  assert.deepEqual(JSON.parse(storage.getItem('malchin:favorites')),[1,2]);
  assert.deepEqual(orders.drafts().map(d=>d.id),['old','new']);
  const reload=createSavedStore({storage});assert.deepEqual(reload.favorites(),[1,2]);reload.dispose();
  orders.removeDraft('old');flush();assert.equal(JSON.parse(storage.getItem('malchin:drafts')).length,1);
  saved.dispose();saved.favorite(1,false);flush();assert.deepEqual(JSON.parse(storage.getItem('malchin:favorites')),[1,2]);
 }finally{saved.dispose();orders.dispose()}
});

test('unavailable browser storage does not prevent module state updates',()=>{
 const storage={getItem(){throw new Error('disabled')},setItem(){throw new Error('full')}};
 const saved=createSavedStore({storage}),orders=createOrdersStore({storage,newId:()=> 'local'});
 try{saved.favorite(1,true);orders.addDraft(1,'pickup');flush();assert.deepEqual(saved.favorites(),[1]);assert.equal(orders.drafts().length,1)}
 finally{saved.dispose();orders.dispose()}
});
