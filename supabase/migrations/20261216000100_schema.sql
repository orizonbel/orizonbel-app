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
