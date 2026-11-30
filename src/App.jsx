/**
 * Composant racine :
 * - détient l'état global (useAppStore) et la page courante (hash),
 * - affiche la sidebar, la topbar et la page active,
 * - centralise les modales (prospect, paiement, confirmation) afin
 *   qu'elles puissent être ouvertes depuis n'importe quelle page.
 */
import { useCallback, useMemo, useState } from 'react';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import Icon from './components/Icon';
import ProspectModal from './components/ProspectModal';
import PaymentModal from './components/PaymentModal';
import ConfirmDialog from './components/ConfirmDialog';
import Dashboard from './pages/Dashboard';
import Tasks from './pages/Tasks';
import Prospects from './pages/Prospects';
import Pipeline from './pages/Pipeline';
import Payments from './pages/Payments';
import Settings from './pages/Settings';
import Prospection from './pages/Prospection';
import CabinetModal from './components/CabinetModal';
import { useCabinets } from './hooks/useCabinets';
import { dueFollowUps, toCSV } from './utils/cabinets';
import { todayISO } from './utils/dates';
import { uid } from './utils/format';
import { useAppStore } from './hooks/useAppStore';
import { useHashRoute } from './hooks/useHashRoute';
import { getDueFollowUps, getLatePayments } from './utils/business';
import { PAGES } from './utils/constants';

const SUBTITLES = {
  dashboard: "Vue d'ensemble de votre activité",
  prospection: 'Cabinets à démarcher autour de Nice',
  taches: 'Relances à effectuer',
  prospects: 'Tous vos contacts commerciaux',
  pipeline: 'Suivez l’avancement de chaque opportunité',
  paiements: 'Factures et encaissements',
  parametres: "Personnalisez l'application",
};

