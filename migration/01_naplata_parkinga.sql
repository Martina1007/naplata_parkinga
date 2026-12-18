
-- ------------------------------------------------------------------------------
-- 1. POMOĆNE FUNKCIJE
-- ------------------------------------------------------------------------------

-- Normalizacija registarske oznake: "ri-123 ab" -> "RI123AB"
create or replace function public.normaliziraj_registraciju(tekst text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(tekst, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- ------------------------------------------------------------------------------
-- 2. TABLICE
-- ------------------------------------------------------------------------------

-- Profili korisnika (povezano s auth.users; uloga: 'user' ili 'admin')
create table if not exists public.profili (
  id         uuid primary key references auth.users(id) on delete cascade,
  ime        text not null,
  uloga      text not null default 'user' check (uloga in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- Pomoćna funkcija za RLS pravila (security definer izbjegava rekurziju u RLS-u)
create or replace function public.je_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profili
    where id = auth.uid() and uloga = 'admin'
  );
$$;

-- Šifrarnik zona parkinga
create table if not exists public.zone_parkinga (
  id             bigint generated always as identity primary key,
  sifra          text not null unique,
  naziv          text not null,
  cijena_po_satu numeric(6, 2) not null check (cijena_po_satu >= 0),
  boja           text not null default '#1565c0',
  opis           text,
  aktivna        boolean not null default true
);

-- Šifrarnik načina plaćanja
create table if not exists public.nacini_placanja (
  id      bigint generated always as identity primary key,
  naziv   text not null unique,
  ikona   text not null default 'credit_card',
  aktivan boolean not null default true
);

-- Spremljena vozila / registarske tablice korisnika
create table if not exists public.moja_vozila (
  id                bigint generated always as identity primary key,
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  registracija      text not null,
  registracija_norm text not null,
  opis              text,
  created_at        timestamptz not null default now(),
  unique (user_id, registracija_norm)
);

-- Parkirne karte (glavna transakcijska tablica)
create table if not exists public.parkirne_karte (
  id                bigint generated always as identity primary key,
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  registracija      text not null,
  registracija_norm text not null,
  zona_id           bigint not null references public.zone_parkinga(id) on delete restrict,
  nacin_placanja_id bigint not null references public.nacini_placanja(id) on delete restrict,
  broj_sati         integer not null check (broj_sati between 1 and 24),
  iznos             numeric(8, 2) not null check (iznos >= 0),
  vrijeme_pocetka   timestamptz not null default now(),
  vrijeme_isteka    timestamptz not null,
  lat               double precision,
  lng               double precision
);

create index if not exists idx_parkirne_karte_reg_istek
  on public.parkirne_karte (registracija_norm, vrijeme_isteka desc);

-- Terenske kontrole (admin provjerava tablicu kamerom i sprema zapisnik + fotografiju)
create table if not exists public.kontrole (
  id                bigint generated always as identity primary key,
  admin_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  registracija_unos text not null,
  registracija_norm text not null,
  status_naplate    text not null check (status_naplate in ('placeno', 'nije_placeno')),
  karta_id          bigint references public.parkirne_karte(id) on delete set null,
  foto              text,
  lat               double precision,
  lng               double precision,
  napomena          text,
  vrijeme_kontrole  timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 3. TRIGGER ZA AUTOMATSKO KREIRANJE PROFILA PRI REGISTRACIJI
-- ------------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profili (id, ime, uloga)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'ime'), ''), split_part(new.email, '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Ako već postoje korisnici u auth.users bez profila, popuni ih odmah
insert into public.profili (id, ime, uloga)
select id, coalesce(nullif(trim(raw_user_meta_data ->> 'ime'), ''), split_part(email, '@', 1)), 'user'
from auth.users
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 4. POSLOVNA LOGIKA NA BAZI (RPC FUNKCIJE - SIGURAN IZRAČUN CIJENE I ROKA)
-- ------------------------------------------------------------------------------

-- Sigurno plaćanje parkinga: baza sama izračuna iznos i vrijeme_isteka
create or replace function public.plati_parking(
  p_registracija      text,
  p_zona_id           bigint,
  p_nacin_placanja_id bigint,
  p_broj_sati         integer,
  p_lat               double precision default null,
  p_lng               double precision default null
)
returns public.parkirne_karte
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_reg_cisto text := upper(trim(coalesce(p_registracija, '')));
  v_reg_norm text := public.normaliziraj_registraciju(p_registracija);
  v_cijena numeric(6, 2);
  v_pocetak timestamptz := now();
  v_karta public.parkirne_karte;
begin
  if v_user_id is null then
    raise exception 'Morate biti prijavljeni';
  end if;
  if length(v_reg_norm) < 3 then
    raise exception 'Neispravna registarska oznaka';
  end if;
  if p_broj_sati is null or p_broj_sati < 1 or p_broj_sati > 24 then
    raise exception 'Broj sati mora biti između 1 i 24';
  end if;

  select cijena_po_satu into v_cijena
  from public.zone_parkinga
  where id = p_zona_id and aktivna = true;

  if v_cijena is null then
    raise exception 'Odabrana zona parkinga nije dostupna';
  end if;

  if not exists (select 1 from public.nacini_placanja where id = p_nacin_placanja_id and aktivan = true) then
    raise exception 'Odabrani način plaćanja nije dostupan';
  end if;

  insert into public.parkirne_karte (
    user_id, registracija, registracija_norm, zona_id, nacin_placanja_id,
    broj_sati, iznos, vrijeme_pocetka, vrijeme_isteka, lat, lng
  )
  values (
    v_user_id,
    v_reg_cisto,
    v_reg_norm,
    p_zona_id,
    p_nacin_placanja_id,
    p_broj_sati,
    round(v_cijena * p_broj_sati, 2),
    v_pocetak,
    v_pocetak + make_interval(hours => p_broj_sati),
    p_lat,
    p_lng
  )
  returning * into v_karta;

  return v_karta;
end;
$$;

-- Produženje aktivne parkirne karte (+1h ili više)
create or replace function public.produzi_parking(
  p_karta_id     bigint,
  p_dodatni_sati integer default 1
)
returns public.parkirne_karte
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_karta public.parkirne_karte;
  v_cijena numeric(6, 2);
  v_baza_isteka timestamptz;
begin
  if v_user_id is null then
    raise exception 'Morate biti prijavljeni';
  end if;
  if p_dodatni_sati is null or p_dodatni_sati < 1 or p_dodatni_sati > 12 then
    raise exception 'Neispravan broj sati za produženje';
  end if;

  select * into v_karta
  from public.parkirne_karte
  where id = p_karta_id and user_id = v_user_id;

  if v_karta.id is null then
    raise exception 'Parkirna karta nije pronađena';
  end if;

  select cijena_po_satu into v_cijena
  from public.zone_parkinga
  where id = v_karta.zona_id;

  v_baza_isteka := greatest(v_karta.vrijeme_isteka, now());

  update public.parkirne_karte
  set broj_sati = broj_sati + p_dodatni_sati,
      iznos = round(iznos + (v_cijena * p_dodatni_sati), 2),
      vrijeme_isteka = v_baza_isteka + make_interval(hours => p_dodatni_sati)
  where id = p_karta_id
  returning * into v_karta;

  return v_karta;
end;
$$;

-- Provjera statusa naplate po registarskoj oznaci (isključivo za administratora/kontrolora)
create or replace function public.provjeri_registraciju(p_registracija text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reg_norm text := public.normaliziraj_registraciju(p_registracija);
  v_rezultat record;
begin
  if not public.je_admin() then
    raise exception 'Nemate administratorske ovlasti za kontrolu';
  end if;

  select
    k.id as karta_id,
    k.registracija,
    k.registracija_norm,
    k.vrijeme_pocetka,
    k.vrijeme_isteka,
    k.broj_sati,
    k.iznos,
    z.sifra as zona_sifra,
    z.naziv as zona_naziv,
    z.boja as zona_boja,
    p.ime as vlasnik_ime,
    greatest(0, floor(extract(epoch from (k.vrijeme_isteka - now())) / 60))::integer as preostalo_minuta
  into v_rezultat
  from public.parkirne_karte k
  join public.zone_parkinga z on z.id = k.zona_id
  left join public.profili p on p.id = k.user_id
  where k.registracija_norm = v_reg_norm
    and k.vrijeme_isteka > now()
  order by k.vrijeme_isteka desc
  limit 1;

  if v_rezultat.karta_id is not null then
    return jsonb_build_object(
      'placeno', true,
      'registracija_norm', v_reg_norm,
      'karta_id', v_rezultat.karta_id,
      'registracija', v_rezultat.registracija,
      'zona_sifra', v_rezultat.zona_sifra,
      'zona_naziv', v_rezultat.zona_naziv,
      'zona_boja', v_rezultat.zona_boja,
      'vrijeme_pocetka', v_rezultat.vrijeme_pocetka,
      'vrijeme_isteka', v_rezultat.vrijeme_isteka,
      'broj_sati', v_rezultat.broj_sati,
      'iznos', v_rezultat.iznos,
      'vlasnik_ime', v_rezultat.vlasnik_ime,
      'preostalo_minuta', v_rezultat.preostalo_minuta
    );
  end if;

  return jsonb_build_object(
    'placeno', false,
    'registracija_norm', v_reg_norm
  );
end;
$$;

-- ------------------------------------------------------------------------------
-- 5. DOZVOLE (GRANT) I ROW LEVEL SECURITY (RLS) PRAVILA
-- ------------------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.profili,
  public.zone_parkinga,
  public.nacini_placanja,
  public.moja_vozila,
  public.parkirne_karte,
  public.kontrole
to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function
  public.normaliziraj_registraciju(text),
  public.je_admin(),
  public.plati_parking(text, bigint, bigint, integer, double precision, double precision),
  public.produzi_parking(bigint, integer),
  public.provjeri_registraciju(text)
to authenticated;

-- RLS: profili
alter table public.profili enable row level security;
drop policy if exists "Profili - citanje" on public.profili;
create policy "Profili - citanje" on public.profili
  for select to authenticated
  using (auth.uid() = id or public.je_admin());

drop policy if exists "Profili - azuriranje imena" on public.profili;
create policy "Profili - azuriranje imena" on public.profili
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and uloga = (select uloga from public.profili where id = auth.uid()));

-- RLS: zone_parkinga (svi prijavljeni čitaju, samo admin mijenja)
alter table public.zone_parkinga enable row level security;
drop policy if exists "Zone - citanje" on public.zone_parkinga;
create policy "Zone - citanje" on public.zone_parkinga
  for select to authenticated using (true);

drop policy if exists "Zone - admin upravljanje" on public.zone_parkinga;
create policy "Zone - admin upravljanje" on public.zone_parkinga
  for all to authenticated
  using (public.je_admin())
  with check (public.je_admin());

-- RLS: nacini_placanja (svi prijavljeni čitaju, samo admin mijenja)
alter table public.nacini_placanja enable row level security;
drop policy if exists "Nacini placanja - citanje" on public.nacini_placanja;
create policy "Nacini placanja - citanje" on public.nacini_placanja
  for select to authenticated using (true);

drop policy if exists "Nacini placanja - admin" on public.nacini_placanja;
create policy "Nacini placanja - admin" on public.nacini_placanja
  for all to authenticated
  using (public.je_admin())
  with check (public.je_admin());

-- RLS: moja_vozila (samo vlastita vozila)
alter table public.moja_vozila enable row level security;
drop policy if exists "Vozila - vlastita" on public.moja_vozila;
create policy "Vozila - vlastita" on public.moja_vozila
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS: parkirne_karte (klijent vidi svoje, admin vidi sve)
alter table public.parkirne_karte enable row level security;
drop policy if exists "Karte - citanje" on public.parkirne_karte;
create policy "Karte - citanje" on public.parkirne_karte
  for select to authenticated
  using (auth.uid() = user_id or public.je_admin());

drop policy if exists "Karte - unos" on public.parkirne_karte;
create policy "Karte - unos" on public.parkirne_karte
  for insert to authenticated
  with check (auth.uid() = user_id);

-- RLS: kontrole (samo admin)
alter table public.kontrole enable row level security;
drop policy if exists "Kontrole - samo admin" on public.kontrole;
create policy "Kontrole - samo admin" on public.kontrole
  for all to authenticated
  using (public.je_admin())
  with check (public.je_admin());

-- ------------------------------------------------------------------------------
-- 6. SUPABASE STORAGE (SPREMNIK ZA FOTOGRAFIJE KONTROLA)
-- ------------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('kontrole', 'kontrole', true)
on conflict (id) do nothing;

drop policy if exists "Kontrole foto - upload admin" on storage.objects;
create policy "Kontrole foto - upload admin" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'kontrole'
    and public.je_admin()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Kontrole foto - brisanje admin" on storage.objects;
create policy "Kontrole foto - brisanje admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'kontrole'
    and public.je_admin()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ------------------------------------------------------------------------------
-- 7. POČETNI ŠIFRARNICI (ZONE PARKINGA I NAČINI PLAĆANJA)
-- ------------------------------------------------------------------------------

insert into public.zone_parkinga (sifra, naziv, cijena_po_satu, boja, opis, aktivna)
values
  ('Z1', 'Zona 1 – Crvena (Strogi centar)', 2.00, '#c62828', 'Korzo, Riva i uža gradska jezgra', true),
  ('Z2', 'Zona 2 – Žuta (Širi centar)',     1.20, '#ef6c00', 'Brajda, Sušak, Delta i okolne ulice', true),
  ('Z3', 'Zona 3 – Zelena (Periferija)',    0.70, '#2e7d32', 'Trsat, Krimeja, Kantrida i prigradska parkirališta', true)
on conflict (sifra) do nothing;

insert into public.nacini_placanja (naziv, ikona, aktivan)
values
  ('Bankovna kartica',     'credit_card',    true),
  ('Google / Apple Pay',   'contactless',    true),
  ('SMS naplata',          'sms',            true),
  ('Korisnički saldo',     'account_balance_wallet', true)
on conflict (naziv) do nothing;
