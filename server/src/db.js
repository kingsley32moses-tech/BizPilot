const {Pool}=require('pg');
if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Configure the Supabase PostgreSQL connection string in Render.');
const useSsl=process.env.DATABASE_SSL!=='false';
const pool=new Pool({
  connectionString:process.env.DATABASE_URL,
  // Supabase Session Pooler is the recommended IPv4-compatible option for a
  // persistent Render web service. Keep TLS enabled for hosted databases.
  ssl:useSsl?{rejectUnauthorized:false}:false,
  max:Number(process.env.DB_POOL_MAX||5),
  idleTimeoutMillis:30000,
  connectionTimeoutMillis:10000,
  keepAlive:true
});
pool.on('error',e=>console.error('Unexpected PostgreSQL pool error',e));
async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const out=await fn(c);await c.query('COMMIT');return out}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
module.exports={pool,tx};
