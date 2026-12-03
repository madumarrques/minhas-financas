import React, { useState, useCallback, useEffect } from 'react';
import { ActiveTab, Transaction } from './types/finance';
import { getYearMonth, shiftYearMonth } from './utils/formatters';
import { useFinanceVault } from './hooks/useFinanceVault';
import { LockScreen } from './components/auth/LockScreen';
import { Header } from './components/layout/Header';
import { BottomNav } from './components/layout/BottomNav';
import { DashboardView } from './components/dashboard/DashboardView';
import { StatementView } from './components/transactions/StatementView';
import { ChartsView } from './components/charts/ChartsView';
import { BillsView } from './components/bills/BillsView';
import { AddEntrySheet } from './components/modals/AddEntrySheet';
import { TransactionDetailSheet } from './components/modals/TransactionDetailSheet';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset: () => void },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; onReset: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main style={{ padding: 24, lineHeight: 1.5 }}>
          <div className="card" style={{ padding: 18 }}>
            <small className="t" style={{ display: 'block', marginBottom: 6 }}>
              Aviso de exibição
            </small>
            <p style={{ margin: '0 0 12px', lineHeight: 1.5 }}>
              Houve um erro ao renderizar esta tela. Você pode voltar ao Início sem perder seus dados.
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onReset();
              }}
            >
              Voltar para o Início
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

export function App() {
  const [ym, setYm] = useState<string>(() => getYearMonth(new Date()));
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isAnySheetOpen = isAddOpen || Boolean(selectedTx);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    if (isAnySheetOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isAnySheetOpen]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2400);
  }, []);

  const {
    hasVault,
    isUnlocked,
    state,
    unlockWithPin,
    createVaultWithPin,
    lockNow,
    addTransaction,
    updateTransactionDetails,
    toggleTransactionPaidStatus,
    deleteTransaction,
    togglePayInvoice,
    addCustomPaymentMethod,
    deleteCustomPaymentMethod,
    saveCategoryConfig,
    deleteCategory,
    addBill,
    deleteBill,
    togglePayBill,
    saveCreditCard,
    deleteCreditCard,
    exportBackup,
    importBackup,
    wipeAllData,
  } = useFinanceVault(showToast);

  if (hasVault === null) {
    return null;
  }

  if (!isUnlocked) {
    return (
      <>
        <LockScreen
          hasVault={hasVault}
          onUnlock={unlockWithPin}
          onCreateVault={createVaultWithPin}
          onImportBackup={importBackup}
        />
        <div id="toast" className={toastMessage ? 'o' : ''}>
          {toastMessage}
        </div>
      </>
    );
  }

  const cards = state.cards || [];
  const customCategories = state.customCategories || [];
  const colorOverrides = state.categoryColorOverrides || {};
  const hiddenDefaultCategories = state.hiddenDefaultCategories || [];
  const paidInvoices = state.paidInvoices || {};
  const customPaymentMethods = state.customPaymentMethods || [];

  return (
    <AppErrorBoundary onReset={() => setActiveTab('home')}>
      <Header
        ym={ym}
        onShiftMonth={(offset) => setYm((prev) => shiftYearMonth(prev, offset))}
        onLock={lockNow}
      />

      <main style={{ lineHeight: 1.45, paddingBottom: isAnySheetOpen ? 16 : 84 }}>
        {activeTab === 'home' && (
          <DashboardView
            ym={ym}
            transactions={state.tx || []}
            bills={state.bills || []}
            cards={cards}
            paidInvoices={paidInvoices}
            onTogglePayBill={togglePayBill}
            onTogglePayInvoice={togglePayInvoice}
            onTogglePendingTransaction={toggleTransactionPaidStatus}
            onOpenChartsTab={() => setActiveTab('charts')}
          />
        )}

        {activeTab === 'ext' && (
          <StatementView
            ym={ym}
            transactions={state.tx || []}
            cards={cards}
            onSelectTransaction={(tx) => setSelectedTx(tx)}
          />
        )}

        {activeTab === 'charts' && (
          <ChartsView
            ym={ym}
            transactions={state.tx || []}
            customCategories={customCategories}
            colorOverrides={colorOverrides}
            hiddenDefaultCategories={hiddenDefaultCategories}
          />
        )}

        {activeTab === 'bills' && (
          <BillsView
            bills={state.bills || []}
            cards={cards}
            customCategories={customCategories}
            colorOverrides={colorOverrides}
            hiddenDefaultCategories={hiddenDefaultCategories}
            customPaymentMethods={customPaymentMethods}
            onAddPaymentMethod={addCustomPaymentMethod}
            onDeletePaymentMethod={deleteCustomPaymentMethod}
            onTogglePay={togglePayBill}
            onDeleteBill={deleteBill}
            onSaveCard={saveCreditCard}
            onDeleteCard={deleteCreditCard}
            onSaveCategory={saveCategoryConfig}
            onDeleteCategory={deleteCategory}
            onExportBackup={exportBackup}
            onImportBackup={importBackup}
            onWipeAll={wipeAllData}
            showToast={showToast}
          />
        )}
      </main>

      {!isAnySheetOpen && (
        <BottomNav
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          onOpenAdd={() => setIsAddOpen(true)}
        />
      )}

      <AddEntrySheet
        isOpen={isAddOpen}
        cards={cards}
        customCategories={customCategories}
        colorOverrides={colorOverrides}
        hiddenDefaultCategories={hiddenDefaultCategories}
        customPaymentMethods={customPaymentMethods}
        onAddPaymentMethod={addCustomPaymentMethod}
        onSaveCategory={saveCategoryConfig}
        onClose={() => setIsAddOpen(false)}
        onAddTransaction={addTransaction}
        onAddBill={addBill}
        onAfterSave={(targetTab, targetYm) => {
          if (targetYm) setYm(targetYm);
          if (targetTab === 'bills' || activeTab === 'bills') {
            setActiveTab(targetTab);
          }
        }}
        showToast={showToast}
      />

      <TransactionDetailSheet
        transaction={selectedTx}
        cards={cards}
        customCategories={customCategories}
        colorOverrides={colorOverrides}
        hiddenDefaultCategories={hiddenDefaultCategories}
        customPaymentMethods={customPaymentMethods}
        onClose={() => setSelectedTx(null)}
        onTogglePaidStatus={toggleTransactionPaidStatus}
        onUpdateDetails={updateTransactionDetails}
        onDelete={deleteTransaction}
      />

      <div id="toast" className={toastMessage ? 'o' : ''}>
        {toastMessage}
      </div>
    </AppErrorBoundary>
  );
}

export default App;
