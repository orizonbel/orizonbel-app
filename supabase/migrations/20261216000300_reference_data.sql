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
