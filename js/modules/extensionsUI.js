/**
 * GeStock Pro — Centre d'Extensions & Espace Développeur (Architecture Modulaire)
 */
(function (global) {
  'use strict';

  let activeExtId = null;
  let showSdkDocs = false;

  const SAMPLE_CUSTOM_EXT = `// Exemple d'extension personnalisée GeStock Pro
Gestock.Extensions.register({
  id: 'ext-alerte-gros-panier',
  name: 'Alerte Vente Importante (> 100 000 FCFA)',
  version: '1.0.0',
  category: 'Extension Custom',
  author: 'Développeur Interne',
  description: 'Affiche une notification spéciale lorsqu\\'une vente dépasse 100 000 FCFA.',
  defaultEnabled: true,
  onEnable(sdk) {
    sdk.on('sale:created', ({ invoice }) => {
      if (invoice.totalTTC >= 100000) {
        sdk.toast('Grosse vente détectée : ' + invoice.number + ' (' + sdk.format.formatMoney(invoice.totalTTC) + ')', 'info');
      }
    });
  }
});`;

  function render(container) {
    const Ext = global.Gestock.Extensions;
    const F = global.Gestock.Format;
    const allExts = Ext.getAll();

    if (activeExtId) {
      const ext = Ext.getById(activeExtId);
      if (ext && typeof ext.renderWorkspace === 'function') {
        container.innerHTML = `
          <div class="stack-md">
            <div class="row-between">
              <button class="btn btn-secondary btn-sm" id="ext-back">← Retour au Centre d'Extensions</button>
              <span class="badge badge-primary">${F.esc(ext.name)} · v${F.esc(ext.version)}</span>
            </div>
            <div id="ext-workspace-host"></div>
          </div>
        `;
        container.querySelector('#ext-back').addEventListener('click', () => { activeExtId = null; render(container); });
        ext.renderWorkspace(container.querySelector('#ext-workspace-host'), Ext.createSDK(ext.id));
        return;
      }
      activeExtId = null;
    }

    container.innerHTML = `
      <div class="stack-lg">
        <div class="tabs">
          <button class="tab-btn ${!showSdkDocs ? 'active' : ''}" id="tab-ext-catalog">Modules & Extensions (${allExts.length})</button>
          <button class="tab-btn ${showSdkDocs ? 'active' : ''}" id="tab-ext-sdk">Espace Développeur & SDK d'Extension</button>
        </div>

        ${!showSdkDocs ? `
          <div class="grid-2">
            ${allExts.map(ext => `
              <div class="ext-card ${ext.enabled ? 'enabled' : ''}">
                <div class="row-between">
                  <div>
                    <div class="row" style="gap:8px;">
                      <span class="font-bold" style="font-size:15px;">${F.esc(ext.name)}</span>
                      <span class="badge badge-neutral">v${F.esc(ext.version)}</span>
                    </div>
                    <div class="text-muted" style="font-size:11.5px;margin-top:2px;">${F.esc(ext.category)} · Par ${F.esc(ext.author)}</div>
                  </div>
                  <label class="switch">
                    <input type="checkbox" data-ext-toggle="${F.esc(ext.id)}" ${ext.enabled ? 'checked' : ''} />
                    <span class="switch-track"></span>
                  </label>
                </div>
                <p class="text-secondary" style="font-size:13px;flex:1;">${F.esc(ext.description)}</p>
                <div class="row-between" style="padding-top:8px;border-top:1px solid var(--border);">
                  <span class="badge ${ext.enabled ? 'badge-success' : 'badge-neutral'}">${ext.enabled ? 'Active' : 'Désactivée'}</span>
                  ${ext.enabled && typeof ext.renderWorkspace === 'function'
                    ? `<button class="btn btn-soft-primary btn-sm" data-ext-open="${F.esc(ext.id)}">Ouvrir le module →</button>`
                    : '<span class="text-muted" style="font-size:12px;">Activez pour utiliser</span>'
                  }
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="stack-md">
            <div class="card card-body stack-md">
              <div class="card-title">Architecture Modulaire & SDK GeStock Pro</div>
              <p class="text-secondary" style="font-size:13px;">
                GeStock Pro expose un registre officiel <code>window.Gestock.Extensions</code> et un bus d'événements temps réel <code>window.Gestock.EventBus</code>.
                Pour ajouter un nouveau module permanent, créez un fichier dans <code>js/extensions/mon-extension.js</code> et déclarez-le dans <code>index.html</code>.
              </p>
              <div class="grid-3">
                <div class="spec-item">
                  <div class="spec-label">Événements Métier disponibles</div>
                  <div class="mono" style="font-size:11.5px;margin-top:4px;line-height:1.6;">
                    sale:created<br>payment:recorded<br>stock:moved<br>stock:transferred<br>inventory:validated<br>product:created / updated<br>credit:limit_exceeded<br>settings:updated
                  </div>
                </div>
                <div class="spec-item">
                  <div class="spec-label">Hooks UI injectables</div>
                  <div class="mono" style="font-size:11.5px;margin-top:4px;line-height:1.6;">
                    hooks.dashboardWidget(ctx, sdk)<br>renderWorkspace(container, sdk)<br>onEnable(sdk)<br>onDisable()
                  </div>
                </div>
                <div class="spec-item">
                  <div class="spec-label">API SDK injectée (sdk.*)</div>
                  <div class="mono" style="font-size:11.5px;margin-top:4px;line-height:1.6;">
                    sdk.store · sdk.format<br>sdk.valuation · sdk.csv<br>sdk.print · sdk.toast()<br>sdk.on() · sdk.emit()<br>sdk.getConfig() / updateConfig()
                  </div>
                </div>
              </div>
            </div>

            <div class="card card-body stack-md">
              <div class="row-between">
                <div class="card-title">Bac à Sable — Charger une Extension Personnalisée à chaud</div>
                <button class="btn btn-primary btn-sm" id="btn-run-custom-ext">Enregistrer & Activer l'extension</button>
              </div>
              <textarea id="custom-ext-code" class="textarea mono" style="min-height:220px;font-size:12.5px;">${F.esc(SAMPLE_CUSTOM_EXT)}</textarea>
            </div>
          </div>
        `}
      </div>
    `;

    container.querySelector('#tab-ext-catalog').addEventListener('click', () => { showSdkDocs = false; render(container); });
    container.querySelector('#tab-ext-sdk').addEventListener('click', () => { showSdkDocs = true; render(container); });

    container.querySelectorAll('[data-ext-toggle]').forEach(chk => {
      chk.addEventListener('change', () => {
        Ext.toggle(chk.dataset.extToggle, chk.checked);
        global.Gestock.App.refreshChrome();
        global.Gestock.App.toast(chk.checked ? 'Extension activée.' : 'Extension désactivée.', 'info');
        render(container);
      });
    });

    container.querySelectorAll('[data-ext-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeExtId = btn.dataset.extOpen;
        render(container);
      });
    });

    const runBtn = container.querySelector('#btn-run-custom-ext');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        const code = container.querySelector('#custom-ext-code').value;
        try {
          const beforeIds = new Set(Ext.getAll().map(e => e.id));
          new Function('Gestock', code)(global.Gestock);
          Ext.getAll().forEach(e => {
            if (!beforeIds.has(e.id) && e.defaultEnabled) {
              Ext.toggle(e.id, true);
            }
          });
          global.Gestock.App.refreshChrome();
          global.Gestock.App.toast('Extension personnalisée chargée avec succès !', 'success');
          showSdkDocs = false;
          render(container);
        } catch (err) {
          global.Gestock.App.toast('Erreur dans le script : ' + err.message, 'error');
        }
      });
    }
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.ExtensionsUI = { render };
})(window);
