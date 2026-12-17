-- =====================================================================
-- Orizonbel : structure de la base de données
-- Toutes les tables vivent dans le schéma "public" et ont la sécurité
-- par ligne (RLS) activée. Les règles d'accès sont dans le fichier
-- 20261216000200_security.sql.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Personnes
-- ---------------------------------------------------------------------

-- Fonctions (Patron, Secrétaire, Ouvrier, Prestataire) et leurs préfixes.
-- "role" décide des droits : 'admin' = pleins pouvoirs, 'worker' = travailleur.
create table public.functions (
  id          uuid primary key default gen_random_uuid(),
  label       text not null unique,
  prefix      text not null unique check (prefix ~ '^[A-Z]{2,5}$'),
  role        text not null check (role in ('admin', 'worker')),
  next_number integer not null default 1,
  created_at  timestamptz not null default now()
);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  function_id uuid not null references public.functions (id),
  role        text not null check (role in ('admin', 'worker')),
  code        text not null unique,
  photo_path  text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.activity_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  actor_code  text,
  action      text not null,
  entity      text not null,
  entity_id   text,
  details     jsonb,
  at          timestamptz not null default now()
);

create table public.settings (
  key   text primary key,
  value jsonb not null
);

-- ---------------------------------------------------------------------
-- CRM
-- ---------------------------------------------------------------------

create table public.clients (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  kind            text not null default 'particulier' check (kind in ('particulier', 'entreprise')),
  notes           text,
  prospect_stage  text check (prospect_stage in ('nouveau', 'devis_envoye', 'accepte', 'refuse')),
  follow_up_on    date,
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now()
);

-- Coordonnées : JAMAIS lisibles par un travailleur.
create table public.client_contacts (
  client_id  uuid primary key references public.clients (id) on delete cascade,
  phone      text,
  phone2     text,
  email      text
);

create table public.client_sites (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  label       text,
  address     text not null,
  access_info text,
  created_at  timestamptz not null default now()
);

