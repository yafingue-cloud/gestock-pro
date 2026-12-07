/**
 * GeStock Pro — Module Multi-Utilisateurs, Matrice Explicite des Droits d'Accès par Catégorie & Audit
 */
(function (global) {
  'use strict';

  let usersSubTab = 'matrix'; // 'matrix' | 'accounts' | 'audit'
  let selectedRoleKey = 'cashier';

  const ACTION_BADGE = {
    view: { label: 'Visibilité Menu', cls: 'badge-info' },
    create: { label: 'Ajout', cls: 'badge-success' },
    edit: { label: 'Modification', cls: 'badge-warning' },
    delete: { label: 'Suppression', cls: 'badge-danger' }
  };

  function openSwitchUserModal() {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const current = Store.getCurrentUser();
    const users = (state.users || []).filter(u => u.active !== false);

    const body = `
      <form id="switch-user-form" class="stack-md">
        <div class="text-secondary" style="font-size:13px;">
          Changez rapidement d'opérateur pour tester ou appliquer les droits d'accès configurés par rôle.
        </div>
        <div class="stack-sm">
          ${users.map(u => {
            const roleDef = Store.ROLE_DEFINITIONS[u.role] || Store.ROLE_DEFINITIONS.admin;
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid ${u.id === current.id ? 'var(--primary)' : 'var(--border)'};border-radius:8px;background:${u.id === current.id ? 'var(--primary-soft)' : 'var(--bg-subtle)'};cursor:pointer;">
                <div class="row">
                  <input type="radio" name="userId" value="${F.esc(u.id)}" ${u.id === current.id ? 'checked' : ''} />
                  <div>
                    <div class="font-semibold">${F.esc(u.name)} <span class="text-muted mono" style="font-size:11.5px;">@${F.esc(u.login)}</span></div>
                    <div class="text-muted" style="font-size:11.5px;">PIN démo : <span class="mono">${F.esc(u.pin)}</span></div>
                  </div>
                </div>
                <span class="badge ${roleDef.badge}">${F.esc(roleDef.label)}</span>
              </label>
            `;
          }).join('')}
        </div>
        <div class="form-group">
          <label class="form-label">Code PIN de confirmation *</label>
          <input type="password" class="input mono" name="pin" id="switch-pin" placeholder="Saisissez le code PIN..." required autocomplete="off" />
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: 'Changer d\'Opérateur / Session',
      size: 'modal-sm',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="sw-cancel">Annuler</button>
        <button type="submit" form="switch-user-form" class="btn btn-primary">Se connecter</button>
      `,
      onMount(modalEl) {
        const pinInp = modalEl.querySelector('#switch-pin');
        modalEl.querySelectorAll('input[name="userId"]').forEach(r => {
          r.addEventListener('change', () => { pinInp.value = ''; pinInp.focus(); });
        });
        modalEl.querySelector('#sw-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#switch-user-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            const u = Store.switchUser(fd.get('userId'), fd.get('pin'));
            const roleDef = Store.ROLE_DEFINITIONS[u.role];
            global.Gestock.App.closeModal();
            global.Gestock.App.toast(`Connecté en tant que ${u.name} (${roleDef.label}).`, 'success');
            global.Gestock.App.navigate('dashboard');
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        });
      }
    });
  }

  function renderUsersSection(container) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const state = Store.getState();
    const users = state.users || [];
    const current = Store.getCurrentUser();
    const logs = (state.auditLogs || []).slice(0, 40);

    let subHtml = '';

    if (usersSubTab === 'matrix') {
      const roleDef = Store.ROLE_DEFINITIONS[selectedRoleKey] || Store.ROLE_DEFINITIONS.cashier;
      const activePerms = new Set(Store.getRolePermissions(selectedRoleKey));
      const totalPerms = Store.PERMISSION_CATALOG.reduce((s, g) => s + g.items.length, 0);

      subHtml = `
        <div class="stack-md">
          <!-- Sélecteur de Rôle à configurer -->
          <div class="grid-4">
            ${Object.entries(Store.ROLE_DEFINITIONS).map(([key, def]) => {
              const cnt = Store.getRolePermissions(key).length;
              const isSel = key === selectedRoleKey;
              return `
                <button type="button" class="card card-body-tight text-left" data-sel-role="${key}" style="cursor:pointer;border-color:${isSel ? 'var(--primary)' : 'var(--border)'};background:${isSel ? 'var(--primary-soft)' : 'var(--bg-surface)'};">
                  <div class="row-between">
                    <span class="badge ${def.badge}">${F.esc(def.label)}</span>
                    <span class="mono font-semibold" style="font-size:11.5px;">${cnt}/${totalPerms}</span>
                  </div>
                  <div class="text-secondary" style="font-size:12px;margin-top:6px;">${F.esc(def.description)}</div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Matrice Explicite des Droits — Rôle : <span class="badge ${roleDef.badge}">${F.esc(roleDef.label)}</span></div>
                <div class="text-muted" style="font-size:12px;">Cochez ou décochez chaque droit par catégorie (Visibilité menu, Ajout, Modification, Suppression) puis enregistrez.</div>
              </div>
              <div class="row">
                <button type="button" class="btn btn-secondary btn-sm" id="btn-role-reset-def">Réinitialiser par défaut</button>
                <button type="button" class="btn btn-primary" id="btn-save-role-perms">Enregistrer les droits (${F.esc(roleDef.label)})</button>
              </div>
            </div>

            <div class="card-body stack-md" id="perms-matrix-body">
              ${Store.PERMISSION_CATALOG.map((group, gIdx) => {
                const checkedInGroup = group.items.filter(it => activePerms.has(it.key)).length;
                return `
                  <div style="border:1px solid var(--border);border-radius:10px;overflow:hidden;">
                    <div class="row-between" style="padding:10px 14px;background:var(--bg-subtle);border-bottom:1px solid var(--border);">
                      <div class="row">
                        <span class="font-bold" style="font-size:13.5px;">${F.esc(group.category)}</span>
                        <span class="badge badge-neutral">${checkedInGroup} / ${group.items.length}</span>
                      </div>
                      <div class="row" style="gap:6px;">
                        <button type="button" class="btn btn-ghost btn-sm" data-grp-all="${gIdx}">Tout cocher</button>
                        <button type="button" class="btn btn-ghost btn-sm text-muted" data-grp-none="${gIdx}">Tout décocher</button>
                      </div>
                    </div>
                    <div style="padding:10px 14px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 18px;">
                      ${group.items.map(it => {
                        const ab = ACTION_BADGE[it.type] || ACTION_BADGE.view;
                        const locked = selectedRoleKey === 'admin' && ['users:manage', 'settings:view', 'settings:edit', 'dashboard:view'].includes(it.key);
                        return `
                          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:6px;background:${activePerms.has(it.key) ? '#f8fafc' : '#fff'};border:1px solid var(--border);cursor:${locked ? 'not-allowed' : 'pointer'};">
                            <div class="row" style="gap:8px;min-width:0;">
                              <input type="checkbox" class="perm-chk" data-grp="${gIdx}" value="${F.esc(it.key)}" ${activePerms.has(it.key) ? 'checked' : ''} ${locked ? 'disabled' : ''} />
                              <span style="font-size:12.5px;font-weight:500;">${F.esc(it.label)}</span>
                            </div>
                            <span class="badge ${ab.cls}" style="font-size:10.5px;">${F.esc(ab.label)}</span>
                          </label>
                        `;
                      }).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (usersSubTab === 'accounts') {
      subHtml = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Comptes Utilisateurs & Codes PIN (${users.length})</div>
            <div class="row">
              <button class="btn btn-secondary btn-sm" id="btn-switch-now">Changer de session</button>
              <button class="btn btn-primary btn-sm" id="btn-new-user">+ Nouvel Utilisateur</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Nom complet</th>
                  <th>Identifiant</th>
                  <th>Rôle</th>
                  <th>Droits actifs</th>
                  <th>Email</th>
                  <th>Code PIN</th>
                  <th>Statut</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${users.map(u => {
                  const roleDef = Store.ROLE_DEFINITIONS[u.role] || Store.ROLE_DEFINITIONS.admin;
                  const permCount = Array.isArray(u.customPermissions) ? u.customPermissions.length : Store.getRolePermissions(u.role).length;
                  const isMe = u.id === current.id;
                  return `
                    <tr>
                      <td class="font-semibold">${F.esc(u.name)} ${isMe ? '<span class="badge badge-info" style="margin-left:4px;">Connecté</span>' : ''}</td>
                      <td class="mono">@${F.esc(u.login)}</td>
                      <td><span class="badge ${roleDef.badge}">${F.esc(roleDef.label)}</span></td>
                      <td><span class="badge badge-neutral">${permCount} droit(s)</span></td>
                      <td class="text-muted">${F.esc(u.email || '—')}</td>
                      <td class="mono">${F.esc(u.pin)}</td>
                      <td><span class="badge ${u.active !== false ? 'badge-success' : 'badge-neutral'}">${u.active !== false ? 'Actif' : 'Désactivé'}</span></td>
                      <td class="text-right">
                        <button class="btn btn-ghost btn-sm" data-edit-usr="${F.esc(u.id)}">Modifier</button>
                        ${!isMe ? `<button class="btn btn-soft-danger btn-sm" data-del-usr="${F.esc(u.id)}">Supprimer</button>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      subHtml = `
        <div class="card">
          <div class="card-header">
            <div class="card-title">Journal d'Audit & Traçabilité des Opérations</div>
            <span class="badge badge-neutral">${logs.length} dernières actions</span>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Date & Heure</th><th>Utilisateur</th><th>Rôle</th><th>Action</th><th>Détails</th></tr></thead>
              <tbody>
                ${logs.map(l => {
                  const r = Store.ROLE_DEFINITIONS[l.role] || { label: l.role, badge: 'badge-neutral' };
                  return `
                    <tr style="${l.sensitive ? 'background:var(--warning-soft);' : ''}">
                      <td class="mono" style="font-size:11.5px;">${F.esc(l.timestamp.replace('T', ' ').slice(0, 19))}</td>
                      <td class="font-semibold">${F.esc(l.user)}</td>
                      <td><span class="badge ${r.badge}">${F.esc(r.label)}</span></td>
                      <td class="mono" style="font-size:11.5px;">${l.sensitive ? '<span class="badge badge-danger">' + F.esc(l.action) + '</span>' : F.esc(l.action)}</td>
                      <td>${F.esc(l.details)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="stack-md">
        <div class="tabs">
          <button class="tab-btn ${usersSubTab === 'matrix' ? 'active' : ''}" data-utab="matrix">Droits d'Accès par Catégorie</button>
          <button class="tab-btn ${usersSubTab === 'accounts' ? 'active' : ''}" data-utab="accounts">Comptes Utilisateurs (${users.length})</button>
          <button class="tab-btn ${usersSubTab === 'audit' ? 'active' : ''}" data-utab="audit">Journal d'Audit (${logs.length})</button>
        </div>
        <div>${subHtml}</div>
      </div>
    `;

    container.querySelectorAll('[data-utab]').forEach(b => b.addEventListener('click', () => {
      usersSubTab = b.dataset.utab;
      renderUsersSection(container);
    }));

    // Matrix handlers
    container.querySelectorAll('[data-sel-role]').forEach(b => b.addEventListener('click', () => {
      selectedRoleKey = b.dataset.selRole;
      renderUsersSection(container);
    }));
    container.querySelectorAll('[data-grp-all]').forEach(b => b.addEventListener('click', () => {
      const g = b.dataset.grpAll;
      container.querySelectorAll(`.perm-chk[data-grp="${g}"]:not(:disabled)`).forEach(c => { c.checked = true; });
    }));
    container.querySelectorAll('[data-grp-none]').forEach(b => b.addEventListener('click', () => {
      const g = b.dataset.grpNone;
      container.querySelectorAll(`.perm-chk[data-grp="${g}"]:not(:disabled)`).forEach(c => { c.checked = false; });
    }));

    const savePermsBtn = container.querySelector('#btn-save-role-perms');
    if (savePermsBtn) {
      savePermsBtn.addEventListener('click', () => {
        const checked = Array.from(container.querySelectorAll('.perm-chk:checked')).map(c => c.value);
        const roleDef = Store.ROLE_DEFINITIONS[selectedRoleKey];
        global.Gestock.App.confirmAction({
          title: `Enregistrer les droits — ${roleDef.label}`,
          message: `Appliquer ces ${checked.length} droit(s) d'accès à tous les utilisateurs ayant le rôle ${roleDef.label} ?`,
          confirmLabel: 'Appliquer les droits',
          onConfirm: () => {
            Store.updateRolePermissions(selectedRoleKey, checked);
            global.Gestock.App.refreshChrome();
            global.Gestock.App.toast(`Droits du rôle ${roleDef.label} enregistrés.`, 'success');
            renderUsersSection(container);
          }
        });
      });
    }

    const resetDefBtn = container.querySelector('#btn-role-reset-def');
    if (resetDefBtn) {
      resetDefBtn.addEventListener('click', () => {
        const roleDef = Store.ROLE_DEFINITIONS[selectedRoleKey];
        global.Gestock.App.confirmAction({
          title: `Réinitialiser le rôle ${roleDef.label}`,
          message: 'Restaurer la grille de droits d\'accès par défaut pour ce rôle ?',
          confirmLabel: 'Restaurer par défaut',
          onConfirm: () => {
            Store.updateRolePermissions(selectedRoleKey, roleDef.permissions.slice());
            global.Gestock.App.refreshChrome();
            global.Gestock.App.toast('Droits par défaut restaurés.', 'info');
            renderUsersSection(container);
          }
        });
      });
    }

    // Accounts handlers
    const swBtn = container.querySelector('#btn-switch-now');
    if (swBtn) swBtn.addEventListener('click', () => openSwitchUserModal());
    const newUsr = container.querySelector('#btn-new-user');
    if (newUsr) newUsr.addEventListener('click', () => openUserForm(null, () => renderUsersSection(container)));
    container.querySelectorAll('[data-edit-usr]').forEach(b => b.addEventListener('click', () => openUserForm(b.dataset.editUsr, () => renderUsersSection(container))));
    container.querySelectorAll('[data-del-usr]').forEach(b => b.addEventListener('click', () => {
      const target = users.find(u => u.id === b.dataset.delUsr);
      global.Gestock.App.doubleConfirmDelete({
        title: 'Supprimer un compte utilisateur',
        itemName: target ? `${target.name} (@${target.login})` : 'cet utilisateur',
        impactText: 'Cet utilisateur ne pourra plus se connecter au logiciel. Son historique dans le journal d\'audit reste conservé.',
        onConfirm: () => {
          try {
            Store.deleteUser(b.dataset.delUsr);
            global.Gestock.App.toast('Utilisateur supprimé.', 'info');
            renderUsersSection(container);
          } catch (err) {
            global.Gestock.App.toast(err.message, 'error');
          }
        }
      });
    }));
  }

  function openUserForm(userId, onDone) {
    const Store = global.Gestock.Store;
    const F = global.Gestock.Format;
    const u = userId ? (Store.getState().users || []).find(x => x.id === userId) : null;

    const body = `
      <form id="usr-form" class="form-grid">
        <div class="form-group">
          <label class="form-label">Nom complet *</label>
          <input type="text" class="input" name="name" value="${F.esc(u ? u.name : '')}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Identifiant de connexion *</label>
          <input type="text" class="input mono" name="login" value="${F.esc(u ? u.login : '')}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Rôle & Permissions *</label>
          <select class="select" name="role">
            ${Object.entries(Store.ROLE_DEFINITIONS).map(([key, def]) => `<option value="${key}" ${u && u.role === key ? 'selected' : ''}>${F.esc(def.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Code PIN (4 chiffres) *</label>
          <input type="text" class="input mono" name="pin" value="${F.esc(u ? u.pin : '1234')}" required />
        </div>
        <div class="form-group span-2">
          <label class="form-label">Email</label>
          <input type="email" class="input" name="email" value="${F.esc(u ? u.email : '')}" />
        </div>
      </form>
    `;

    global.Gestock.App.openModal({
      title: u ? `Modifier l'utilisateur — ${u.name}` : 'Créer un Utilisateur',
      body,
      footer: `
        <button type="button" class="btn btn-secondary" id="uf-cancel">Annuler</button>
        <button type="submit" form="usr-form" class="btn btn-primary">${u ? 'Enregistrer' : 'Créer'}</button>
      `,
      onMount(modalEl) {
        modalEl.querySelector('#uf-cancel').addEventListener('click', () => global.Gestock.App.closeModal());
        modalEl.querySelector('#usr-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const payload = Object.fromEntries(new FormData(e.target).entries());
          if (u) payload.id = u.id;
          global.Gestock.App.confirmAction({
            title: u ? 'Confirmer la modification du compte' : 'Confirmer la création du compte',
            message: `${u ? 'Enregistrer les modifications pour' : 'Créer le compte utilisateur'} ${payload.name} ?`,
            confirmLabel: 'Confirmer',
            onConfirm: () => {
              Store.saveUser(payload);
              global.Gestock.App.closeModal();
              global.Gestock.App.toast(u ? 'Compte utilisateur mis à jour.' : 'Utilisateur créé.', 'success');
              if (onDone) onDone();
            }
          });
        });
      }
    });
  }

  global.Gestock = global.Gestock || {};
  global.Gestock.Modules = global.Gestock.Modules || {};
  global.Gestock.Modules.Users = { openSwitchUserModal, renderUsersSection, openUserForm };
})(window);
