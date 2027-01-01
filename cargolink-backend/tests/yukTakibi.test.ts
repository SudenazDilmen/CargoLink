import test from 'node:test';
import assert from 'node:assert/strict';
import { tarafKontrol, takipMesaji } from '../src/services/yukTakibi.js';

const g={id:'1',isveren:'i',tasiyici:'t',durum:'anlasma',bas:'2025-02-01',son:'2025-02-03'};
const t={id:'t',rol:'tasiyici'}, i={id:'i',rol:'isveren'};
test('yalnız görüşme tarafları erişir ve takip bildirimini taşıyıcı yapar',()=>{
  for(const kim of [i,t]) tarafKontrol(g,kim);
  for(const kim of [{...i,id:'x'},{...t,id:'x'},{...i,id:'t'},{...t,id:'i'}])
    assert.throws(()=>tarafKontrol(g,kim));
  for(const tip of ['gecikme','yukleme','yolda','teslim_bildirimi'])
    assert.throws(()=>takipMesaji(g,i,[],tip,'test'));
  assert.equal(takipMesaji(g,i,[],null,'Teslim edildi')?.takip,null);
});
test('sıra, erken bildirim ve tekrar denetlenir, gecikme aşamayı değiştirmez',()=>{
  assert.throws(()=>takipMesaji(g,t,[],'yukleme','','2025-01-31'));
  assert.throws(()=>takipMesaji(g,t,[],'yolda',''));
  assert.throws(()=>takipMesaji(g,t,['yukleme'],'teslim_bildirimi',''));
  assert.equal(takipMesaji(g,t,['yukleme'],'yukleme',''),null);
  assert.throws(()=>takipMesaji(g,t,[],'gecikme',' '));
  assert.equal(takipMesaji(g,t,['gecikme','yukleme'],'yolda','')?.takip,'yolda');
  assert.throws(()=>takipMesaji(g,t,['yukleme','yolda','teslim_bildirimi'],'gecikme','Geç'));
  assert.throws(()=>takipMesaji(g,t,[],'teslim',''));
});
test('anlaşma öncesi ve işveren onayı sonrası takip değişmez',()=>{
  for(const durum of ['acik','kapali','teslim'])
    assert.throws(()=>takipMesaji({...g,durum},t,[],'yukleme',''));
});
