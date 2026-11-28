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

-- Create or update a restaurant and replace its menu in one transaction. Returns the restaurant id.
create function save_restaurant(p_restaurant jsonb, p_items jsonb) returns uuid
language plpgsql security invoker as $$
declare
  v_id uuid;
  v_tags text[] := coalesce(array(select jsonb_array_elements_text(p_restaurant->'cuisine_tags')), '{}');
  v_hours jsonb := nullif(p_restaurant->'opening_hours', 'null'::jsonb);
begin
  if p_restaurant ? 'id' then
    v_id := (p_restaurant->>'id')::uuid;
    update restaurants set
      google_place_id = p_restaurant->>'google_place_id', name = p_restaurant->>'name',
      lat = (p_restaurant->>'lat')::double precision, lng = (p_restaurant->>'lng')::double precision,
      address = coalesce(p_restaurant->>'address', ''), area = coalesce(p_restaurant->>'area', 'Other'),
      opening_hours = v_hours, google_rating = (p_restaurant->>'google_rating')::numeric,
      summary = coalesce(p_restaurant->>'summary', ''), cuisine_tags = v_tags,
      halal = coalesce(p_restaurant->>'halal', 'unknown')
    where id = v_id;
    if not found then raise exception 'Restaurant % not found', v_id; end if;
  else
    insert into restaurants (google_place_id, name, lat, lng, address, area, opening_hours, google_rating, summary, cuisine_tags, halal)
    values (
      p_restaurant->>'google_place_id', p_restaurant->>'name',
      (p_restaurant->>'lat')::double precision, (p_restaurant->>'lng')::double precision,
      coalesce(p_restaurant->>'address', ''), coalesce(p_restaurant->>'area', 'Other'),
      v_hours, (p_restaurant->>'google_rating')::numeric,
      coalesce(p_restaurant->>'summary', ''), v_tags, coalesce(p_restaurant->>'halal', 'unknown')
    )
    returning id into v_id;
  end if;
  perform replace_menu(v_id, p_items);
  return v_id;
end
$$;