create table public.call_notes (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  body        text not null,
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Plannings et interventions
-- ---------------------------------------------------------------------

create table public.plannings (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  color      text not null default '#2e7d32',
  sort       integer not null default 0,
  archived   boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.quotes (
  id              uuid primary key default gen_random_uuid(),
  number          text not null unique,
  client_id       uuid not null references public.clients (id),
  site_id         uuid references public.client_sites (id),
  status          text not null default 'brouillon' check (status in ('brouillon', 'envoye', 'accepte', 'refuse')),
  title           text not null,
  work_type       text,
  description     text,
  address         text,
  access_info     text,
  particularities text,
  conditions      text,
  valid_until     date,
  default_vat     numeric(5,2) not null default 21,
  follow_up_on    date,
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now(),
  sent_at         timestamptz,
  decided_at      timestamptz
);

-- Prix : JAMAIS lisibles par un travailleur.
create table public.quote_lines (
  id              uuid primary key default gen_random_uuid(),
  quote_id        uuid not null references public.quotes (id) on delete cascade,
  label           text not null,
  quantity        numeric(10,2) not null default 1,
  unit            text,
  unit_price_htva numeric(12,2) not null default 0,
  vat_rate        numeric(5,2) not null default 21,
  sort            integer not null default 0
);

create table public.interventions (
  id            uuid primary key default gen_random_uuid(),
  planning_id   uuid not null references public.plannings (id),
  client_id     uuid references public.clients (id),
  site_id       uuid references public.client_sites (id),
  quote_id      uuid references public.quotes (id),
  title         text not null,
  work_type     text,
  address       text not null,
  access_info   text,
  description   text,
  instructions  text,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  status        text not null default 'prevu' check (status in ('prevu', 'en_cours', 'termine', 'annule')),
  created_by    uuid references public.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index on public.interventions (starts_at);
create index on public.interventions (planning_id, starts_at);

-- Données de l'intervention réservées aux pleins pouvoirs
-- (téléphone et e-mail de contact sur place, notes internes, prix convenu).
create table public.intervention_private (
  intervention_id uuid primary key references public.interventions (id) on delete cascade,
  contact_phone   text,
  contact_email   text,
  price_note      text,
  internal_notes  text
);

create table public.assignments (
  intervention_id uuid not null references public.interventions (id) on delete cascade,
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  is_lead         boolean not null default false,
  assigned_at     timestamptz not null default now(),
  seen_at         timestamptz,
  sheet_opened_at timestamptz,
  primary key (intervention_id, profile_id)
);
create index on public.assignments (profile_id);

create table public.equipment_items (
  id              uuid primary key default gen_random_uuid(),
  quote_id        uuid references public.quotes (id) on delete cascade,
  intervention_id uuid references public.interventions (id) on delete cascade,
  label           text not null,
  sort            integer not null default 0,
  check (quote_id is not null or intervention_id is not null)
);

create table public.equipment_checks (
  equipment_item_id uuid not null references public.equipment_items (id) on delete cascade,
  profile_id        uuid not null references public.profiles (id) on delete cascade,
  checked_at        timestamptz not null default now(),
  primary key (equipment_item_id, profile_id)
);

create table public.attachments (
  id              uuid primary key default gen_random_uuid(),
  intervention_id uuid references public.interventions (id) on delete cascade,
  quote_id        uuid references public.quotes (id) on delete cascade,
  client_id       uuid references public.clients (id) on delete cascade,
  storage_path    text not null unique,
  filename        text not null,
  mime_type       text,
  visibility      text not null default 'internal' check (visibility in ('internal', 'team')),
  uploaded_by     uuid references public.profiles (id),
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Demandes clients (remontées terrain)
-- ---------------------------------------------------------------------

create table public.client_requests (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients (id) on delete cascade,
  intervention_id uuid references public.interventions (id) on delete set null,
  body            text not null,
  photo_path      text,
  status          text not null default 'nouvelle' check (status in ('nouvelle', 'traitee', 'planifiee')),
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Tickets de frais
-- ---------------------------------------------------------------------

create table public.expenses (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null references public.profiles (id),
  amount          numeric(10,2) not null check (amount > 0),
  spent_on        date not null,
  category        text not null check (category in ('essence', 'materiel', 'decharge', 'parking', 'autre')),
  paid_with       text not null check (paid_with in ('perso', 'societe')),
  intervention_id uuid references public.interventions (id) on delete set null,
  photo_path      text,
  note            text,
  status          text not null default 'a_valider' check (status in ('a_valider', 'valide', 'refuse', 'rembourse')),
  refusal_reason  text,
  decided_by      uuid references public.profiles (id),
  decided_at      timestamptz,
  reimbursed_at   timestamptz,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Comptes
-- ---------------------------------------------------------------------

create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  quote_id        uuid references public.quotes (id) on delete set null,
  intervention_id uuid references public.interventions (id) on delete set null,
  client_id       uuid not null references public.clients (id),
  kind            text not null check (kind in ('acompte', 'solde', 'autre')),
  amount          numeric(12,2) not null,
  paid_on         date not null,
  method          text not null check (method in ('virement', 'cash', 'bancontact', 'autre')),
  received_by     uuid references public.profiles (id),
  note            text,
  created_at      timestamptz not null default now()
);

create table public.payment_reminders (
  id          uuid primary key default gen_random_uuid(),
  quote_id    uuid not null references public.quotes (id) on delete cascade,
  remind_on   date not null,
  note        text,
  done        boolean not null default false,
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

create table public.notifications (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  intervention_id uuid references public.interventions (id) on delete cascade,
  kind            text not null,
  title           text not null,
  body            text not null,
  url             text,
  created_at      timestamptz not null default now(),
  read_at         timestamptz
);

-- ---------------------------------------------------------------------
-- Assistant IA
-- ---------------------------------------------------------------------

create table public.ai_drafts (
  id              uuid primary key default gen_random_uuid(),
  storage_path    text not null,
  filename        text not null,
  mime_type       text not null,
  status          text not null default 'en_cours' check (status in ('en_cours', 'pret', 'erreur', 'valide')),
  extracted       jsonb,
  error           text,
  intervention_id uuid references public.interventions (id) on delete set null,
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now()
);
-- =====================================================================
-- Orizonbel : règles d'accès
--
-- Règle d'or : un travailleur ne reçoit JAMAIS le téléphone, l'e-mail
-- d'un client ni aucun prix. Ces données sont dans des tables qu'il ne
-- peut pas lire (client_contacts, quote_lines, payments,
-- intervention_private, ai_drafts). Il ne voit une intervention que s'il
-- y est affecté.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Fonctions d'aide (exécutées avec les droits du propriétaire pour
-- éviter les boucles entre règles)
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.active
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.active);
$$;

-- Vrai si la personne connectée est affectée à l'intervention et si
-- l'intervention est encore "ouverte" pour elle : pas terminée ou
-- annulée depuis plus de 7 jours.
create or replace function public.is_assigned(p_intervention uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.interventions i on i.id = a.intervention_id
    join public.profiles p on p.id = a.profile_id
    where a.intervention_id = p_intervention
      and a.profile_id = auth.uid()
      and p.active
      and (i.status not in ('termine', 'annule') or i.ends_at > now() - interval '7 days')
  );
$$;

-- Vrai uniquement pour le serveur (clé secrète) ou un administrateur de la
-- base connecté directement. Attention : on teste session_user et non
-- current_user, car current_user vaut "postgres" à l'intérieur des
-- fonctions "security definer".
create or replace function public.is_service_call()
returns boolean
language sql stable
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or session_user in ('postgres', 'supabase_admin');
$$;

-- ---------------------------------------------------------------------
-- Création automatique du profil et du code personnel
-- ---------------------------------------------------------------------

create or replace function public.next_personal_code(p_function uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_prefix text;
  v_number integer;
begin
  update public.functions
     set next_number = next_number + 1
   where id = p_function
  returning prefix, next_number - 1 into v_prefix, v_number;
  if v_prefix is null then
    raise exception 'Fonction inconnue';
  end if;
  return v_prefix || '-' || lpad(v_number::text, 2, '0');
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_function uuid := nullif(new.raw_user_meta_data ->> 'function_id', '')::uuid;
  v_role text;
begin
  if v_function is null then
    return new; -- compte technique sans profil
  end if;
  select role into v_role from public.functions where id = v_function;
  insert into public.profiles (id, full_name, function_id, role, code)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), new.email),
    v_function,
    v_role,
    public.next_personal_code(v_function)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seuls les pleins pouvoirs changent le nom, la fonction, le rôle, le
-- code ou l'état actif. Une personne peut seulement changer sa photo.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.function_id is distinct from old.function_id then
    select role into new.role from public.functions where id = new.function_id;
    new.code := public.next_personal_code(new.function_id);
  end if;
  if public.is_service_call() or public.is_admin() then
    if not public.is_service_call() and old.id = auth.uid() and (new.active = false or new.role <> 'admin') then
      raise exception 'Tu ne peux pas retirer tes propres pleins pouvoirs';
    end if;
    return new;
  end if;
  if new.full_name is distinct from old.full_name
     or new.function_id is distinct from old.function_id
     or new.role is distinct from old.role
     or new.code is distinct from old.code
     or new.active is distinct from old.active then
    raise exception 'Modification réservée aux pleins pouvoirs';
  end if;
  return new;
end;
$$;

create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Si une fonction change de rôle, les personnes concernées suivent.
create or replace function public.sync_function_role()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    update public.profiles set role = new.role where function_id = new.id;
  end if;
  return new;
end;
$$;

create trigger sync_function_role
  after update on public.functions
  for each row execute function public.sync_function_role();

-- ---------------------------------------------------------------------
-- Journal : qui a fait quoi (avec le code personnel)
-- ---------------------------------------------------------------------

create or replace function public.log_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_code text;
  v_row  jsonb;
begin
  select code into v_code from public.profiles where id = auth.uid();
  v_row := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  insert into public.activity_log (actor_id, actor_code, action, entity, entity_id, details)
  values (
    auth.uid(),
    coalesce(v_code, 'SYSTEME'),
    case tg_op when 'INSERT' then 'creation' when 'UPDATE' then 'modification' else 'suppression' end,
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'intervention_id'),
    case when tg_op = 'UPDATE' then jsonb_build_object('avant', to_jsonb(old), 'apres', to_jsonb(new)) else v_row end
  );
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['clients', 'quotes', 'quote_lines', 'interventions', 'assignments',
                           'payments', 'expenses', 'client_requests', 'attachments', 'profiles', 'functions']
  loop
    execute format('create trigger log_%1$s after insert or update or delete on public.%1$s
                    for each row execute function public.log_change()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Garde-fous sur les écritures des travailleurs
-- ---------------------------------------------------------------------

-- Un ticket déposé par un travailleur est toujours "à valider".
create or replace function public.guard_expense()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.is_service_call() or public.is_admin() then
    return new;
  end if;
  new.profile_id := auth.uid();
  new.status := 'a_valider';
  new.refusal_reason := null;
  new.decided_by := null;
  new.decided_at := null;
  new.reimbursed_at := null;
  if new.intervention_id is not null and not public.is_assigned(new.intervention_id) then
    raise exception 'Intervention non autorisée';
  end if;
  return new;
end;
$$;

create trigger guard_expense
  before insert on public.expenses
  for each row execute function public.guard_expense();

-- Une demande remontée par un travailleur est rattachée au client de
-- l'intervention, sans qu'il ait à le choisir.
create or replace function public.guard_client_request()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.intervention_id is not null then
    select client_id into new.client_id from public.interventions where id = new.intervention_id;
  end if;
  if public.is_service_call() or public.is_admin() then
    return new;
  end if;
  if new.intervention_id is null or not public.is_assigned(new.intervention_id) then
    raise exception 'Intervention non autorisée';
  end if;
  new.created_by := auth.uid();
  new.status := 'nouvelle';
  return new;
end;
$$;

create trigger guard_client_request
  before insert on public.client_requests
  for each row execute function public.guard_client_request();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;

create trigger touch_interventions before update on public.interventions
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Activation de la sécurité par ligne sur TOUTES les tables
-- ---------------------------------------------------------------------

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Les visiteurs non connectés n'ont accès à rien.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.is_admin(), public.is_active_user(), public.is_assigned(uuid),
  public.is_service_call() to authenticated;

-- Tables réservées aux pleins pouvoirs (aucune règle pour les travailleurs).
do $$
declare t text;
begin
  foreach t in array array['clients', 'client_contacts', 'client_sites', 'call_notes', 'quotes',
                           'quote_lines', 'intervention_private', 'payments', 'payment_reminders',
                           'ai_drafts', 'settings', 'activity_log']
  loop
    execute format('create policy admin_all on public.%I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Le journal ne se modifie pas à la main.
drop policy admin_all on public.activity_log;
create policy admin_read on public.activity_log for select to authenticated using (public.is_admin());

-- Personnes
create policy read_profiles on public.profiles for select to authenticated using (public.is_active_user());
create policy update_profiles on public.profiles for update to authenticated
  using (public.is_admin() or id = auth.uid()) with check (public.is_admin() or id = auth.uid());

create policy read_functions on public.functions for select to authenticated using (public.is_active_user());
create policy admin_write_functions on public.functions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Plannings : noms et couleurs visibles par tous, modifiables par les pleins pouvoirs.
create policy read_plannings on public.plannings for select to authenticated using (public.is_active_user());
create policy admin_write_plannings on public.plannings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Interventions : uniquement si affecté.
create policy read_interventions on public.interventions for select to authenticated
  using (public.is_admin() or public.is_assigned(id));
create policy admin_write_interventions on public.interventions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy read_assignments on public.assignments for select to authenticated
  using (public.is_admin() or public.is_assigned(intervention_id));
create policy admin_write_assignments on public.assignments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy read_equipment on public.equipment_items for select to authenticated
  using (public.is_admin() or (intervention_id is not null and public.is_assigned(intervention_id)));
create policy admin_write_equipment on public.equipment_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.equipment_intervention(p_item uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select intervention_id from public.equipment_items where id = p_item; $$;
grant execute on function public.equipment_intervention(uuid) to authenticated;

create policy read_checks on public.equipment_checks for select to authenticated
  using (public.is_admin() or profile_id = auth.uid()
         or public.is_assigned(public.equipment_intervention(equipment_item_id)));
create policy own_insert_checks on public.equipment_checks for insert to authenticated
  with check (profile_id = auth.uid() and public.is_assigned(public.equipment_intervention(equipment_item_id)));
create policy own_delete_checks on public.equipment_checks for delete to authenticated
  using (profile_id = auth.uid() or public.is_admin());

create policy read_attachments on public.attachments for select to authenticated
  using (public.is_admin()
         or (visibility = 'team' and intervention_id is not null and public.is_assigned(intervention_id)));
create policy admin_write_attachments on public.attachments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Demandes clients : le travailleur voit et crée les siennes.
create policy read_requests on public.client_requests for select to authenticated
  using (public.is_admin() or created_by = auth.uid());
create policy insert_requests on public.client_requests for insert to authenticated
  with check (public.is_admin() or (created_by = auth.uid() and public.is_assigned(intervention_id)));
create policy admin_update_requests on public.client_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_delete_requests on public.client_requests for delete to authenticated
  using (public.is_admin());

-- Tickets : chacun les siens.
create policy read_expenses on public.expenses for select to authenticated
  using (public.is_admin() or profile_id = auth.uid());
create policy insert_expenses on public.expenses for insert to authenticated
  with check (public.is_admin() or (profile_id = auth.uid() and public.is_active_user()));
create policy admin_update_expenses on public.expenses for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy delete_expenses on public.expenses for delete to authenticated
  using (public.is_admin() or (profile_id = auth.uid() and status = 'a_valider'));

-- Notifications
create policy own_push on public.push_subscriptions for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy own_notifications on public.notifications for select to authenticated
  using (profile_id = auth.uid());

-- ---------------------------------------------------------------------
-- Vues "travailleur" : la seule porte d'entrée vers la fiche chantier.
-- Elles ne contiennent AUCUNE colonne téléphone, e-mail ou prix.
-- ---------------------------------------------------------------------

create view public.worker_job_sheets
with (security_invoker = false, security_barrier = true) as
select
  i.id,
  i.title,
  i.work_type,
  i.address,
  i.access_info,
  i.description,
  i.instructions,
  i.starts_at,
  i.ends_at,
  i.status,
  pl.name  as planning_name,
  pl.color as planning_color,
  c.name   as client_name,
  a.is_lead,
  a.seen_at,
  a.sheet_opened_at
from public.interventions i
join public.assignments a on a.intervention_id = i.id and a.profile_id = auth.uid()
join public.plannings pl on pl.id = i.planning_id
left join public.clients c on c.id = i.client_id
where public.is_assigned(i.id);

-- Demandes non traitées du client, affichées sur sa prochaine intervention
-- (texte et photo seulement).
create view public.worker_open_requests
with (security_invoker = false, security_barrier = true) as
select i.id as intervention_id, r.id, r.body, r.photo_path, r.created_at
from public.interventions i
join public.client_requests r on r.client_id = i.client_id and r.status = 'nouvelle'
where public.is_assigned(i.id)
  and i.status in ('prevu', 'en_cours');

revoke all on public.worker_job_sheets, public.worker_open_requests from anon, public;
grant select on public.worker_job_sheets, public.worker_open_requests to authenticated;

-- ---------------------------------------------------------------------
-- Actions des travailleurs (fonctions contrôlées)
-- ---------------------------------------------------------------------

create or replace function public.mark_seen(p_intervention uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_assigned(p_intervention) then raise exception 'Non autorisé'; end if;
  update public.assignments set seen_at = coalesce(seen_at, now())
   where intervention_id = p_intervention and profile_id = auth.uid();
end;
$$;

create or replace function public.mark_sheet_opened(p_intervention uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_assigned(p_intervention) then raise exception 'Non autorisé'; end if;
  update public.assignments set sheet_opened_at = coalesce(sheet_opened_at, now())
   where intervention_id = p_intervention and profile_id = auth.uid();
end;
$$;

-- Le chef de chantier (ou un pleins pouvoirs) change le statut.
create or replace function public.set_intervention_status(p_intervention uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_status not in ('prevu', 'en_cours', 'termine') then raise exception 'Statut invalide'; end if;
  if not public.is_admin() then
    if not public.is_assigned(p_intervention) or not exists (
      select 1 from public.assignments
      where intervention_id = p_intervention and profile_id = auth.uid() and is_lead
    ) then
      raise exception 'Réservé au chef de chantier';
    end if;
  end if;
  update public.interventions set status = p_status where id = p_intervention;
end;
$$;

create or replace function public.mark_notification_read(p_id uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.notifications set read_at = coalesce(read_at, now())
   where id = p_id and profile_id = auth.uid();
$$;

grant execute on function public.mark_seen(uuid), public.mark_sheet_opened(uuid),
  public.set_intervention_status(uuid, text), public.mark_notification_read(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Stockage des fichiers (tous privés)
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public) values
  ('attachments', 'attachments', false),
  ('receipts', 'receipts', false),
  ('avatars', 'avatars', false),
  ('request-photos', 'request-photos', false)
on conflict (id) do nothing;

create or replace function public.can_read_attachment(p_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.attachments a
    where a.storage_path = p_path and a.visibility = 'team'
      and a.intervention_id is not null and public.is_assigned(a.intervention_id)
  );
$$;

create or replace function public.can_read_request_photo(p_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_admin()
      or exists (select 1 from public.client_requests r where r.photo_path = p_path and r.created_by = auth.uid())
      or exists (select 1 from public.worker_open_requests w where w.photo_path = p_path);
$$;

grant execute on function public.can_read_attachment(text), public.can_read_request_photo(text) to authenticated;

-- Pièces jointes : lecture si pleins pouvoirs, ou fichier "Visible par
-- l'équipe" d'une intervention où l'on est affecté. Écriture : pleins pouvoirs.
create policy att_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.can_read_attachment(name));
create policy att_write on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and public.is_admin());
create policy att_update on storage.objects for update to authenticated
  using (bucket_id = 'attachments' and public.is_admin());
create policy att_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and public.is_admin());

-- Photos de tickets : rangées dans un dossier au nom de la personne.
create policy rec_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));
create policy rec_write on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));
create policy rec_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_admin());

-- Photos de profil : visibles par l'équipe, chacun change la sienne.
create policy av_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and public.is_active_user());
create policy av_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));
create policy av_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));

