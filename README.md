# GeStock Pro — Logiciel de Gestion de Stock (IAS 2), Caisse & Comptes Clients

Application de gestion commerciale fluide, moderne et extensible, préconfigurée pour la **zone FCFA (XOF)** avec **TVA 18%** et conforme aux normes internationales (**IAS 2 / IFRS & SYSCOHADA**). Tous les paramètres (devise, taux de TVA, méthode de valorisation, société, numérotation, crédit) sont modifiables dans les **Paramètres Généraux**.

## Démarrage immédiat (aucune installation requise)

Deux façons d'ouvrir le logiciel :
1. **Lancement rapide 1-clic** : double-cliquez sur `Lancer_GestockPro.bat` (démarre un serveur local sur `http://localhost:8765` et ouvre automatiquement votre navigateur).
2. **Ouverture directe hors-ligne** : double-cliquez simplement sur `index.html` pour l'ouvrir dans Chrome ou Microsoft Edge.

## Fonctionnalités incluses

- **Gestion de stock aux normes internationales (IAS 2 / SYSCOHADA)** : valorisation **CUMP** et **FIFO** comparées en temps réel, journal immuable des mouvements, inventaire physique avec calcul automatique des écarts, alertes de stock minimum, traçabilité des lots & péremptions FEFO.
- **Caisse (POS) fluide et épurée** : recherche instantanée & scan code-barres EAN-13, panier clair, ventes **Comptant** (Espèces avec rendu monnaie, Mobile Money Wave/OM, Carte, Virement) et **Ventes à Crédit** (avec contrôle du plafond client et acompte optionnel), raccourcis clavier (`F2`, `F4`), impression Ticket 80mm ou Facture A4.
- **Fiche produit complète (5 onglets)** : Identité & code-barres EAN-13 SVG, Tarification & TVA bidirectionnelle HT↔TTC & marges, Stock & couches FIFO par entrepôt, Lots & péremptions, Historique complet des mouvements.
- **Suivi détaillé des comptes clients, factures & règlements** : dossiers clients complets, contrôle du plafond de crédit, statuts de factures (Payée, Partielle, Impayée, Échue/En retard), encaissements partiels ou complets avec imputation ciblée ou FIFO automatique, **Relevé de compte / Grand-Livre chronologique** (Débit/Crédit/Solde progressif), **Balance Âgée**, reçus imprimables.
- **Paramètres Généraux de la Société** : identité & mentions légales (RCCM, NINEA/IFU), devise ISO 4217, table des taux de TVA, méthode IAS 2, préfixes de numérotation, règles caisse/crédit, catégories, unités, entrepôts, sauvegarde/restauration JSON.
- **Architecture d'extensions de développement** : 6 extensions incluses activables à chaud (Lots FEFO, Multi-Entrepôts, Export Comptable SYSCOHADA CSV, Étiquettes EAN-13, Webhooks & Console API, Programme Fidélité) + bac à sable SDK. Voir `docs/DEVELOPER_EXTENSIONS.md`.
