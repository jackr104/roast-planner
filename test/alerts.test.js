// Needs: npx wrangler dev --port 8787 --var TEST_HOST:127.0.0.1   and   npm i http_ece
const http=require('http'),crypto=require('crypto'),ece=require('http_ece');
const ua=crypto.createECDH('prime256v1');ua.generateKeys();const auth=crypto.randomBytes(16);const got=[];
http.createServer((q,r)=>{const c=[];q.on('data',d=>c.push(d));q.on('end',()=>{const t=ece.decrypt(Buffer.concat(c),{version:'aes128gcm',privateKey:ua,authSecret:auth});
 const [,jwt,k]=q.headers.authorization.match(/t=(\S+), k=(\S+)/),[h,p,s]=jwt.split('.'),pub=Buffer.from(k,'base64url');
 const key=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:pub.subarray(1,33).toString('base64url'),y:pub.subarray(33).toString('base64url')}});
 const ok=crypto.verify('sha256',Buffer.from(h+'.'+p),{key,dsaEncoding:'ieee-p1363'},Buffer.from(s,'base64url'));
 got.push({t:Date.now(),n:JSON.parse(t).notification,ok,p:JSON.parse(Buffer.from(p,'base64url'))});r.writeHead(201).end()})}).listen(9911);
(async()=>{const B='http://127.0.0.1:8787',id='ab'.repeat(18),j=r=>r.json(),st=async p=>(await fetch(B+p)).status;
 console.log('page',await st('/'),'engine',await st('/engine.js'),'| hidden:',await st('/worker/index.js'),await st('/.git/config'),await st('/wrangler.jsonc'));
 const k1=(await j(await fetch(B+'/api/key'))).key,k2=(await j(await fetch(B+'/api/key'))).key;console.log('key stable',k1===k2,k1.length);
 const put=b=>fetch(B+'/api/jobs/'+id,{method:'PUT',body:JSON.stringify(b)});
 const sub={endpoint:'http://127.0.0.1:9911/x',keys:{p256dh:ua.getPublicKey('base64url'),auth:auth.toString('base64url')}},url='https://roast.example/';
 console.log('evil host',(await put({sub:{...sub,endpoint:'https://evil.com/'},jobs:[],url})).status,'garbage',(await put({})).status);
 const n=Date.now();await put({sub,url,jobs:[{at:n+2000,title:'OLD PLAN'}]});
 console.log(await j(await put({sub,url,jobs:[{at:n+3000,title:'Turkey out to rest',body:'75°C – “clear juices”',tag:'a'},{at:n+5500,title:'Two'},{at:n+5600,title:'Three'},{at:n+9000,title:'CANCELLED'}]})));
 await new Promise(f=>setTimeout(f,7000));console.log('stop',(await fetch(B+'/api/jobs/'+id,{method:'DELETE'})).status);await new Promise(f=>setTimeout(f,4000));
 got.forEach(g=>console.log('+'+(g.t-n)+'ms',g.n.title,'|',g.n.body,'| signed',g.ok,g.p.aud,g.p.sub));process.exit()})();
