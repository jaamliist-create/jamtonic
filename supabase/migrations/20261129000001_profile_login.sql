-- Identifiant de connexion rangé dans le profil, indépendant du courriel du compte.
-- Un membre créé avec un identifiant peut ainsi recevoir un vrai courriel
-- (« Mot de passe oublié ? ») tout en continuant à se connecter avec son identifiant.

alter table public.profiles
  add column login text
  constraint profiles_login_format check (login is null or login ~ '^[a-z0-9][a-z0-9._-]{1,29}$');
create unique index profiles_login_key on public.profiles (login) where login is not null;

-- Comptes existants : l'identifiant vivait dans le courriel interne.
update public.profiles p
set login = split_part(u.email, '@', 1)
from auth.users u
where u.id = p.id
  and u.email like '%@comptes.jamtonic.test'
  and split_part(u.email, '@', 1) ~ '^[a-z0-9][a-z0-9._-]{1,29}$';

-- Identifiant → courriel du compte, pour la connexion. Serveur seulement (service_role) :
-- personne d'autre ne peut découvrir le courriel d'un membre à partir de son identifiant.
create function public.login_email(p_login text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.login = lower(btrim(p_login))
$$;

revoke execute on function public.login_email(text) from public, anon, authenticated;
grant execute on function public.login_email(text) to service_role;