export default function App() {
  const [state, dispatch] = useAppStore();
  const { prospects, payments, settings } = state;
  const [page, navigate] = useHashRoute();
  const { cabinets, saveCabinet, deleteCabinet } = useCabinets();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Modale active : { kind: 'prospect' | 'payment' | 'confirm', data }
  const [modal, setModal] = useState(null);

  const closeModal = useCallback(() => setModal(null), []);

  /* ---------- Actions ---------- */
  const openProspect = (prospect) => setModal({ kind: 'prospect', data: prospect });
  const openPayment = (payment) => setModal({ kind: 'payment', data: payment });

  /** Ouvre une facture pré-remplie à partir d'un prospect converti. */
  const createInvoiceFor = (prospect) => {
    navigate('paiements');
    setModal({ kind: 'payment', data: { prospectId: prospect.id, client: prospect.entreprise } });
  };

  const askDeleteProspect = (p) =>
    setModal({
      kind: 'confirm',
      data: {
        title: 'Supprimer ce prospect ?',
        message: `« ${p.nom} » (${p.entreprise}) sera définitivement supprimé. Ses factures éventuelles seront conservées.`,
        onConfirm: () => dispatch({ type: 'prospect/delete', id: p.id }),
      },
    });

  const askDeletePayment = (f) =>
    setModal({
      kind: 'confirm',
      data: {
        title: 'Supprimer cette facture ?',
        message: `La facture ${f.reference || ''} de « ${f.client} » sera définitivement supprimée.`,
        onConfirm: () => dispatch({ type: 'payment/delete', id: f.id }),
      },
    });

  const askClearData = () =>
    setModal({
      kind: 'confirm',
      data: {
        title: 'Tout effacer ?',
        message: 'Tous les prospects et paiements seront supprimés. Vos paramètres sont conservés.',
        confirmLabel: 'Tout effacer',
        onConfirm: () => dispatch({ type: 'data/clear' }),
      },
    });

  /* ---------- Prospection des cabinets ---------- */
  const openCabinet = (cabinet) => setModal({ kind: 'cabinet', data: cabinet });

  const askDeleteCabinet = (c) =>
    setModal({
      kind: 'confirm',
      data: {
        title: 'Supprimer ce cabinet ?',
        message: `« ${c.nom} » et son historique seront retirés de la prospection.`,
        onConfirm: () => deleteCabinet(c.id),
      },
    });

  /** Crée un prospect « RDV pris » à partir d'un cabinet (audit calé, essai ou client). */
  const sendCabinetToProspects = (c) => {
    saveCabinet(c);
    const notes = [
      c.tel && `Tél. ${c.tel}`,
      [c.adresse, [c.cp, c.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      c.logiciel && `Logiciel : ${c.logiciel}`,
      c.notes,
    ].filter(Boolean).join('\n');
    dispatch({
      type: 'prospect/save',
      payload: {
        id: uid('p'), nom: c.decideur || c.nom, entreprise: c.nom, secteur: 'Santé', canal: 'Téléphone',
        statut: c.statut === 'client' ? 'converti' : 'rdv_pris', dateContact: todayISO(), notes,
      },
    });
    closeModal();
    navigate('pipeline');
  };

  const exportCabinets = () => {
    const blob = new Blob(['\ufeff' + toCSV(cabinets)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `prospection-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const markFollowedUp = (id) => dispatch({ type: 'prospect/markFollowedUp', id });
  const changeStatus = (id, statut) => dispatch({ type: 'prospect/status', id, statut });

  const handleNavigate = (key) => {
    navigate(key);
    setDrawerOpen(false);
  };

  /* ---------- Compteurs de la sidebar ---------- */
  const counters = useMemo(
    () => ({
      prospection: dueFollowUps(cabinets).length,
      taches: getDueFollowUps(prospects, settings.followUpDays).length,
      paiements: getLatePayments(payments).length,
    }),
    [prospects, payments, settings.followUpDays, cabinets],
  );

  /* ---------- Action principale de la topbar ---------- */
  const newProspectBtn = (
    <button className="btn btn--primary" onClick={() => openProspect(null)}>
      <Icon name="plus" size={16} /> <span className="hide-xs">Nouveau prospect</span>
    </button>
  );
  const topbarAction = {
    dashboard: newProspectBtn,
    prospects: newProspectBtn,
    pipeline: newProspectBtn,
    prospection: (
      <div className="topbar__buttons">
        <a className="btn btn--ghost topbar__secondary" href="/offre.html" target="_blank" rel="noopener noreferrer">
          <Icon name="invoice" size={16} /> Page de l’offre
        </a>
        <button className="btn btn--ghost topbar__secondary" onClick={exportCabinets}>Exporter en CSV</button>
        <button className="btn btn--primary" onClick={() => openCabinet(null)}>
          <Icon name="plus" size={16} /> <span className="hide-xs">Ajouter un cabinet</span>
        </button>
      </div>
    ),
    paiements: (
      <button className="btn btn--primary" onClick={() => openPayment(null)}>
        <Icon name="plus" size={16} /> <span className="hide-xs">Nouvelle facture</span>
      </button>
    ),
  }[page];

  /* ---------- Page active ---------- */
  const shared = { prospects, payments, settings };
  let content;
  switch (page) {
    case 'prospection':
      content = <Prospection cabinets={cabinets} onOpenCabinet={openCabinet} />;
      break;
    case 'taches':
      content = <Tasks {...shared} onMarkFollowedUp={markFollowedUp} onOpenProspect={openProspect} />;
      break;
    case 'prospects':
      content = (
        <Prospects {...shared} onOpenProspect={openProspect} onDeleteProspect={askDeleteProspect} onCreateInvoice={createInvoiceFor} />
      );
      break;
    case 'pipeline':
      content = <Pipeline {...shared} onChangeStatus={changeStatus} onOpenProspect={openProspect} />;
      break;
    case 'paiements':
      content = <Payments {...shared} onOpenPayment={openPayment} onDeletePayment={askDeletePayment} />;
      break;
    case 'parametres':
      content = (
        <Settings
          settings={settings}
          onSave={(payload) => dispatch({ type: 'settings/update', payload })}
          onClearData={askClearData}
        />
      );
      break;
    default:
      content = (
        <Dashboard {...shared} onNavigate={handleNavigate} onMarkFollowedUp={markFollowedUp}
          onOpenProspect={openProspect} onOpenPayment={openPayment} />
      );
  }

  const pageLabel = PAGES.find((p) => p.key === page)?.label;

  return (
    <div className="app">
      <Sidebar
        page={page}
        onNavigate={handleNavigate}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        userName={settings.userName}
        counters={counters}
      />

      <div className="main">
        <Topbar title={pageLabel} subtitle={SUBTITLES[page]} onMenu={() => setDrawerOpen(true)} action={topbarAction} />
        <main className="content">{content}</main>
      </div>

      {/* ---------- Modales ---------- */}
      {modal?.kind === 'prospect' && (
        <ProspectModal
          // la key force un formulaire neuf à chaque ouverture
          key={modal.data?.id || 'new'}
          prospect={modal.data}
          onClose={closeModal}
          onSave={(p) => {
            dispatch({ type: 'prospect/save', payload: p });
            closeModal();
          }}
          onCreateInvoice={(p) => {
            dispatch({ type: 'prospect/save', payload: p });
            createInvoiceFor(p);
          }}
        />
      )}

      {modal?.kind === 'cabinet' && (
        <CabinetModal
          key={modal.data?.id || 'new'}
          cabinet={modal.data}
          onClose={closeModal}
          onSave={(c, opts) => {
            saveCabinet(c);
            if (!opts?.keepOpen) closeModal();
          }}
          onDelete={askDeleteCabinet}
          onSendToProspects={sendCabinetToProspects}
        />
      )}

      {modal?.kind === 'payment' && (
        <PaymentModal
          key={modal.data?.id || `new-${modal.data?.prospectId || ''}`}
          payment={modal.data}
          prospects={prospects}
          currency={settings.currency}
          onClose={closeModal}
          onSave={(f) => {
            dispatch({ type: 'payment/save', payload: f });
            closeModal();
          }}
        />
      )}

      {modal?.kind === 'confirm' && (
        <ConfirmDialog
          {...modal.data}
          onCancel={closeModal}
          onConfirm={() => {
            modal.data.onConfirm();
            closeModal();
          }}
        />
      )}
    </div>
  );
}
