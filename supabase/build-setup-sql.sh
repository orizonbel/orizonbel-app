#!/bin/sh
# Assemble toutes les migrations en un seul fichier à coller dans
# Supabase > SQL Editor (installation sans ligne de commande).
cd "$(dirname "$0")" && cat migrations/*.sql > setup-complet.sql && echo "supabase/setup-complet.sql prêt"
