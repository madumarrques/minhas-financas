import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bill,
  CategoryName,
  CreditCard,
  CustomCategoryConfig,
  EncryptedVault,
  FinanceState,
  PaymentStatus,
  Transaction,
} from '../types/finance';
import { deleteStoredVault, getStoredVault, saveStoredVault } from '../services/storage';
import { decryptVault, deriveKey, encryptState, generateSalt } from '../services/crypto';
import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '../utils/constants';
import { generateId, getTodayISO, getYearMonth } from '../utils/formatters';
import { getInstallmentDueDateISO } from '../utils/invoices';

const EMPTY_STATE: FinanceState = {
  tx: [],
  bills: [],
  cards: [],
  customCategories: [],
  categoryColorOverrides: {},
  hiddenDefaultCategories: [],
  paidInvoices: {},
  customPaymentMethods: [],
};

function addMonthsToISO(isoDate: string, monthsToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const safeDay = Math.min(d, lastDay);

  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function useFinanceVault(showToast: (msg: string) => void) {
  const [hasVault, setHasVault] = useState<boolean | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [state, setState] = useState<FinanceState>(EMPTY_STATE);

  const keyRef = useRef<CryptoKey | null>(null);
  const saltRef = useRef<Uint8Array | null>(null);

  const refreshVaultPresence = useCallback(async () => {
    const v = await getStoredVault();
    setHasVault(Boolean(v));
  }, []);

  useEffect(() => {
    refreshVaultPresence();
  }, [refreshVaultPresence]);

  const lockNow = useCallback(() => {
    keyRef.current = null;
    saltRef.current = null;
    setState(EMPTY_STATE);
    setIsUnlocked(false);
  }, []);

  useEffect(() => {
    if (!isUnlocked) return;

    const handleAppClose = () => {
      lockNow();
    };

    window.addEventListener('beforeunload', handleAppClose);
    window.addEventListener('pagehide', handleAppClose);

    return () => {
      window.removeEventListener('beforeunload', handleAppClose);
      window.removeEventListener('pagehide', handleAppClose);
    };
  }, [isUnlocked, lockNow]);

  const persistState = useCallback(
    async (nextState: FinanceState) => {
      if (!keyRef.current || !saltRef.current) return;
      try {
        const normalized: FinanceState = {
          tx: nextState.tx || [],
          bills: nextState.bills || [],
          cards: nextState.cards || [],
          customCategories: nextState.customCategories || [],
          categoryColorOverrides: nextState.categoryColorOverrides || {},
          hiddenDefaultCategories: nextState.hiddenDefaultCategories || [],
          paidInvoices: nextState.paidInvoices || {},
          customPaymentMethods: nextState.customPaymentMethods || [],
        };
        const encrypted = await encryptState(normalized, keyRef.current, saltRef.current);
        await saveStoredVault(encrypted);
        setState(normalized);
        setHasVault(true);
      } catch {
        showToast('Erro ao salvar no dispositivo');
      }
    },
    [showToast]
  );

  const unlockWithPin = async (pin: string): Promise<boolean> => {
    const vault = await getStoredVault();
    if (!vault) return false;
    const { state: decrypted, key, salt } = await decryptVault(vault, pin);
    keyRef.current = key;
    saltRef.current = salt;
    setState({
      tx: decrypted.tx || [],
      bills: decrypted.bills || [],
      cards: decrypted.cards || [],
      customCategories: decrypted.customCategories || [],
      categoryColorOverrides: decrypted.categoryColorOverrides || {},
      hiddenDefaultCategories: decrypted.hiddenDefaultCategories || [],
      paidInvoices: decrypted.paidInvoices || {},
      customPaymentMethods: decrypted.customPaymentMethods || [],
    });
    setIsUnlocked(true);
    return true;
  };

  const createVaultWithPin = async (pin: string): Promise<void> => {
    const salt = generateSalt();
    const key = await deriveKey(pin, salt);
    keyRef.current = key;
    saltRef.current = salt;
    await persistState(EMPTY_STATE);
    setIsUnlocked(true);
  };

  const addTransaction = async (
    tx: Omit<Transaction, 'id'>,
    installments = 1,
    isTotalValue = true
  ) => {
    const linkedCard =
      tx.type === 'out' && tx.cardId
        ? (state.cards || []).find((c) => c.id === tx.cardId)
        : undefined;

    const initialStatus: PaymentStatus = tx.payStatus || 'paid';

    if (installments <= 1 || tx.type !== 'out') {
      const effectiveDate = linkedCard
        ? getInstallmentDueDateISO(tx.date, linkedCard, 0)
        : tx.date;

      const next: FinanceState = {
        ...state,
        tx: [
          ...state.tx,
          {
            ...tx,
            payStatus: initialStatus,
            date: effectiveDate,
            id: generateId(),
          },
        ],
      };
      await persistState(next);
      showToast(initialStatus === 'pending' ? 'Salvo como a pagar depois' : 'Salvo');
      return;
    }

    const groupId = generateId();
    const totalAmount = isTotalValue ? tx.val : tx.val * installments;
    const basePart = Math.floor((totalAmount / installments) * 100) / 100;
    const firstPart = Number((totalAmount - basePart * (installments - 1)).toFixed(2));

    const generated: Transaction[] = [];
    for (let i = 0; i < installments; i++) {
      const installmentDate = linkedCard
        ? getInstallmentDueDateISO(tx.date, linkedCard, i)
        : addMonthsToISO(tx.date, i);

      generated.push({
        ...tx,
        id: generateId(),
        gid: groupId,
        payStatus: initialStatus,
        val: i === 0 ? firstPart : basePart,
        date: installmentDate,
        inst: { current: i + 1, total: installments },
        img: i === 0 ? tx.img : undefined,
      });
    }

    const next: FinanceState = {
      ...state,
      tx: [...state.tx, ...generated],
    };
    await persistState(next);
    showToast(`${installments} parcelas lançadas`);
  };

  const updateTransactionDetails = async (
    id: string,
    updates: {
      desc?: string;
      val?: number;
      date?: string;
      pay?: string;
      payStatus?: PaymentStatus;
      cat: CategoryName;
      cardId?: string;
    },
    updateAllGroup = false
  ) => {
    const target = state.tx.find((t) => t.id === id);
    if (!target) return;

    const newCard = updates.cardId
      ? (state.cards || []).find((c) => c.id === updates.cardId)
      : undefined;

    const nextTx = state.tx.map((t) => {
      const matches =
        updateAllGroup && target.gid ? t.gid === target.gid : t.id === id;
      if (!matches) return t;

      let updatedDate = updates.date ?? t.date;
      if (newCard && t.cardId !== newCard.id && t.type === 'out') {
        const [origY, origM] = updatedDate.split('-').map(Number);
        const lastDay = new Date(origY, origM, 0).getDate();
        const safeDay = Math.min(newCard.dueDay, lastDay);
        const nominal = `${origY}-${String(origM).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
        updatedDate = getInstallmentDueDateISO(
          nominal,
          { ...newCard, closingDay: 32, dueDay: newCard.dueDay },
          0
        );
      }

      const isSingleItem = t.id === id;
      return {
        ...t,
        desc: isSingleItem && updates.desc !== undefined ? updates.desc : t.desc,
        val: isSingleItem && updates.val !== undefined ? updates.val : t.val,
        date: isSingleItem ? updatedDate : t.date,
        payStatus: isSingleItem && updates.payStatus !== undefined ? updates.payStatus : t.payStatus,
        cat: target.type === 'in' ? 'Entrada' : updates.cat,
        cardId: updates.cardId || undefined,
        pay: updates.cardId ? 'Crédito' : updates.pay ?? t.pay,
      };
    });

    await persistState({ ...state, tx: nextTx });
    showToast('Lançamento atualizado');
  };

  const toggleTransactionPaidStatus = async (id: string) => {
    const target = state.tx.find((t) => t.id === id);
    if (!target) return;

    const nextStatus: PaymentStatus =
      (target.payStatus || 'paid') === 'pending' ? 'paid' : 'pending';

    const nextTx = state.tx.map((t) =>
      t.id === id ? { ...t, payStatus: nextStatus } : t
    );

    await persistState({ ...state, tx: nextTx });
    showToast(nextStatus === 'paid' ? 'Marcado como pago' : 'Marcado como a pagar depois');
  };

  const deleteTransaction = async (id: string, deleteAllGroup = false) => {
    const target = state.tx.find((t) => t.id === id);
    if (!target) return;

    const nextTx =
      deleteAllGroup && target.gid
        ? state.tx.filter((t) => t.gid !== target.gid)
        : state.tx.filter((t) => t.id !== id);

    await persistState({ ...state, tx: nextTx });
  };

  const togglePayInvoice = async (params: {
    invoiceKey: string;
    cardName: string;
    dueYm: string;
    amount: number;
    items: Transaction[];
  }) => {
    if (params.amount <= 0) return;

    const currentPaid = { ...(state.paidInvoices || {}) };
    const alreadyPaid = Boolean(currentPaid[params.invoiceKey]);

    if (alreadyPaid) {
      delete currentPaid[params.invoiceKey];
      const nextTx = state.tx.filter((t) => t.invoicePayKey !== params.invoiceKey);
      await persistState({ ...state, paidInvoices: currentPaid, tx: nextTx });
      showToast('Fatura marcada como não paga');
      return;
    }

    currentPaid[params.invoiceKey] = true;

    const perCategory: Record<string, number> = {};
    params.items.forEach((item) => {
      const catKey = item.cat || 'Outros';
      perCategory[catKey] = Number(((perCategory[catKey] || 0) + item.val).toFixed(2));
    });

    const entries = Object.entries(perCategory).filter(([, v]) => v > 0);
    const paymentDate = getTodayISO();
    const newPayments: Transaction[] =
      entries.length > 0
        ? entries.map(([cat, val]) => ({
            id: generateId(),
            type: 'out',
            desc: `Fatura ${params.cardName} (${params.dueYm})`,
            val,
            cat,
            pay: 'Pagamento Fatura',
            payStatus: 'paid',
            date: paymentDate,
            invoicePayKey: params.invoiceKey,
          }))
        : [
            {
              id: generateId(),
              type: 'out',
              desc: `Fatura ${params.cardName} (${params.dueYm})`,
              val: params.amount,
              cat: 'Outros',
              pay: 'Pagamento Fatura',
              payStatus: 'paid',
              date: paymentDate,
              invoicePayKey: params.invoiceKey,
            },
          ];

    await persistState({
      ...state,
      paidInvoices: currentPaid,
      tx: [...state.tx, ...newPayments],
    });
    showToast('Fatura paga e incluída no gráfico');
  };

  const addCustomPaymentMethod = async (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;

    const isDefault = DEFAULT_PAYMENT_METHODS.some(
      (m) => m.toLowerCase() === clean.toLowerCase()
    );
    const currentCustom = state.customPaymentMethods || [];
    const existsCustom = currentCustom.some(
      (m) => m.toLowerCase() === clean.toLowerCase()
    );

    if (isDefault || existsCustom) {
      showToast('Esse meio de pagamento já existe');
      return;
    }

    await persistState({
      ...state,
      customPaymentMethods: [...currentCustom, clean],
    });
    showToast('Meio de pagamento adicionado');
  };

  const deleteCustomPaymentMethod = async (name: string) => {
    const nextCustom = (state.customPaymentMethods || []).filter(
      (m) => m.toLowerCase() !== name.toLowerCase()
    );
    await persistState({
      ...state,
      customPaymentMethods: nextCustom,
    });
    showToast('Meio de pagamento removido');
  };

  const saveCategoryConfig = async (
    params: { originalName?: string; name: string; color: string }
  ) => {
    const cleanName = params.name.trim();
    if (!cleanName) return;

    const currentCustom = state.customCategories || [];
    const currentOverrides = { ...(state.categoryColorOverrides || {}) };
    const currentHidden = new Set(state.hiddenDefaultCategories || []);
    const isDefault = Object.prototype.hasOwnProperty.call(DEFAULT_CATEGORIES, cleanName);

    currentHidden.delete(cleanName);

    let nextCustom: CustomCategoryConfig[];
    let nextTx = [...state.tx];
    let nextBills = [...state.bills];

    if (params.originalName) {
      const oldName = params.originalName;
      const wasDefault = Object.prototype.hasOwnProperty.call(DEFAULT_CATEGORIES, oldName);

      if (oldName !== cleanName) {
        nextTx = nextTx.map((t) => (t.cat === oldName ? { ...t, cat: cleanName } : t));
        nextBills = nextBills.map((b) => (b.cat === oldName ? { ...b, cat: cleanName } : b));
        delete currentOverrides[oldName];
      }

      if (wasDefault) {
        currentOverrides[oldName !== cleanName ? cleanName : oldName] = params.color;
        nextCustom = currentCustom.filter((c) => c.name !== oldName && c.name !== cleanName);
        if (oldName !== cleanName) {
          currentHidden.add(oldName);
          nextCustom.push({ name: cleanName, color: params.color });
        }
      } else {
        const exists = currentCustom.some((c) => c.name === oldName);
        if (exists) {
          nextCustom = currentCustom.map((c) =>
            c.name === oldName ? { name: cleanName, color: params.color } : c
          );
        } else {
          nextCustom = [...currentCustom, { name: cleanName, color: params.color }];
        }
      }
      showToast('Categoria atualizada');
    } else {
      if (isDefault) {
        currentOverrides[cleanName] = params.color;
        nextCustom = currentCustom;
      } else {
        const exists = currentCustom.some(
          (c) => c.name.toLowerCase() === cleanName.toLowerCase()
        );
        if (exists) {
          nextCustom = currentCustom.map((c) =>
            c.name.toLowerCase() === cleanName.toLowerCase()
              ? { name: cleanName, color: params.color }
              : c
          );
        } else {
          nextCustom = [...currentCustom, { name: cleanName, color: params.color }];
        }
      }
      showToast('Categoria salva');
    }

    await persistState({
      ...state,
      tx: nextTx,
      bills: nextBills,
      customCategories: nextCustom,
      categoryColorOverrides: currentOverrides,
      hiddenDefaultCategories: Array.from(currentHidden),
    });
  };

  const deleteCategory = async (name: string) => {
    const isDefault = Object.prototype.hasOwnProperty.call(DEFAULT_CATEGORIES, name);
    const nextCustom = (state.customCategories || []).filter((c) => c.name !== name);
    const nextOverrides = { ...(state.categoryColorOverrides || {}) };
    delete nextOverrides[name];

    const hiddenSet = new Set(state.hiddenDefaultCategories || []);
    if (isDefault) {
      hiddenSet.add(name);
    }

    const fallbackCat = name === 'Outros' ? 'Sem categoria' : 'Outros';
    const nextTx = state.tx.map((t) => (t.cat === name ? { ...t, cat: fallbackCat } : t));
    const nextBills = state.bills.map((b) => (b.cat === name ? { ...b, cat: fallbackCat } : b));

    await persistState({
      ...state,
      tx: nextTx,
      bills: nextBills,
      customCategories: nextCustom,
      categoryColorOverrides: nextOverrides,
      hiddenDefaultCategories: Array.from(hiddenSet),
    });
    showToast('Categoria excluída');
  };

  const addBill = async (bill: Omit<Bill, 'id' | 'paid'>) => {
    const next: FinanceState = {
      ...state,
      bills: [...state.bills, { ...bill, id: generateId(), paid: {} }],
    };
    await persistState(next);
    showToast('Conta fixa salva');
  };

  const deleteBill = async (id: string) => {
    const next: FinanceState = {
      ...state,
      bills: state.bills.filter((b) => b.id !== id),
    };
    await persistState(next);
  };

  const togglePayBill = async (id: string) => {
    const target = state.bills.find((b) => b.id === id);
    if (!target) return;

    const currentYm = getYearMonth(new Date());
    const alreadyPaid = Boolean(target.paid?.[currentYm]);
    let nextTx = [...state.tx];

    const nextBills = state.bills.map((b) => {
      if (b.id !== id) return b;
      const updatedPaid = { ...(b.paid || {}) };
      if (alreadyPaid) {
        delete updatedPaid[currentYm];
      } else {
        updatedPaid[currentYm] = 1;
      }
      return { ...b, paid: updatedPaid };
    });

    if (alreadyPaid) {
      nextTx = nextTx.filter((t) => !(t.bid === id && t.date.startsWith(currentYm)));
    } else {
      nextTx.push({
        id: generateId(),
        type: 'out',
        desc: target.desc,
        val: target.val,
        cat: target.cat,
        payStatus: 'paid',
        date: getTodayISO(),
        bid: id,
      });
    }

    await persistState({ ...state, tx: nextTx, bills: nextBills });
  };

  const saveCreditCard = async (card: Omit<CreditCard, 'id'> & { id?: string }) => {
    const currentCards = state.cards || [];
    let nextCards: CreditCard[];

    if (card.id) {
      nextCards = currentCards.map((c) =>
        c.id === card.id
          ? {
              id: c.id,
              name: card.name,
              closingDay: card.closingDay,
              dueDay: card.dueDay,
              color: card.color,
            }
          : c
      );
      showToast('Cartão atualizado');
    } else {
      nextCards = [
        ...currentCards,
        {
          id: generateId(),
          name: card.name,
          closingDay: card.closingDay,
          dueDay: card.dueDay,
          color: card.color,
        },
      ];
      showToast('Cartão cadastrado');
    }

    await persistState({ ...state, cards: nextCards });
  };

  const deleteCreditCard = async (id: string) => {
    const currentCards = state.cards || [];
    const nextCards = currentCards.filter((c) => c.id !== id);
    const nextTx = state.tx.map((t) => (t.cardId === id ? { ...t, cardId: undefined } : t));
    await persistState({ ...state, cards: nextCards, tx: nextTx });
    showToast('Cartão removido');
  };

  const exportBackup = async () => {
    const vault = await getStoredVault();
    if (!vault) {
      showToast('Nenhum dado para exportar');
      return;
    }
    const blob = new Blob([JSON.stringify(vault)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `minhas-financas-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup criptografado baixado');
  };

  const importBackup = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as EncryptedVault;
    if (!parsed.s || !parsed.i || !parsed.d) {
      throw new Error('Formato de backup inválido');
    }
    await saveStoredVault(parsed);
    await refreshVaultPresence();
    lockNow();
    showToast('Backup restaurado! Digite o PIN dele.');
  };

  const wipeAllData = async () => {
    await deleteStoredVault();
    localStorage.removeItem('vault');
    setHasVault(false);
    lockNow();
  };

  return {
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
  };
}
