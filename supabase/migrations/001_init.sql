-- Makan Mana schema. Run once in the Supabase SQL editor.

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  google_place_id text unique,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  address text not null default '',
  area text not null default 'Other',
  opening_hours jsonb,
  google_rating numeric(2,1),
  summary text not null default '',
  cuisine_tags text[] not null default '{}',
  halal text not null default 'unknown' check (halal in ('yes', 'no', 'unknown')),
  menu_checked_at timestamptz,
  created_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now()
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  section text not null default '',
  name text not null,
  price_rm numeric(6,2) not null check (price_rm > 0),
  tags text[] not null default '{}',
  position int not null default 0
);
create index menu_items_restaurant on menu_items (restaurant_id, position);

create table profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  budget_rm numeric(6,2) not null default 15,
  max_distance_km numeric(5,1) not null default 5,
  disliked_tags text[] not null default '{}'
);

create table events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  type text not null check (type in ('visit', 'skip')),
  created_at timestamptz not null default now()
);
create index events_user_time on events (user_id, created_at desc);

alter table restaurants enable row level security;
alter table menu_items enable row level security;
alter table profiles enable row level security;
alter table events enable row level security;

-- The catalog is shared: any signed-in user can read and edit it.
create policy "catalog read" on restaurants for select to authenticated using (true);
create policy "catalog insert" on restaurants for insert to authenticated with check (true);
create policy "catalog update" on restaurants for update to authenticated using (true);
create policy "menu read" on menu_items for select to authenticated using (true);
create policy "menu insert" on menu_items for insert to authenticated with check (true);
create policy "menu update" on menu_items for update to authenticated using (true);
create policy "menu delete" on menu_items for delete to authenticated using (true);

-- Profiles and events are private to each user.
create policy "own profile" on profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own events" on events for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Replace a restaurant's whole menu in one transaction.
create function replace_menu(p_restaurant_id uuid, p_items jsonb) returns void
language sql security invoker as $$
  delete from menu_items where restaurant_id = p_restaurant_id;
  insert into menu_items (restaurant_id, section, name, price_rm, tags, position)
  select p_restaurant_id, coalesce(i->>'section', ''), i->>'name', (i->>'price_rm')::numeric,
         coalesce(array(select jsonb_array_elements_text(i->'tags')), '{}'), ord::int
  from jsonb_array_elements(p_items) with ordinality as t(i, ord);
  update restaurants set menu_checked_at = now() where id = p_restaurant_id;
$$;
