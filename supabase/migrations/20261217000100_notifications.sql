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
