import {Client} from 'pg';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {afterAll,afterEach,beforeAll,it,expect} from 'vitest';
const clients:Client[]=[];let owner:Client;let a:Client;let b:Client;let publicClient:Client;
const token=randomBytes(32),csrf=randomBytes(32);
async function connect(user:string,password:string){
 const c=new Client({host:'127.0.0.1',port:15432,database:'v2_local_operations',user,password,connectionTimeoutMillis:3000,query_timeout:8000,
 options:'-c statement_timeout=5000 -c lock_timeout=3000 -c idle_in_transaction_session_timeout=10000'});clients.push(c);c.on('error',()=>{});await c.connect();
 const r=(await c.query("SELECT current_setting('cluster_name') AS cluster,current_user AS role,current_database() AS db")).rows[0];
 if(r.cluster!=='v2-disposable-native'||r.role!==user||r.db!=='v2_local_operations')throw new Error('Disposable fixture mismatch');return c;
}
beforeAll(async()=>{
 owner=await connect('v2_local_owner',(await readFile('.artifacts/native-pg/bootstrap-password','utf8')).trim());
 if((await owner.query("SELECT 1 FROM pg_tables WHERE schemaname='v2' AND tablename='media_storage_config'")).rows.length)throw new Error('Media extension already installed; do not adopt');
 const sql=await readFile('supabase/drafts/v2-media-operations.sql','utf8');expect(sql.trimEnd().endsWith('ROLLBACK;')).toBe(true);
 await owner.query(sql.replace(/ROLLBACK;\s*$/,'COMMIT;'));
 await owner.query("INSERT INTO v2.media_storage_config(bucket_name,enabled) VALUES('v2-media',true)");
 const admin=(await owner.query('SELECT id FROM v2.designated_admin WHERE active AND singleton=1')).rows[0];
 if(!admin)throw new Error('Expected owned active synthetic admin');
 await owner.query(`WITH stamp AS MATERIALIZED(SELECT clock_timestamp() AS at)
 INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,created_at,last_seen_at,idle_expires_at,absolute_expires_at)
 SELECT $1,id,auth_epoch,$2,decode('aa','hex'),'native-media',stamp.at,stamp.at,stamp.at+interval '30 minutes',stamp.at+interval '8 hours' FROM v2.designated_admin CROSS JOIN stamp WHERE singleton=1`,[token,csrf]);
 const adminPassword=randomBytes(32).toString('hex'),publicPassword=randomBytes(32).toString('hex');
 for(const [role,password] of [['v2_admin_runtime',adminPassword],['v2_public_runtime',publicPassword]]){
   const flags=(await owner.query("SELECT rolsuper,rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=$1",[role])).rows[0];
   if(!flags||Object.values(flags).some(Boolean))throw new Error('Unsafe fixture role');
   await owner.query((await owner.query("SELECT format('ALTER ROLE %I LOGIN PASSWORD %L',$1::text,$2::text) AS sql",[role,password])).rows[0].sql);
 }
 a=await connect('v2_admin_runtime',adminPassword);b=await connect('v2_admin_runtime',adminPassword);publicClient=await connect('v2_public_runtime',publicPassword);
 expect(new Set((await Promise.all([owner,a,b,publicClient].map(c=>c.query('SELECT pg_backend_pid() AS pid')))).map(r=>r.rows[0].pid)).size).toBe(4);
 console.info('Native media SQL SHA256',createHash('sha256').update(sql).digest('hex'));
});
afterEach(async()=>{await Promise.allSettled(clients.map(c=>c.query('ROLLBACK')));});
afterAll(async()=>{await Promise.allSettled(clients.map(c=>c.end()));});
async function operation(c:Client,name:string,args:unknown[]){
 if(!['init_media','finalize_media','create_content','publish_content','transition_content','save_content','media_is_public'].includes(name))throw new Error('Operation not allowlisted');
 return(await c.query(`SELECT v2.${name}(${args.map((_,i)=>`$${i+1}`).join(',')}) AS value`,args)).rows[0].value;
}
const draft=(image:string)=>({title:'Nội dung thử',slug:`s-${randomUUID()}`,summary:'Minh họa',description:'Kiểm thử cơ khí',category:'Cơ khí',image,scope:[],sections:[],faqs:[]});
async function media(){const m=await operation(a,'init_media',[token,csrf,'image/png']);return {...m,facts:{id:m.id,version:1,bucket:m.bucket,objectKey:m.objectKey,sourceMime:'image/png',sourceBytes:100,sourceWidth:10,sourceHeight:10,normalizedBytes:80,normalizedWidth:10,normalizedHeight:10,sha256:'ab'.repeat(32)}};}
async function lockWait(c:Client,pid:number){
 const until=Date.now()+2000;while(Date.now()<until){if((await c.query("SELECT 1 FROM pg_stat_activity WHERE pid=$1 AND wait_event_type='Lock'",[pid])).rows.length)return;await new Promise(r=>setTimeout(r,10));}
 throw new Error('Lock wait not observed');
}
const outcome=<T>(p:Promise<T>)=>p.then(value=>({value,error:undefined}),error=>({value:undefined,error:{code:error.code}}));
it('C12: publish waiting behind finalize sees only the committed ready object',async()=>{
 const m=await media();const content=await operation(a,'create_content',[token,csrf,'service',draft(`/api/media/${m.id}`)]);
 await a.query('BEGIN');await operation(a,'finalize_media',[token,csrf,m.facts]);
 const pid=(await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
 const published=outcome(operation(b,'publish_content',[token,csrf,content.id,1]));
 try{await lockWait(owner,pid);}finally{await a.query('COMMIT');}
 expect(await published).toMatchObject({value:{visibility:'published',published:{revision:1}}});
 expect(await operation(publicClient,'media_is_public',[m.id])).toBe(true);
});
it('C12: hide commit blocks every subsequent media eligibility request; restore stays private',async()=>{
 const m=await media();await operation(a,'finalize_media',[token,csrf,m.facts]);
 const content=await operation(a,'create_content',[token,csrf,'project',draft(`/api/media/${m.id}`)]);
 await operation(a,'publish_content',[token,csrf,content.id,1]);
 await a.query('BEGIN');await operation(a,'transition_content',[token,csrf,content.id,2,'hide']);
 expect(await operation(publicClient,'media_is_public',[m.id])).toBe(true);
 await a.query('COMMIT');expect(await operation(publicClient,'media_is_public',[m.id])).toBe(false);
 await operation(a,'transition_content',[token,csrf,content.id,3,'trash']);await operation(a,'transition_content',[token,csrf,content.id,4,'restore']);
 expect(await operation(publicClient,'media_is_public',[m.id])).toBe(false);
});
it('C12: an unready object fails publication without changing the version and can publish only after finalize',async()=>{
 const m=await media();const content=await operation(a,'create_content',[token,csrf,'service',draft(`/api/media/${m.id}`)]);
 expect(await outcome(operation(a,'publish_content',[token,csrf,content.id,1]))).toMatchObject({error:{code:'55000'}});
 await operation(a,'finalize_media',[token,csrf,m.facts]);
 expect(await operation(a,'publish_content',[token,csrf,content.id,1])).toMatchObject({version:2});
});
it('C13: a real deadlock aborts one whole transaction and both runtime connections remain usable after rollback',async()=>{
 const first=await operation(a,'create_content',[token,csrf,'service',draft('/images/workshop.jpg')]);
 const second=await operation(a,'create_content',[token,csrf,'service',draft('/images/workshop.jpg')]);
 await a.query('BEGIN');await b.query('BEGIN');
 await operation(a,'save_content',[token,csrf,first.id,1,{...first.draft,title:'A1'}]);
 await operation(b,'save_content',[token,csrf,second.id,1,{...second.draft,title:'B1'}]);
 const update=async(c:Client,id:string,value:unknown)=>{
   try{const result=await operation(c,'save_content',[token,csrf,id,1,value]);await c.query('COMMIT');return {value:result};}
   catch(error){await c.query('ROLLBACK');return {error:{code:(error as {code:string}).code}};}
 };
 const results=await Promise.all([update(a,second.id,{...second.draft,title:'A2'}),update(b,first.id,{...first.draft,title:'B2'})]);
 expect(results.filter(r=>'error' in r&&r.error?.code==='40P01')).toHaveLength(1);
 expect(results.filter(r=>'value' in r)).toHaveLength(1);
 expect((await a.query('SELECT 1 AS ok')).rows[0].ok).toBe(1);expect((await b.query('SELECT 1 AS ok')).rows[0].ok).toBe(1);
 const docs=(await owner.query('SELECT title FROM v2.content_drafts WHERE content_id=ANY($1::uuid[]) ORDER BY title',[[first.id,second.id]])).rows.map(r=>r.title);
 expect([['A1','A2'],['B1','B2']]).toContainEqual(docs);
});
