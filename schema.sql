-- Run once in a NEW Supabase project (SQL Editor).
create table products(id bigint generated always as identity primary key, owner uuid not null default auth.uid(), name text not null, category text not null, brand text default '', unit text not null, price numeric not null check(price>=0), min_stock int not null check(min_stock>=0), active boolean not null default true);
create table suppliers(id bigint generated always as identity primary key, owner uuid not null default auth.uid(), name text not null, phone text);
create table batches(id bigint generated always as identity primary key, owner uuid not null, product_id bigint not null references products, supplier_id bigint references suppliers, batch_no text not null, expiry date, cost numeric not null check(cost>=0), bought int not null check(bought>0), qty int not null check(qty>=0), bought_on date not null);
create table movements(id bigint generated always as identity primary key, owner uuid not null, batch_id bigint not null references batches, kind text not null, qty int not null check(qty>0), amount numeric not null default 0, at timestamptz not null default now());

alter table products enable row level security;
alter table suppliers enable row level security;
alter table batches enable row level security;
alter table movements enable row level security;
create policy own on products for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy own on suppliers for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy own_read on batches for select to authenticated using(owner=auth.uid());
create policy own_read on movements for select to authenticated using(owner=auth.uid());

create function add_purchase(p_product bigint,p_supplier bigint,p_batch text,p_expiry date,p_qty int,p_cost numeric) returns void language plpgsql security definer set search_path=public as $$
declare d date := (now() at time zone 'Asia/Kolkata')::date;
begin
 if not exists(select 1 from products where id=p_product and owner=auth.uid() and active) then raise exception 'Product not found'; end if;
 if p_supplier is not null and not exists(select 1 from suppliers where id=p_supplier and owner=auth.uid()) then raise exception 'Supplier not found'; end if;
 if p_expiry < d then raise exception 'This batch is already expired'; end if;
 insert into batches(owner,product_id,supplier_id,batch_no,expiry,cost,bought,qty,bought_on) values(auth.uid(),p_product,p_supplier,p_batch,p_expiry,p_cost,p_qty,p_qty,d);
end $$;

create function sell(p_product bigint,p_qty int) returns void language plpgsql security definer set search_path=public as $$
declare b record; need int := p_qty; take int; v_price numeric;
begin
 if p_qty is null or p_qty<=0 then raise exception 'Quantity must be above zero'; end if;
 select price into v_price from products where id=p_product and owner=auth.uid() and active;
 if not found then raise exception 'Product not found'; end if;
 for b in select * from batches where product_id=p_product and owner=auth.uid() and qty>0 and (expiry is null or expiry>=(now() at time zone 'Asia/Kolkata')::date) order by expiry nulls last,id for update loop
  take := least(need,b.qty);
  update batches set qty=qty-take where id=b.id;
  insert into movements(owner,batch_id,kind,qty,amount) values(auth.uid(),b.id,'sale',take,take*v_price);
  need := need-take;
  exit when need=0;
 end loop;
 if need>0 then raise exception 'Not enough unexpired stock'; end if;
end $$;

create function remove_stock(p_batch bigint,p_qty int,p_reason text) returns void language plpgsql security definer set search_path=public as $$
begin
 if p_qty is null or p_qty<=0 or p_reason is null then raise exception 'Enter quantity and reason'; end if;
 update batches set qty=qty-p_qty where id=p_batch and owner=auth.uid() and qty>=p_qty;
 if not found then raise exception 'Not enough stock in this batch'; end if;
 insert into movements(owner,batch_id,kind,qty) values(auth.uid(),p_batch,p_reason,p_qty);
end $$;

revoke execute on function add_purchase,sell,remove_stock from public,anon;
grant execute on function add_purchase,sell,remove_stock to authenticated;

-- Table access for logged-in users (row level security still limits rows)
grant usage on schema public to authenticated;
grant select,insert,update on products,suppliers to authenticated;
grant select on batches,movements to authenticated;
