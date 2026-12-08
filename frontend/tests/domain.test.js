import test from 'node:test';
import assert from 'node:assert/strict';
import {sell,status,alerts,total} from '../src/domain.js';
const product={id:'p',shop:'s',name:'Milk',qty:10,min:5,price:20,tax:5};
test('sale deducts stock and creates alert',()=>{const result=sell({products:[product],sales:[]},[{id:'p',qty:6}],'s','Cash');assert.equal(result.products[0].qty,4);assert.equal(result.sales[0].total,126);assert.equal(alerts(result.products).length,1);});
test('overselling and cross-shop sales rejected',()=>{assert.throws(()=>sell({products:[product],sales:[]},[{id:'p',qty:11}],'s','Cash'));assert.throws(()=>sell({products:[product],sales:[]},[{id:'p',qty:1}],'other','Cash'));});
test('zero stock status',()=>assert.equal(status({...product,qty:0}),'Out of stock'));
