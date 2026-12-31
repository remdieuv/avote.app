# Vérifications prestataires restant à effectuer par Rémi

Document interne. Il n’est pas publié sur le site.

Date : 31 décembre 2026 (Europe/Paris).  
Sources dépôt : `frontend/lib/legalSite.js`, pages légales, `backend/lib/mail.js`, `backend/.env.example`.

Rien de ce qui suit n’est présenté comme déjà vérifié. L’absence d’un contrat dans le dépôt ne prouve pas qu’il n’existe pas dans une console. Aucun DPA signé, aucune région de stockage et aucune garantie de transfert ne sont affirmés ici.

Les sièges ci-dessous sont uniquement ceux déjà publiés dans les documents légaux. Un siège publié n’est pas une région d’hébergement.

## Liste unique des vérifications en console

Pour chaque prestataire : contrat de sous-traitance / DPA, région réelle d’hébergement ou de traitement, garanties de transfert éventuellement applicables.

1. **Vercel Inc.** (hébergement du front)  
   Siège publié : 440 N Barranca Ave #4133, Covina, CA 91723, United States.  
   À vérifier en console Vercel : DPA accepté ou non ; région réelle de déploiement / traitement ; mécanisme de transfert s’il y a lieu.

2. **Railway Corporation** (hébergement de l’API)  
   Siège publié : 548 Market St PMB 68956, San Francisco, CA 94104, United States.  
   À vérifier en console Railway : DPA ; région réelle du service API ; mécanisme de transfert s’il y a lieu.

3. **Supabase** (PostgreSQL)  
   Entités publiées : Supabase Pte. Ltd. / Supabase, Inc. — 65 Chulia Street #38-02/03, OCBC Centre, Singapore 049513.  
   À vérifier en console Supabase : DPA ; **région réelle de la base** (non présente dans le dépôt) ; mécanisme de transfert s’il y a lieu.

4. **Cloudinary Ltd.** (médias)  
   Siège publié : 20 Aharon Bart St., Building C, 2nd floor, Petah Tikva, 4951448, Israel.  
   À vérifier en console Cloudinary : DPA ; région réelle de stockage des médias ; mécanisme de transfert s’il y a lieu.

5. **Stripe Payments Europe, Limited** (paiements)  
   Siège publié : One Wilton Park, Wilton Place, Dublin 2, D02 FX04, Ireland.  
   À vérifier en console Stripe : DPA / clauses de traitement ; rôle exact de Stripe (sous-traitant et/ou responsable distinct) ; transferts éventuels du groupe ; confirmation que le MODE TEST reste le mode opéré.

6. **Envoi d’e-mails transactionnels — à vérifier en console, sans choix par défaut**  
   Le code accepte `SMTP_URL` (prioritaire) ou `RESEND_API_KEY`. Le dépôt et `.env.example` ne permettent pas de constater quel transport est réellement actif en production.  
   À vérifier dans les variables Railway (sans recopier de secret dans un ticket ou un document public) :  
   - si `SMTP_URL` est renseigné : identifier le prestataire SMTP réel, puis vérifier DPA, région et transfert ;  
   - si seul `RESEND_API_KEY` est renseigné : Plus Five Five, Inc. (Resend), siège publié 2261 Market Street #5039, San Francisco, CA 94114, United States — vérifier DPA, région et transfert ;  
   - si aucun des deux n’est renseigné en production : constater l’état réel avant de nommer un prestataire.  
   Ne nommer aucun prestataire SMTP tant que la console ne l’a pas confirmé.

7. **OVH SAS (OVHcloud)** (ligne professionnelle 09 72 12 95 42)  
   Siège publié : 2 rue Kellermann, 59100 Roubaix, France.  
   À vérifier : cadre contractuel applicable aux données de contact traitées via cette ligne. Ce n’est pas l’hébergeur de la base AVOTE.

8. **Meta Platforms Ireland Limited** (WhatsApp Business)  
   Siège publié : Merrion Road, Dublin 4, D04 X2K5, Ireland.  
   À vérifier : conditions applicables au canal WhatsApp Business ; transferts éventuels hors UE. Meta traite ce canal selon ses propres conditions.

## Ce qui ne doit pas être écrit comme acquis

- DPA prestataires signés ou acceptés.
- Région Supabase, Cloudinary, Railway ou Vercel.
- Mécanisme de transfert chapitre V prestataire par prestataire.
- Identité du SMTP de production.
- Présence d’un DPO.

Après vérification, mettre à jour uniquement les documents internes et, si un fait publiable change (par exemple le nom du transport e-mail réel), les pages légales. Ne pas présenter une garantie encore en attente comme vérifiée.