-- Photos des demandes clients.
create policy rq_read on storage.objects for select to authenticated
  using (bucket_id = 'request-photos' and public.can_read_request_photo(name));
create policy rq_write on storage.objects for insert to authenticated
  with check (bucket_id = 'request-photos' and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));
-- Données de départ indispensables (aussi en production)
insert into public.functions (label, prefix, role) values
  ('Patron', 'PAT', 'admin'),
  ('Secrétaire', 'SEC', 'admin'),
  ('Ouvrier', 'OUV', 'worker'),
  ('Prestataire', 'PRE', 'worker');

insert into public.plannings (name, color, sort) values
  ('Jardinage 1', '#2e7d32', 1),
  ('Jardinage 2', '#558b2f', 2),
  ('Jardinage 3', '#00897b', 3),
  ('Déménagement 1', '#ef6c00', 4);

insert into public.settings (key, value) values
  ('default_vat', '21'),
  ('reminder_hour', '18'),
  ('team_access_days_after_end', '7'),
  ('company', '{"name": "Orizonbel", "city": "Bruxelles"}');
-- =====================================================================
-- Étape 3 : notifications
-- Les notifications sont créées UNIQUEMENT par le serveur (clé secrète) :
-- aucune règle n'autorise un utilisateur à en écrire.
-- Leur texte ne contient jamais de téléphone, d'e-mail ni de prix.
-- =====================================================================

