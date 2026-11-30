/**
 * Prospection : fichier des cabinets à démarcher pour l'offre
 * « Secrétariat IA pour cabinet ». Objectif de la semaine, relances,
 * recherche et filtres ; un clic sur une ligne ouvre la fiche du cabinet.
 */
import { useMemo, useState } from 'react';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import Icon from '../components/Icon';
import {
  CABINET_STATUSES, WEEKLY_GOAL, contactedThisWeek, distanceLabel, dueFollowUps, filterCabinets, isActive, statusOf,
} from '../utils/cabinets';
import { formatDate, relativeDays, todayISO } from '../utils/dates';

function NextAction({ c }) {
  if (!c.relance || !isActive(c)) return <span className="muted">—</span>;
  const t = todayISO();
  const tone = c.relance < t ? 'danger' : c.relance === t ? 'info' : 'neutral';
  return (
    <span className="cell-next">
      <Badge tone={tone} dot={false}>{c.relance < t ? 'En retard' : formatDate(c.relance)}</Badge>
      <span className="cell-sub">{relativeDays(c.relance)}</span>
    </span>
  );
}

export default function Prospection({ cabinets, onOpenCabinet }) {
  const [query, setQuery] = useState('');
  const [statut, setStatut] = useState('');
  const [ville, setVille] = useState('');
  const [sort, setSort] = useState('relance');

  const villes = useMemo(() => [...new Set(cabinets.map((c) => c.ville).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')), [cabinets]);
  const filtered = useMemo(() => filterCabinets(cabinets, { query, statut, ville, sort }), [cabinets, query, statut, ville, sort]);

  const week = contactedThisWeek(cabinets);
  const dues = dueFollowUps(cabinets).length;
  const count = (k) => cabinets.filter((c) => c.statut === k).length;

  return (
    <div className="page">
      <section className="stats-grid stats-grid--prospection">
        <StatCard icon="phone" tone={week >= WEEKLY_GOAL ? 'success' : 'info'} label="Contactés cette semaine" value={`${week} / ${WEEKLY_GOAL}`}
          hint={week >= WEEKLY_GOAL ? 'Objectif de la semaine atteint' : `Objectif : ${WEEKLY_GOAL} cabinets appelés ou visités`} />
        <StatCard icon="clock" tone={dues ? 'warning' : 'neutral'} label="Relances à faire" value={dues} hint={dues ? "Aujourd'hui ou en retard" : 'Rien en retard'} />
        <StatCard icon="users" tone="neutral" label="À appeler" value={count('a_appeler')} hint={`${cabinets.length} cabinets au total`} />
        <StatCard icon="check" tone="violet" label="Audits calés" value={count('audit')} hint="Rendez-vous de 20 min obtenus" />
        <StatCard icon="trend" tone="success" label="Essais et clients" value={count('essai') + count('client')} hint={`${count('perdu')} pas intéressés`} />
        <StatCard icon="alert" tone="neutral" label="Numéros à trouver" value={cabinets.filter((c) => !c.tel).length} hint="Coordonnées issues d'annuaires, à vérifier" />
      </section>

      <section className="panel panel--flush">
        <div className="toolbar">
          <div className="search">
            <Icon name="search" size={17} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un cabinet, une ville, un numéro…" aria-label="Rechercher un cabinet" />
          </div>
          <select className="select-compact" value={statut} onChange={(e) => setStatut(e.target.value)} aria-label="Filtrer par statut">
            <option value="">Tous les statuts</option>
            {CABINET_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label} ({count(s.key)})</option>)}
          </select>
          <select className="select-compact" value={ville} onChange={(e) => setVille(e.target.value)} aria-label="Filtrer par ville">
            <option value="">Toutes les villes</option>
            {villes.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
          <select className="select-compact" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier">
            <option value="relance">Tri : prochaine action</option>
            <option value="distance">Tri : distance</option>
            <option value="statut">Tri : statut</option>
            <option value="nom">Tri : nom</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon="search" title="Aucun cabinet" description="Essayez un autre mot-clé, un autre statut ou une autre ville." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cabinet</th>
                  <th>Ville</th>
                  <th>Téléphone</th>
                  <th>Logiciel</th>
                  <th>Statut</th>
                  <th>Prochaine action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const s = statusOf(c.statut);
                  return (
                    <tr key={c.id} className="is-clickable" onClick={() => onOpenCabinet(c)}>
                      <td data-label="Cabinet" className="cell-strong">
                        {c.nom}
                        <span className="cell-sub">{c.type}{c.praticiens ? ` · ${c.praticiens} praticien${Number(c.praticiens) > 1 ? 's' : ''}` : ''}</span>
                      </td>
                      <td data-label="Ville">{c.ville}{distanceLabel(c) && <span className="cell-sub">{distanceLabel(c)}</span>}</td>
                      <td data-label="Téléphone" className="cell-nowrap">{c.tel || <span className="muted">à trouver</span>}</td>
                      <td data-label="Logiciel">{c.logiciel || <span className="muted">—</span>}</td>
                      <td data-label="Statut"><Badge tone={s.tone}>{s.label}</Badge></td>
                      <td data-label="Prochaine action"><NextAction c={c} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="table-foot muted">{filtered.length} résultat{filtered.length > 1 ? 's' : ''}</p>
      </section>
    </div>
  );
}
