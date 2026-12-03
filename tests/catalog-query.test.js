import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCatalogQuery,filterCatalog} from '../src/modules/catalog/client/query.js';
import {money,listingLabel,sellerLabel} from '../src/shared/format.js';

const items=Object.freeze([
 Object.freeze({id:1,title:'Үхрийн мах',price:2800000,location:'Хөвсгөл',seller:'Бат',category:'cow'}),
 Object.freeze({id:2,title:'Ааруул',price:0,location:'Төв',seller:'Өлзий',category:'dairy'}),
 Object.freeze({id:3,title:'Ааруул',price:25000,location:'Төв',seller:'Үүрээ',category:'dairy'}),
 Object.freeze({id:4,title:'Сүү',price:25000,location:'Төв',seller:'Үүрээ',category:'dairy'}),
]);
const query=text=>normalizeCatalogQuery(new URLSearchParams(text),items);
test('Catalog URL filters agree with form constraints, including zero and safe integer prices',()=>{
 for(const value of ['-1','1.5','NaN','Infinity','1e3','9007199254740992',' '])assert.equal(query('max='+encodeURIComponent(value)).has('max'),false,value);
 assert.equal(query('max=00025').get('max'),'25');
 assert.equal(query('max=9007199254740991').get('max'),'9007199254740991');
 assert.deepEqual(filterCatalog(items,query('max=0')).map(p=>p.id),[2]);
 assert.equal(query('category=unknown&location=unknown&sort=unknown&max=invalid').toString(),'');
 assert.equal(query('q='+encodeURIComponent('ө'.repeat(130))).get('q').length,120);
});
test('Combined Cyrillic search, location, category, maximum price and stable sorting preserve the catalog',()=>{
 const params=query('category=dairy&location='+encodeURIComponent('Төв')+'&q='+encodeURIComponent('ҮҮРЭЭ')+'&max=25000&sort=price-desc');
 assert.deepEqual(filterCatalog(items,params).map(p=>p.id),[3,4]);
 assert.deepEqual(filterCatalog(items,query('sort=price-asc')).map(p=>p.id),[2,3,4,1]);
 assert.deepEqual(filterCatalog(items,query('sort=price-desc')).map(p=>p.id),[1,3,4,2]);
 assert.deepEqual(items.map(p=>p.id),[1,2,3,4]);
});
test('MNT formatting preserves integer values and listing/seller sample flags stay independent',()=>{
 assert.equal(money(0),'0 ₮');assert.equal(money(2800000),'2,800,000 ₮');
 assert.equal(money(Number.MAX_SAFE_INTEGER),'9,007,199,254,740,991 ₮');
 assert.equal(listingLabel({isSample:1}),'Жишиг зар');
 assert.equal(listingLabel({isSample:0}),'Бүтээгдэхүүний зар');
 assert.equal(sellerLabel({isSample:0,sellerIsSample:1}),'Малчин · Загвар');
 assert.equal(sellerLabel({isSample:1,sellerIsSample:0}),'Малчин');
});
