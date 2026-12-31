import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,select,clock,link} from '../apps/media-catalog/catalog.js';
const x={title:'Ёлка',description:'A cat',source:'Reels',tags:['кот'],date:'2026-01-01',folder:'folder_17',file:'video_123',sourceId:'999',seconds:30,kind:'video',frames:4,preview:'UklGRtest'};
const y={...x,title:'Other',folder:'folder_18',date:'2026-01-03',seconds:120,source:'X'};
const check=(...items)=>validate({version:1,items});
test('search intersects terms, tags and inclusive dates',()=>{
  assert.deepEqual(select([x,y],{q:'елка КОТ',from:x.date,until:x.date}),[x]);
  assert.deepEqual(select([x,y],{source:'X',q:'999 cat'}),[y]);
  assert.equal(select([x],{q:'[abc'}).length,0);
});
test('duration boundaries, special entries and sorting',()=>{
  const z={...x,seconds:0,kind:'still'};
  assert.deepEqual(select([x,y,z],{duration:'medium'}),[x]);
  assert.deepEqual(select([x,y,z],{duration:'long'}),[y]);
  assert.deepEqual(select([x,y,z],{duration:'other'}),[z]);
  assert.deepEqual(select([x,y],{}),[y,x]);
  assert.deepEqual(select([x,y],{sort:'old'}),[x,y]);
  assert.equal(clock(4670.02),'1:17:50');
});
test('validation rejects duplicate folders, unsafe IDs and external previews',()=>{
  check(x,y);
  assert.throws(()=>check(x,x));
  for(const bad of [{file:'../../redirect'},{preview:'https://example.org'},{tags:[2]},{frames:1},{seconds:-1}])
    assert.throws(()=>check({...x,...bad}));
  check({...x,frames:0,pending:true,preview:''});
  check({...x,frames:0,kind:'record',preview:''});
  assert.equal(link(x),'https://drive.google.com/file/d/video_123/view');
  assert.equal(link(x,true),'https://drive.google.com/drive/folders/folder_17');
});
