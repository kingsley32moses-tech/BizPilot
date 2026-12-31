const crypto=require('node:crypto');
const {pool,tx}=require('./db');
const resourceMap={
 customers:{table:'customers',fields:['name','phone','email','location','category','notes','whatsapp_opt_in'],search:['name','phone','email']},
 products:{table:'products',fields:['name','sku','kind','category','description','selling_price','cost_price','stock_quantity','low_stock_threshold','track_inventory','active','metadata'],search:['name','sku','category']},
 suppliers:{table:'suppliers',fields:['name','phone','email','address','notes'],search:['name','phone','email']},
 orders:{table:'orders',fields:['customer_id','status','payment_status','subtotal','discount','total','notes','source'],search:['status','payment_status']},
 bookings:{table:'bookings',fields:['customer_id','staff_user_id','service_name','starts_at','ends_at','status','deposit','balance','notes'],search:['service_name','status']},
 employees:{table:'employees',fields:['user_id','name','phone','position','status'],search:['name','phone','position']},
 tasks:{table:'tasks',fields:['assigned_to','title','description','due_at','status'],search:['title','status']},
 purchases:{table:'purchases',fields:['supplier_id','reference','total','status','received_at'],search:['reference','status']},
 automations:{table:'automations',fields:['name','trigger_type','config','enabled'],search:['name','trigger_type']},
 campaigns:{table:'campaigns',fields:['name','template_name','audience','scheduled_at','status'],search:['name','status']},
 conversations:{table:'conversations',fields:['customer_id','channel','external_id','status','assigned_to'],search:['channel','external_id','status']}
};
function safeFields(resource,data){const allowed=resourceMap[resource].fields;return Object.fromEntries(Object.entries(data||{}).filter(([k,v])=>allowed.includes(k)&&v!==undefined));}
async function audit(client,businessId,userId,action,entityType,entityId,details={},ip=null){await client.query('INSERT INTO audit_logs(business_id,actor_user_id,action,entity_type,entity_id,details,ip_address) VALUES($1,$2,$3,$4,$5,$6,$7)',[businessId||null,userId||null,action,entityType||null,entityId||null,details,ip||null]);}
async function createOrder(businessId,userId,input,source='website'){
 return tx(async c=>{
  const items=Array.isArray(input.items)?input.items:[];if(!items.length)throw Object.assign(new Error('Add at least one order item.'),{status:400});
  let subtotal=0, prepared=[];
  for(const item of items){const q=Number(item.quantity),price=Number(item.unit_price);if(!Number.isFinite(q)||q<=0||!Number.isFinite(price)||price<0)throw Object.assign(new Error('Invalid item quantity or price.'),{status:400});let product=null;if(item.product_id){const r=await c.query('SELECT * FROM products WHERE id=$1 AND business_id=$2 FOR UPDATE',[item.product_id,businessId]);product=r.rows[0];if(!product)throw Object.assign(new Error('Product not found.'),{status:404});if(product.track_inventory&&Number(product.stock_quantity)<q)throw Object.assign(new Error(`Insufficient stock for ${product.name}.`),{status:409});}const line=Number((q*price).toFixed(2));subtotal+=line;prepared.push({item,q,price,line,product});}
  const discount=Number(input.discount||0);if(!Number.isFinite(discount)||discount<0)throw Object.assign(new Error('Discount must be a valid non-negative amount.'),{status:400});const total=Math.max(0,Number((subtotal-discount).toFixed(2)));
  const validStatuses=['pending','confirmed','processing','ready','completed','cancelled','returned'],validPayments=['unpaid','partially_paid','paid'];if(input.status&&!validStatuses.includes(input.status))throw Object.assign(new Error('Invalid order status.'),{status:400});if(input.payment_status&&!validPayments.includes(input.payment_status))throw Object.assign(new Error('Invalid payment status.'),{status:400});const o=await c.query('INSERT INTO orders(business_id,customer_id,status,payment_status,subtotal,discount,total,notes,source,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',[businessId,input.customer_id||null,input.status||'pending',input.payment_status||'unpaid',subtotal,discount,total,input.notes||null,source,input.request_key||null]);
  for(const p of prepared){await c.query('INSERT INTO order_items(order_id,product_id,description,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)',[o.rows[0].id,p.item.product_id||null,p.item.description||p.product?.name||'Item',p.q,p.price,p.line]);}
  if(input.deduct_stock===true){const required=new Map();for(const p of prepared){if(p.product?.track_inventory){const current=required.get(p.product.id)||{product:p.product,quantity:0};current.quantity+=p.q;required.set(p.product.id,current);}}for(const {product,quantity} of required.values()){if(Number(product.stock_quantity)<quantity)throw Object.assign(new Error(`Insufficient stock for ${product.name}.`),{status:409});await c.query('UPDATE products SET stock_quantity=stock_quantity-$1,updated_at=now() WHERE id=$2 AND business_id=$3',[quantity,product.id,businessId]);await c.query('INSERT INTO inventory_movements(business_id,product_id,order_id,movement_type,quantity,note) VALUES($1,$2,$3,$4,$5,$6)',[businessId,product.id,o.rows[0].id,'sale',-quantity,'Order stock deduction']);}}
  await audit(c,businessId,userId,'order.created','order',o.rows[0].id,{source,total});return o.rows[0];
 });
}
async function recordTransaction(businessId,userId,input){return tx(async c=>{const amount=Number(input.amount);if(!['income','expense','payment','refund'].includes(input.type||'payment'))throw Object.assign(new Error('Invalid transaction type.'),{status:400});if(!Number.isFinite(amount)||amount<=0)throw Object.assign(new Error('Amount must be greater than zero.'),{status:400});if(input.order_id){const o=await c.query('SELECT id FROM orders WHERE id=$1 AND business_id=$2',[input.order_id,businessId]);if(!o.rowCount)throw Object.assign(new Error('Order not found.'),{status:404});}
const r=await c.query('INSERT INTO financial_transactions(business_id,customer_id,order_id,type,amount,method,reference,description,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[businessId,input.customer_id||null,input.order_id||null,input.type||'payment',amount,input.method||null,input.reference||null,input.description||null,userId]);
if(input.order_id&&(input.type||'payment')==='payment'){const sums=await c.query("SELECT COALESCE(SUM(amount),0) received FROM financial_transactions WHERE order_id=$1 AND type IN ('payment','income')",[input.order_id]);const ord=await c.query('SELECT total FROM orders WHERE id=$1',[input.order_id]);const received=Number(sums.rows[0].received);await c.query('UPDATE orders SET payment_status=$1 WHERE id=$2',[received>=Number(ord.rows[0].total)?'paid':received>0?'partially_paid':'unpaid',input.order_id]);}
await audit(c,businessId,userId,'finance.transaction_created','financial_transaction',r.rows[0].id,{amount,type:input.type||'payment'});return r.rows[0];});}
async function dashboard(businessId){const q=async(sql,args=[businessId])=>(await pool.query(sql,args)).rows[0];const [today,week,month,expenses,orders,customers,low,bookings,received,outstanding]=await Promise.all([
q("SELECT COALESCE(SUM(amount),0) amount FROM financial_transactions WHERE business_id=$1 AND type IN ('payment','income') AND received_at::date=CURRENT_DATE"),
q("SELECT COALESCE(SUM(amount),0) amount FROM financial_transactions WHERE business_id=$1 AND type IN ('payment','income') AND received_at>=date_trunc('week',now())"),
q("SELECT COALESCE(SUM(amount),0) amount FROM financial_transactions WHERE business_id=$1 AND type IN ('payment','income') AND received_at>=date_trunc('month',now())"),
q("SELECT COALESCE(SUM(amount),0) amount FROM financial_transactions WHERE business_id=$1 AND type='expense' AND received_at>=date_trunc('month',now())"),
q("SELECT COUNT(*) total,COUNT(*) FILTER(WHERE status NOT IN ('completed','cancelled','returned')) pending FROM orders WHERE business_id=$1"),
q('SELECT COUNT(*) total FROM customers WHERE business_id=$1 AND archived_at IS NULL'),
q('SELECT COUNT(*) total FROM products WHERE business_id=$1 AND active=true AND track_inventory=true AND stock_quantity<=low_stock_threshold'),
q("SELECT COUNT(*) total FROM bookings WHERE business_id=$1 AND starts_at>=now() AND starts_at<now()+interval '7 days' AND status NOT IN ('cancelled','missed')"),
q("SELECT COALESCE(SUM(amount),0) amount FROM financial_transactions WHERE business_id=$1 AND type IN ('payment','income')"),
q("SELECT COALESCE(SUM(o.total-COALESCE((SELECT SUM(f.amount) FROM financial_transactions f WHERE f.business_id=o.business_id AND f.order_id=o.id AND f.type IN ('payment','income')),0)),0) amount FROM orders o WHERE o.business_id=$1 AND o.payment_status<>'paid'")
]);return {todaySales:Number(today.amount),weeklySales:Number(week.amount),monthlySales:Number(month.amount),monthlyExpenses:Number(expenses.amount),estimatedMonthlyProfit:Number(month.amount)-Number(expenses.amount),orders:Number(orders.total),pendingOrders:Number(orders.pending),customers:Number(customers.total),lowStock:Number(low.total),upcomingBookings:Number(bookings.total),totalReceived:Number(received.amount),outstanding:Number(outstanding.amount)};}
function makeToken(){return crypto.randomBytes(32).toString('hex')}
module.exports={resourceMap,safeFields,audit,createOrder,recordTransaction,dashboard,makeToken};
