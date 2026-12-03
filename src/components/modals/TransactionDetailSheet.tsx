import { useState, useEffect, useMemo } from 'react';
import {
  CategoryName,
  CreditCard,
  CustomCategoryConfig,
  PaymentStatus,
  Transaction,
} from '../../types/finance';
import {
  buildCategoryMap,
  buildPaymentMethodsList,
} from '../../utils/constants';
import { formatCurrency, parseCurrencyInput } from '../../utils/formatters';

interface TransactionDetailSheetProps {
  transaction: Transaction | null;
  cards: CreditCard[];
  customCategories?: CustomCategoryConfig[];
  colorOverrides?: Record<string, string>;
  hiddenDefaultCategories?: string[];
  customPaymentMethods?: string[];
  onClose: () => void;
  onTogglePaidStatus: (id: string) => Promise<void>;
  onUpdateDetails: (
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
    updateAllGroup?: boolean
  ) => Promise<void>;
  onDelete: (id: string, deleteAllGroup?: boolean) => Promise<void>;
}

export const TransactionDetailSheet: React.FC<TransactionDetailSheetProps> = ({
  transaction,
  cards,
  customCategories = [],
  colorOverrides = {},
  hiddenDefaultCategories = [],
  customPaymentMethods = [],
  onClose,
  onTogglePaidStatus,
  onUpdateDetails,
  onDelete,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editDesc, setEditDesc] = useState('');
  const [editRawVal, setEditRawVal] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPay, setEditPay] = useState<string>('Pix');
  const [editPayStatus, setEditPayStatus] = useState<PaymentStatus>('paid');
  const [selectedCategory, setSelectedCategory] = useState<CategoryName>('Outros');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [applyToAllInstallments, setApplyToAllInstallments] = useState(true);

  const categoryList = useMemo(
    () =>
      Object.keys(
        buildCategoryMap(customCategories, colorOverrides, hiddenDefaultCategories)
      ),
    [customCategories, colorOverrides, hiddenDefaultCategories]
  );

  const paymentMethodsList = useMemo(() => {
    const base = buildPaymentMethodsList(customPaymentMethods);
    if (transaction?.pay && !base.includes(transaction.pay)) {
      return [...base, transaction.pay];
    }
    return base;
  }, [customPaymentMethods, transaction?.pay]);

  useEffect(() => {
    if (transaction) {
      setIsEditing(false);
      setEditDesc(transaction.desc);
      setEditRawVal(String(transaction.val).replace('.', ','));
      setEditDate(transaction.date);
      setEditPay(transaction.pay || 'Pix');
      setEditPayStatus(transaction.payStatus || 'paid');
      setSelectedCategory(transaction.cat === 'Entrada' ? 'Outros' : transaction.cat);
      setSelectedCardId(transaction.cardId || '');
      setApplyToAllInstallments(true);
    }
  }, [transaction]);

  if (!transaction) return null;

  const isExpense = transaction.type === 'out' && transaction.cat !== 'Entrada';
  const currentCard = cards.find((c) => c.id === transaction.cardId);
  const currentStatus: PaymentStatus = transaction.payStatus || 'paid';

  const parsedEditVal = parseCurrencyInput(editRawVal);
  const effectiveVal = parsedEditVal > 0 ? parsedEditVal : transaction.val;
  const effectiveDesc = editDesc.trim() || transaction.desc;
  const effectiveDate = /^\d{4}-\d{2}-\d{2}$/.test(editDate) ? editDate : transaction.date;

  const hasChanges =
    effectiveDesc !== transaction.desc ||
    effectiveVal !== transaction.val ||
    effectiveDate !== transaction.date ||
    (isExpense && editPayStatus !== currentStatus) ||
    (isExpense && selectedCategory !== transaction.cat) ||
    (selectedCardId || '') !== (transaction.cardId || '') ||
    (isExpense && !selectedCardId && editPay !== (transaction.pay || 'Pix'));

  const handleSaveChanges = async () => {
    if (!hasChanges) return;
    await onUpdateDetails(
      transaction.id,
      {
        desc: effectiveDesc,
        val: effectiveVal,
        date: effectiveDate,
        cat: selectedCategory,
        cardId: selectedCardId || undefined,
        pay: selectedCardId ? 'Crédito' : editPay,
        payStatus: editPayStatus,
      },
      Boolean(transaction.gid && applyToAllInstallments)
    );
    setIsEditing(false);
    onClose();
  };

  return (
    <div id="sheet" className="o" onClick={onClose}>
      <div className="in" onClick={(e) => e.stopPropagation()}>
        <small className="k">
          {transaction.cat} · {transaction.date.split('-').reverse().join('/')}
          {transaction.pay ? ` · ${transaction.pay}` : ''}
          {isExpense ? ` · ${currentStatus === 'pending' ? 'A pagar' : 'Pago'}` : ''}
          {currentCard ? ` (${currentCard.name})` : ''}
          {transaction.inst ? ` · Parcela ${transaction.inst.current} de ${transaction.inst.total}` : ''}
        </small>
        <h1 style={{ fontSize: 26, marginTop: 4 }}>{transaction.desc}</h1>
        <p style={{ marginTop: 6 }}>
          {transaction.type === 'in' ? '+' : '−'}
          {formatCurrency(transaction.val)}
        </p>

        {isExpense && (
          <button
            type="button"
            className="btn sec"
            style={{ marginTop: 12 }}
            onClick={async () => {
              await onTogglePaidStatus(transaction.id);
              onClose();
            }}
          >
            {currentStatus === 'pending'
              ? '✓ Confirmar pagamento (marcar como pago)'
              : 'Marcar como a pagar (pendente)'}
          </button>
        )}

        {!isEditing ? (
          <button
            type="button"
            className="btn"
            style={{ marginTop: 10 }}
            onClick={() => setIsEditing(true)}
          >
            Editar lançamento
          </button>
        ) : (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 14,
              border: '1px solid var(--brd)',
            }}
          >
            <small className="t">Editar dados do lançamento</small>

            <label>Descrição</label>
            <input
              className="f"
              maxLength={60}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
            />

            <label>Valor (R$)</label>
            <input
              className="f"
              inputMode="decimal"
              value={editRawVal}
              onChange={(e) => setEditRawVal(e.target.value)}
            />

            <label>Data</label>
            <input
              type="date"
              className="f"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
            />

            {isExpense && (
              <>
                <label>Situação do pagamento</label>
                <div className="seg" style={{ marginBottom: 6 }}>
                  <button
                    type="button"
                    className={editPayStatus === 'paid' ? 'on' : ''}
                    onClick={() => setEditPayStatus('paid')}
                  >
                    Pago
                  </button>
                  <button
                    type="button"
                    className={editPayStatus === 'pending' ? 'on' : ''}
                    onClick={() => setEditPayStatus('pending')}
                  >
                    A pagar
                  </button>
                </div>

                <label>Categoria</label>
                <select
                  className="f"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as CategoryName)}
                >
                  {categoryList.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <label>Forma de pagamento</label>
                <select
                  className="f"
                  value={selectedCardId ? 'Crédito' : editPay}
                  onChange={(e) => {
                    const nextPay = e.target.value;
                    setEditPay(nextPay);
                    if (nextPay !== 'Crédito') {
                      setSelectedCardId('');
                    } else if (!selectedCardId && cards.length > 0) {
                      setSelectedCardId(cards[0].id);
                    }
                  }}
                >
                  {paymentMethodsList.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                {cards.length > 0 && (
                  <>
                    <label>Cartão vinculado</label>
                    <select
                      className="f"
                      value={selectedCardId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedCardId(val);
                        if (val) setEditPay('Crédito');
                      }}
                    >
                      <option value="">Nenhum cartão específico</option>
                      {cards.map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.name} (vence dia {card.dueDay})
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </>
            )}

            {transaction.gid && transaction.inst && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 8,
                  fontSize: 13,
                  textTransform: 'none',
                  letterSpacing: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={applyToAllInstallments}
                  onChange={(e) => setApplyToAllInstallments(e.target.checked)}
                />
                Aplicar categoria/cartão para todas as {transaction.inst.total} parcelas
              </label>
            )}

            <div className="bkp-box" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="btn"
                disabled={!hasChanges}
                onClick={handleSaveChanges}
              >
                Salvar alterações
              </button>
              <button
                type="button"
                className="btn sec"
                onClick={() => setIsEditing(false)}
              >
                Cancelar edição
              </button>
            </div>
          </div>
        )}

        {transaction.img && (
          <img className="thumb" src={transaction.img} alt="Comprovante" />
        )}

        <button
          type="button"
          className="btn s"
          onClick={async () => {
            if (window.confirm('Excluir apenas este lançamento?')) {
              await onDelete(transaction.id, false);
              onClose();
            }
          }}
        >
          {transaction.inst ? 'Excluir apenas esta parcela' : 'Excluir lançamento'}
        </button>

        {transaction.gid && transaction.inst && (
          <button
            type="button"
            className="btn s"
            onClick={async () => {
              if (
                window.confirm(
                  `Excluir todas as ${transaction.inst?.total} parcelas deste gasto?`
                )
              ) {
                await onDelete(transaction.id, true);
                onClose();
              }
            }}
          >
            Excluir todas as {transaction.inst.total} parcelas
          </button>
        )}

        <button type="button" className="btn" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
};