create index if not exists notifications_profile_created_idx
  on public.notifications (profile_id, created_at desc);

-- Un seul rappel "la veille" par personne et par intervention.
create unique index if not exists notifications_one_reminder_idx
  on public.notifications (profile_id, intervention_id)
  where kind = 'rappel';

create index if not exists push_subscriptions_profile_idx
  on public.push_subscriptions (profile_id);

create or replace function public.mark_all_notifications_read()
returns void language sql security definer set search_path = ''
as $$
  update public.notifications set read_at = now()
   where profile_id = auth.uid() and read_at is null;
$$;

grant execute on function public.mark_all_notifications_read() to authenticated;
-- =====================================================================
-- Orizonbel : durcissement après la mise en ligne (conseiller Supabase)
--
-- Supabase donne par défaut le droit d'exécuter toute nouvelle fonction
-- aux visiteurs non connectés (anon) et aux connectés. On retire ce droit
-- là où il n'a pas lieu d'être. Rien ne change pour l'application : les
-- règles d'accès et les déclencheurs continuent de fonctionner.
-- =====================================================================

-- Visiteurs non connectés : aucune fonction.
revoke execute on all functions in schema public from anon, public;

-- Fonctions internes (déclencheurs et compteur des codes personnels) :
-- personne ne doit pouvoir les appeler directement depuis l'application.
revoke execute on function
  public.next_personal_code(uuid),
  public.handle_new_user(),
  public.guard_profile_update(),
  public.sync_function_role(),
  public.log_change(),
  public.guard_expense(),
  public.guard_client_request(),
  public.touch_updated_at()
from authenticated;

-- Chemin de recherche figé (bonne pratique).
alter function public.touch_updated_at() set search_path = '';
alter function public.is_service_call() set search_path = '';
