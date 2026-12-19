import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createServer, minor} from './server.js';
const listen = server => new Promise(resolve => server.listen(0,'127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
test('exact minor units', () => {
 assert.equal(minor('123456789012345678.12','NGN'),'12345678901234567812');
 assert.equal(minor('0.00000001','USDT'),'1');
 for (const value of ['0','-1','1e3','1.001']) assert.throws(() => minor(value,'NGN'));
});
test('fixed routes, credentials, payloads, errors and timeout lookup', async t => {
 let received, stall = false;
 const upstream = http.createServer(async (req,res) => {
  let body=''; for await(const chunk of req) body+=chunk;
  received={url:req.url,headers:req.headers,body:body ? JSON.parse(body):null};
  if(stall && req.method==='POST') return;
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify({data:{status:'pending', echoed:'secret-test'}}));
 });
 const upstreamUrl=await listen(upstream);
 const server=createServer({apiUrl:upstreamUrl,apiKey:'secret-test',provider:'quidax'},100);
 const url=await listen(server);
 t.after(() => {server.closeAllConnections();server.close();upstream.closeAllConnections();upstream.close();});
 const post = (path, body, origin=url) => fetch(url+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await fetch(url+'/config.js')).status,404);
 assert.equal((await post('/api/verify',{},'http://evil.example')).status,403);
 await post('/api/verify',{bank_id:'ng.opay',account_number:'1234567890'});
 assert.equal(received.body.provider,'quidax'); assert.equal(received.url,'/v1/verify/account');
 const body={currency:'USDT',amount:'1.00000001',address:'wallet123',network:'trc20',reference:'demo_12345678',key:'12345678-1234-1234-1234-123456789012'};
 const response=await post('/api/payout',body);
 assert.ok(!(await response.text()).includes('secret-test'));
 assert.equal(received.body.amount,'100000001');assert.equal(received.body.destination.type,'crypto_wallet');assert.equal(received.headers.authorization,'Bearer secret-test');assert.equal(received.headers['idempotency-key'],body.key);
 assert.equal((await post('/api/payout',{...body,amount:'-1'})).status,400);
 stall=true;assert.equal((await post('/api/payout',body)).status,502);
 await fetch(url+'/api/status?reference=demo_12345678'); assert.equal(received.url,'/v1/transactions/ref/demo_12345678');
});
