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
