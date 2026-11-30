/**
 * Fiche d'un cabinet : coordonnées, informations notées pendant l'appel
 * (décideur, logiciel, appels manqués, RDV non honorés), perte estimée,
 * boutons rapides après un appel et historique des contacts.
 * « Envoyer dans Prospects » crée un prospect « RDV pris » dans le pipeline.
 */
import { useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { Field } from './ProspectModal';
import {
  CABINET_STATUSES, CABINET_TYPES, LOGICIELS, QUICK_RESULTS, applyQuickResult, estimatedLoss, newCabinet, statusOf,
} from '../utils/cabinets';
import { formatDate } from '../utils/dates';

export default function CabinetModal({ cabinet, onSave, onClose, onDelete, onSendToProspects }) {
  const isEdit = Boolean(cabinet?.id);
  const [form, setForm] = useState(() => newCabinet(cabinet || {}));
  const [error, setError] = useState('');

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    if (field === 'nom') setError('');
  };

  /** Ajoute une ligne d'historique si le statut a changé depuis l'ouverture. */
  const finalize = (f) => {
    const clean = { ...f, nom: f.nom.trim() };
    if (isEdit && cabinet.statut !== clean.statut && clean.historique.length === cabinet.historique.length) {
      clean.historique = [...clean.historique, { date: new Date().toISOString(), txt: `Statut : ${statusOf(clean.statut).label}` }];
    }
    return clean;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.nom.trim()) { setError('Le nom du cabinet est obligatoire.'); return; }
    onSave(finalize(form));
  };

  const quick = (r) => {
    const next = applyQuickResult(form, r);
    setForm(next);
    onSave(next, { keepOpen: true, message: `${next.nom} : ${r.label.toLowerCase()}` });
  };

  const loss = estimatedLoss(form);
  const logiciels = LOGICIELS.includes(form.logiciel) ? LOGICIELS : [...LOGICIELS, form.logiciel];
  const address = [form.adresse, [form.cp, form.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  return (
    <Modal
      size="lg"
      title={isEdit ? cabinet.nom : 'Nouveau cabinet'}
      subtitle={isEdit ? [address, form.tel].filter(Boolean).join(' · ') : 'Ajoutez un cabinet à démarcher'}
      onClose={onClose}
      footer={
        <>
          {isEdit && (
            <button type="button" className="btn btn--ghost footer-left cabinet-delete" onClick={() => onDelete(form)}>
              <Icon name="trash" size={16} /> Supprimer
            </button>
          )}
          {isEdit && ['audit', 'essai', 'client'].includes(form.statut) && (
            <button type="button" className="btn btn--success-soft" onClick={() => onSendToProspects(finalize(form))}>
              <Icon name="arrowRight" size={16} /> Envoyer dans Prospects
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={onClose}>Annuler</button>
          <button type="submit" form="cabinet-form" className="btn btn--primary">{isEdit ? 'Enregistrer' : 'Ajouter'}</button>
        </>
      }
    >
      {isEdit && (
        <div className="cabinet-quick">
          <span className="field__label">Résultat de l’appel ou de la visite</span>
          <div className="cabinet-quick__buttons">
            {QUICK_RESULTS.map((r) => (
              <button key={r.statut} type="button" className={`btn btn--sm ${form.statut === r.statut ? 'btn--primary' : 'btn--ghost'}`} onClick={() => quick(r)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <form id="cabinet-form" className="form-grid" onSubmit={handleSubmit} noValidate>
        <Field label="Nom du cabinet *" error={error} full>
          <input value={form.nom} onChange={set('nom')} placeholder="Ex. Cabinet médical du Port" />
        </Field>
        <Field label="Type">
          <select value={form.type} onChange={set('type')}>{CABINET_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </Field>
        <Field label="Statut">
          <select value={form.statut} onChange={set('statut')}>
            {CABINET_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </Field>
        <Field label="Adresse" full><input value={form.adresse} onChange={set('adresse')} /></Field>
        <Field label="Code postal"><input value={form.cp} onChange={set('cp')} inputMode="numeric" /></Field>
        <Field label="Ville"><input value={form.ville} onChange={set('ville')} /></Field>
        <Field label="Téléphone"><input value={form.tel} onChange={set('tel')} inputMode="tel" /></Field>
        <Field label="Distance depuis Nice (km)"><input type="number" min="0" value={form.distance} onChange={set('distance')} /></Field>
        <Field label="Nombre de praticiens"><input type="number" min="0" value={form.praticiens} onChange={set('praticiens')} /></Field>
        <Field label="Logiciel d’agenda">
          <select value={form.logiciel} onChange={set('logiciel')}>{logiciels.map((l) => <option key={l} value={l}>{l || '—'}</option>)}</select>
        </Field>
        <Field label="Qui décide" full><input value={form.decideur} onChange={set('decideur')} placeholder="Ex. Dr Martin, médecin titulaire" /></Field>
        <Field label="Appels manqués par semaine"><input type="number" min="0" value={form.appelsSem} onChange={set('appelsSem')} /></Field>
        <Field label="RDV non honorés par mois"><input type="number" min="0" value={form.rdvMois} onChange={set('rdvMois')} /></Field>
        <Field label="Valeur moyenne d’un RDV (€)"><input type="number" min="0" value={form.valeur} onChange={set('valeur')} /></Field>
        <Field label="Perte estimée">
          <output className="cabinet-loss">{loss != null ? `${loss.toLocaleString('fr-FR')} € / mois` : '—'}</output>
        </Field>
        <Field label="Objection principale"><input value={form.objection} onChange={set('objection')} /></Field>
        <Field label="Prochaine action le"><input type="date" value={form.relance} onChange={set('relance')} /></Field>
        <Field label="Notes" full><textarea rows={3} value={form.notes} onChange={set('notes')} /></Field>
        <Field label="Site, fiche Doctolib ou source" full>
          <input value={form.web || form.source} onChange={set('web')} />
        </Field>
        <label className="cabinet-check field--full">
          <input type="checkbox" checked={form.verifie} onChange={set('verifie')} /> Coordonnées vérifiées
        </label>
      </form>

      {isEdit && (
        <div className="cabinet-history">
          <span className="field__label">Historique</span>
          {form.historique.length ? (
            <ul>
              {[...form.historique].reverse().map((h, i) => (
                <li key={i}><span className="muted">{formatDate(h.date)}</span> {h.txt}</li>
              ))}
            </ul>
          ) : <p className="muted">Aucun contact pour l’instant.</p>}
        </div>
      )}
    </Modal>
  );
}
