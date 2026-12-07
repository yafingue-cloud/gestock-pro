# GeStock Pro — Guide Développeur & Extensions

GeStock Pro a été conçu autour d'un noyau modulaire (`window.Gestock`) permettant d'ajouter de nouvelles fonctionnalités métier, des connecteurs API, des exports comptables ou des automatisations sans modifier le code du noyau.

## Architecture du projet

```text
gestock-pro/
├── index.html                  # Point d'entrée (double-clic ou serveur local)
├── Lancer_GestockPro.bat       # Lanceur Windows 1-clic (serveur HTTP PowerShell)
├── server.ps1                  # Serveur local léger sans aucune dépendance
├── css/                        # Design system modulaire + feuille d'impression
├── js/
│   ├── core/
│   │   ├── eventBus.js         # Bus d'événements temps réel (EventBus)
│   │   ├── storage.js          # Persistance locale & Export/Import JSON
│   │   ├── defaults.js         # Paramètres par défaut (FCFA / TVA 18% / IAS 2)
│   │   ├── valuation.js        # Moteur de valorisation IAS 2 (CUMP & FIFO)
│   │   ├── store.js            # Moteur transactionnel (Stock, Caisse, Crédit, Règlements)
│   │   └── extensionManager.js # Registre & SDK des extensions
│   ├── extensions/             # Extensions activables à chaud
│   ├── modules/                # Modules d'interface (Dashboard, POS, Produits, Stock, Clients, Paramètres)
│   └── app.js                  # Contrôleur & routeur
```

## Créer une nouvelle extension

1. Créez un fichier `js/extensions/ext-mon-module.js`.
2. Enregistrez votre extension auprès de `Gestock.Extensions.register(...)` :

```js
(function (global) {
  'use strict';

  global.Gestock.Extensions.register({
    id: 'ext-mon-module',
    name: 'Mon Extension Métier',
    version: '1.0.0',
    category: 'Personnalisation',
    author: 'Mon Équipe',
    description: 'Description de la fonctionnalité ajoutée.',
    defaultEnabled: true,

    // Exécuté lors de l'activation
    onEnable(sdk) {
      sdk.on('sale:created', ({ invoice, customer }) => {
        console.log('Nouvelle vente :', invoice.number, invoice.totalTTC);
      });
    },

    // Optionnel : injecte un widget dans le Tableau de Bord
    hooks: {
      dashboardWidget(ctx, sdk) {
        return {
          title: 'Mon Indicateur',
          badge: '<span class="badge badge-info">Live</span>',
          html: '<p>Contenu dynamique HTML...</p>'
        };
      }
    },

    // Optionnel : interface dédiée accessible depuis le Centre d'Extensions
    renderWorkspace(container, sdk) {
      container.innerHTML = '<div class="card card-body">Mon espace de travail</div>';
    }
  });
})(window);
```

3. Ajoutez `<script src="js/extensions/ext-mon-module.js"></script>` dans `index.html` avant `js/app.js`.

## Événements du noyau (`EventBus`)

| Événement | Déclencheur | Payload |
| --- | --- | --- |
| `sale:created` | Validation d'une vente comptant ou crédit | `{ invoice, payment, customer }` |
| `payment:recorded` | Encaissement d'un règlement client | `{ payment, customer }` |
| `stock:moved` | Entrée, sortie ou ajustement de stock | `{ movement, product }` |
| `stock:transferred` | Transfert inter-entrepôts | `{ movement, product, fromWarehouseId, toWarehouseId }` |
| `inventory:validated` | Validation d'un inventaire physique | `{ inventory }` |
| `product:created` / `updated` | Création ou modification fiche produit | `{ product }` |
| `customer:created` / `updated` | Création ou modification fiche client | `{ customer }` |
| `credit:limit_exceeded` | Tentative de vente au-delà du plafond crédit | `{ customer, currentBalance, requestedCredit, creditLimit }` |
| `settings:updated` | Mise à jour des paramètres généraux | `{ section, settings }` |
