import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignal,createEffect,flush,untrack} from '../src/framework/reactivity.js';
import {createScope,useState,useEffect} from '../src/framework/hooks.js';
import {createRouter} from '../src/framework/router.js';
import {searchProducts as search} from '../src/modules/catalog/client/index.js';
import {products} from './fixtures/catalog.js';
const searchProducts=query=>search(query,products);

test('signals batch writes, skip equal values, and remove stale dependencies',()=>{
  const [choose,setChoose]=createSignal(true),[a,setA]=createSignal(1),[b,setB]=createSignal(20);const seen=[];
  const stop=createEffect(()=>{seen.push(choose()?a():b())});
  setA(2);setA(3);flush();assert.deepEqual(seen,[1,3]);
  setChoose(false);flush();setA(9);flush();assert.deepEqual(seen,[1,3,20]);
  setB(20);flush();assert.equal(seen.length,3);stop();setB(21);flush();assert.equal(seen.length,3);
});
test('effect cleanup runs before rerun and once on disposal; untrack does not subscribe',()=>{
  const [value,set]=createSignal(0),[other,setOther]=createSignal(0);const calls=[];
  const stop=createEffect(()=>{const n=value();untrack(other);calls.push(`run:${n}`);return()=>calls.push(`clean:${n}`)});
  setOther(1);flush();set(1);flush();stop();stop();assert.deepEqual(calls,['run:0','clean:0','run:1','clean:1']);
});
test('hooks support functional updates, stable setters, dependency changes and disposal',()=>{
  let setter;const output=[],effects=[];let initializations=0;
  const scope=createScope(()=>{const [n,set]=useState(()=>{initializations++;return 0});setter=set;useEffect(()=>{effects.push(n);return()=>effects.push(`clean:${n}`)},[n]);return n},v=>output.push(v));
  const firstSetter=setter;setter(n=>n+1);setter(n=>n+1);flush();assert.equal(setter,firstSetter);assert.deepEqual(output,[0,2]);assert.equal(initializations,1);
  scope.run();assert.deepEqual(effects,[0,'clean:0',2]);scope.dispose();setter(9);flush();assert.deepEqual(effects,[0,'clean:0',2,'clean:2']);assert.equal(output.at(-1),2);
});
test('hooks reject use outside a scope',()=>assert.throws(()=>useState(0),/inside/));
test('router resolves decoded parameters, query strings, malformed URLs and teardown',()=>{
  const listeners=new Map();const host={location:{hash:'#/products/4?q=сүү'},history:{replaceState(_,__,hash){host.location.hash=hash}},addEventListener(t,f){listeners.set(t,f)},removeEventListener(t){listeners.delete(t)}};
  const router=createRouter({'/':'home','/products/:id':'product'},host);
  assert.equal(router.route().params.id,'4');assert.equal(router.route().query.get('q'),'сүү');
  router.navigate('/',{replace:true});assert.equal(router.route().name,'home');
  host.location.hash='#/products/%E0%A4%A';listeners.get('hashchange')();assert.equal(router.route().name,'not-found');
  assert.throws(()=>router.navigate('//evil.example'),/internal/);router.dispose();assert.equal(listeners.size,0);
});
test('Mongolian search handles case, whitespace, multiple terms, and missing results',()=>{
  assert.equal(searchProducts('  ҮХРИЙН   ХӨВСГӨЛ  ')[0].id,1);assert.equal(searchProducts('саранзаяа')[0].id,4);assert.equal(searchProducts('nonexistent').length,0);assert.equal(searchProducts('').length,4);
});
