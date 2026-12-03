import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bill,
  CategoryName,
  CreditCard,
  CustomCategoryConfig,
  PaymentMethod,
  PaymentStatus,
  SheetMode,
  Transaction,
} from '../../types/finance';
import { buildCategoryMap, buildPaymentMethodsList } from '../../utils/constants';
import { getInstallmentDueDateISO } from '../../utils/invoices';
import {
  compressImage,
  formatCurrency,
  getTodayISO,
  parseCurrencyInput,
} from '../../utils/formatters';
import { RgbColorPicker } from '../common/RgbColorPicker';

interface AddEntrySheetProps {
  isOpen: boolean;
  cards: CreditCard[];
  customCategories?: CustomCategoryConfig[];
  colorOverrides?: Record<string, string>;
  hiddenDefaultCategories?: string[];
  customPaymentMethods?: string[];
  onAddPaymentMethod: (name: string) => Promise<void>;
  onSaveCategory: (params: {
    originalName?: string;
    name: string;
    color: string;
  }) => Promise<void>;
  onClose: () => void;
  onAddTransaction: (
    tx: Omit<Transaction, 'id'>,
    installments?: number,
    isTotalValue?: boolean
  ) => Promise<void>;
  onAddBill: (bill: Omit<Bill, 'id' | 'paid'>) => Promise<void>;
  onAfterSave: (targetTab: 'home' | 'bills', targetYm?: string) => void;
  showToast: (msg: string) => void;
}

const NON_INSTALLMENT_METHODS = new Set(['pix', 'débito', 'debito', 'dinheiro']);

export const AddEntrySheet: React.FC<AddEntrySheetProps> = ({
  isOpen,
  cards,
  customCategories = [],
  colorOverrides = {},
  hiddenDefaultCategories = [],
  customPaymentMethods = [],
  onAddPaymentMethod,
  onSaveCategory,
  onClose,
  onAddTransaction,
  onAddBill,
  onAfterSave,
  showToast,
}) => {
  const [mode, setMode] = useState<SheetMode>('out');
  const [rawVal, setRawVal] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<CategoryName>('Casa');
  const [isCreatingCat, setIsCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#c3b5e6');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');
  const [payStatus, setPayStatus] = useState<PaymentStatus>('paid');
  const [isCreatingPay, setIsCreatingPay] = useState(false);
  const [newPayName, setNewPayName] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [dateISO, setDateISO] = useState(() => getTodayISO());
  const [dueDay, setDueDay] = useState('');
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [photoName, setPhotoName] = useState<string>('');
  const [installments, setInstallments] = useState<number>(1);
  const [isTotalValue, setIsTotalValue] = useState<boolean>(true);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const categoryList = useMemo(
    () =>
      Object.keys(
        buildCategoryMap(customCategories, colorOverrides, hiddenDefaultCategories)
      ),
    [customCategories, colorOverrides, hiddenDefaultCategories]
  );

  const paymentMethodsList = useMemo(
    () => buildPaymentMethodsList(customPaymentMethods),
    [customPaymentMethods]
  );

  useEffect(() => {
    if (categoryList.length > 0 && !categoryList.includes(category)) {
      setCategory(categoryList[0]);
    }
  }, [categoryList, category]);

  useEffect(() => {
    if (cards.length > 0 && !selectedCardId) {
      setSelectedCardId(cards[0].id);
    }
  }, [cards, selectedCardId]);

  if (!isOpen) return null;

  const supportsInstallments = !NON_INSTALLMENT_METHODS.has(
    paymentMethod.trim().toLowerCase()
  );

  const activeCard =
    paymentMethod === 'Crédito'
      ? cards.find((c) => c.id === selectedCardId) || cards[0]
      : undefined;

  const resetForm = (nextMode: SheetMode) => {
    setMode(nextMode);
    setRawVal('');
    setDesc('');
    setIsCreatingCat(false);
    setNewCatName('');
    setIsCreatingPay(false);
    setNewPayName('');
    setDueDay('');
    setPhoto(undefined);
    setPhotoName('');
    setDateISO(getTodayISO());
    setPaymentMethod('Pix');
    setPayStatus('paid');
    setSelectedCardId(cards[0]?.id || '');
    setInstallments(1);
    setIsTotalValue(true);
  };

  const handleClose = () => {
    resetForm('out');
    onClose();
  };

  const handleCreateCategoryInline = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      showToast('Digite o nome da nova categoria');
      return;
    }
    await onSaveCategory({ name: trimmed, color: newCatColor });
    setCategory(trimmed);
    setNewCatName('');
    setIsCreatingCat(false);
  };

  const handleCreatePaymentInline = async () => {
    const trimmed = newPayName.trim();
    if (!trimmed) {
      showToast('Digite o nome do meio de pagamento');
      return;
    }
    await onAddPaymentMethod(trimmed);
    setPaymentMethod(trimmed);
    setNewPayName('');
    setIsCreatingPay(false);
  };

  const handlePaymentChange = (method: PaymentMethod) => {
    setPaymentMethod(method);
    if (method === 'Crédito' && !selectedCardId && cards.length > 0) {
      setSelectedCardId(cards[0].id);
    }
    const lower = method.trim().toLowerCase();
    if (lower === 'a prazo' || lower === 'fiado') {
      setPayStatus('pending');
    }
    if (NON_INSTALLMENT_METHODS.has(lower)) {
      setInstallments(1);
      setIsTotalValue(true);
    }
  };

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name);
    const compressed = await compressImage(file);
    setPhoto(compressed);
  };

  const parsedVal = parseCurrencyInput(rawVal);
  const isInstallment = mode === 'out' && supportsInstallments && installments > 1;

  const previewFirstDueDate =
    mode === 'out' &&
    paymentMethod === 'Crédito' &&
    activeCard &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateISO)
      ? getInstallmentDueDateISO(dateISO, activeCard, 0)
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(parsedVal > 0)) {
      showToast('Informe um valor válido');
      return;
    }
    const finalDesc = desc.trim() || 'Sem descrição';

    if (mode === 'bill') {
      const day = parseInt(dueDay, 10);
      if (!(day >= 1 && day <= 31)) {
        showToast('Dia de 1 a 31');
        return;
      }
      await onAddBill({ desc: finalDesc, val: parsedVal, day, cat: category });
      resetForm('out');
      onClose();
      onAfterSave('bills');
    } else {
      if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
        showToast('Selecione uma data válida');
        return;
      }

      const finalInstallments =
        mode === 'out' && supportsInstallments ? installments : 1;

      const finalCardId =
        mode === 'out' && paymentMethod === 'Crédito' && activeCard
          ? activeCard.id
          : undefined;

      const targetYmAfterSave =
        previewFirstDueDate ? previewFirstDueDate.slice(0, 7) : dateISO.slice(0, 7);

      await onAddTransaction(
        {
          type: mode,
          desc: finalDesc,
          val: parsedVal,
          cat: mode === 'in' ? 'Entrada' : category,
          pay: mode === 'out' ? paymentMethod : undefined,
          payStatus: mode === 'out' ? payStatus : 'paid',
          cardId: finalCardId,
          date: dateISO,
          img: photo,
        },
        finalInstallments,
        isTotalValue
      );
      resetForm('out');
      onClose();
      onAfterSave('home', targetYmAfterSave);
    }
  };

  return (
    <div id="sheet" className="o" onClick={handleClose}>
      <div className="in" onClick={(e) => e.stopPropagation()} style={{ lineHeight: 1.45 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <small className="t" style={{ margin: 0 }}>
            Novo lançamento
          </small>
          <button
            type="button"
            className="ghost"
            onClick={handleClose}
            style={{ fontSize: 12, padding: '4px 8px' }}
          >
            ✕ Fechar
          </button>
        </div>

        <div className="seg" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={mode === 'out' ? 'on' : ''}
            onClick={() => resetForm('out')}
          >
            Saída
          </button>
          <button
            type="button"
            className={mode === 'in' ? 'on' : ''}
            onClick={() => resetForm('in')}
          >
            Entrada
          </button>
          <button
            type="button"
            className={mode === 'bill' ? 'on' : ''}
            onClick={() => resetForm('bill')}
          >
            Conta fixa
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
              {isInstallment
                ? isTotalValue
                  ? 'Valor total da compra (R$)'
                  : 'Valor de cada parcela (R$)'
                : 'Valor (R$)'}
            </label>
            <input
              className="f"
              style={{ marginTop: 0 }}
              inputMode="decimal"
              placeholder="0,00"
              value={rawVal}
              onChange={(e) => setRawVal(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
              Descrição
            </label>
            <input
              className="f"
              style={{ marginTop: 0 }}
              maxLength={60}
              placeholder={mode === 'in' ? 'Salário' : mode === 'bill' ? 'Aluguel' : 'Mercado'}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>

          {mode !== 'in' && (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 6,
                }}
              >
                <label style={{ margin: 0, lineHeight: 1.35 }}>Categoria</label>
                <button
                  type="button"
                  className="ghost"
                  style={{ fontSize: 11, padding: '2px 4px', lineHeight: 1.3 }}
                  onClick={() => setIsCreatingCat((prev) => !prev)}
                >
                  {isCreatingCat ? 'Cancelar nova' : '+ Nova categoria (RGB)'}
                </button>
              </div>

              {!isCreatingCat ? (
                <select
                  className="f"
                  style={{ marginTop: 0 }}
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryName)}
                >
                  {categoryList.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              ) : (
                <div
                  style={{
                    marginTop: 4,
                    padding: 12,
                    borderRadius: 12,
                    border: '1px solid var(--brd)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div>
                    <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                      Nome da categoria
                    </label>
                    <input
                      className="f"
                      style={{ marginTop: 0 }}
                      maxLength={28}
                      placeholder="Ex: Pets, Viagens, Academia..."
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                      Cor RGB
                    </label>
                    <RgbColorPicker value={newCatColor} onChange={setNewCatColor} />
                  </div>
                  <button
                    type="button"
                    className="btn"
                    style={{ marginTop: 4 }}
                    onClick={handleCreateCategoryInline}
                  >
                    Salvar e selecionar categoria
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'out' && (
            <>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <label style={{ margin: 0, lineHeight: 1.35 }}>Forma de pagamento</label>
                  <button
                    type="button"
                    className="ghost"
                    style={{ fontSize: 11, padding: '2px 4px', lineHeight: 1.3 }}
                    onClick={() => setIsCreatingPay((prev) => !prev)}
                  >
                    {isCreatingPay ? 'Cancelar novo' : '+ Novo meio'}
                  </button>
                </div>

                {isCreatingPay && (
                  <div
                    style={{
                      marginBottom: 10,
                      padding: 12,
                      borderRadius: 12,
                      border: '1px solid var(--brd)',
                    }}
                  >
                    <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                      Nome do meio de pagamento
                    </label>
                    <input
                      className="f"
                      style={{ marginTop: 0 }}
                      maxLength={24}
                      placeholder="Ex: Boleto, Vale-alimentação..."
                      value={newPayName}
                      onChange={(e) => setNewPayName(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn"
                      style={{ marginTop: 8 }}
                      onClick={handleCreatePaymentInline}
                    >
                      Salvar e selecionar
                    </button>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  {paymentMethodsList.map((method) => {
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handlePaymentChange(method)}
                        style={{
                          padding: '8px 13px',
                          borderRadius: 999,
                          fontSize: 12,
                          lineHeight: 1.25,
                          fontWeight: active ? 700 : 500,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          border: active ? '2px solid #2b2620' : '1px solid #d6cec2',
                          backgroundColor: active ? '#2b2620' : '#f7f4ee',
                          color: active ? '#ffffff' : '#2b2620',
                        }}
                      >
                        {active ? `✓ ${method}` : method}
                      </button>
                    );
                  })}
                </div>

                <small
                  className="t"
                  style={{
                    display: 'block',
                    paddingLeft: 2,
                    lineHeight: 1.45,
                  }}
                >
                  Forma selecionada: <b>{paymentMethod}</b>
                </small>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                  Situação do pagamento
                </label>
                <div className="seg" style={{ marginBottom: 6 }}>
                  <button
                    type="button"
                    className={payStatus === 'paid' ? 'on' : ''}
                    onClick={() => setPayStatus('paid')}
                  >
                    Já pago / enviado
                  </button>
                  <button
                    type="button"
                    className={payStatus === 'pending' ? 'on' : ''}
                    onClick={() => setPayStatus('pending')}
                  >
                    A pagar depois
                  </button>
                </div>
                <small
                  className="t"
                  style={{
                    display: 'block',
                    paddingLeft: 2,
                    lineHeight: 1.45,
                  }}
                >
                  {payStatus === 'pending'
                    ? 'Fica como a pagar depois e entra no gráfico quando for pago.'
                    : 'Conta como saída efetiva no mês.'}
                </small>
              </div>

              {paymentMethod === 'Crédito' && cards.length > 0 && (
                <div>
                  <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                    Cartão
                  </label>
                  <select
                    className="f"
                    style={{ marginTop: 0 }}
                    value={activeCard?.id || ''}
                    onChange={(e) => setSelectedCardId(e.target.value)}
                  >
                    {cards.map((card) => (
                      <option key={card.id} value={card.id}>
                        {card.name} (fecha dia {card.closingDay} · vence dia {card.dueDay})
                      </option>
                    ))}
                  </select>
                  {previewFirstDueDate && (
                    <small
                      className="t"
                      style={{
                        display: 'block',
                        paddingLeft: 2,
                        marginTop: 6,
                        lineHeight: 1.45,
                      }}
                    >
                      {isInstallment ? '1ª parcela no vencimento:' : 'Vencimento na fatura:'}{' '}
                      <b>{previewFirstDueDate.split('-').reverse().join('/')}</b>{' '}
                      <span style={{ color: 'var(--mut)' }}>(dia útil ajustado)</span>
                    </small>
                  )}
                </div>
              )}

              {supportsInstallments && (
                <div>
                  <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                    Parcelamento
                  </label>
                  <select
                    className="f"
                    style={{ marginTop: 0 }}
                    value={installments}
                    onChange={(e) => setInstallments(Number(e.target.value))}
                  >
                    <option value={1}>À vista (1x)</option>
                    {Array.from({ length: 23 }, (_, idx) => idx + 2).map((n) => (
                      <option key={n} value={n}>
                        {n}x
                      </option>
                    ))}
                  </select>

                  {installments > 1 && (
                    <div style={{ marginTop: 10 }}>
                      <div className="seg" style={{ marginBottom: 8 }}>
                        <button
                          type="button"
                          className={isTotalValue ? 'on' : ''}
                          onClick={() => setIsTotalValue(true)}
                        >
                          Valor total
                        </button>
                        <button
                          type="button"
                          className={!isTotalValue ? 'on' : ''}
                          onClick={() => setIsTotalValue(false)}
                        >
                          Valor da parcela
                        </button>
                      </div>
                      {parsedVal > 0 && (
                        <small
                          className="t"
                          style={{
                            display: 'block',
                            paddingLeft: 2,
                            lineHeight: 1.45,
                          }}
                        >
                          {isTotalValue
                            ? `Serão ${installments}x de ${formatCurrency(parsedVal / installments)}`
                            : `Total da compra: ${formatCurrency(parsedVal * installments)} (${installments}x)`}
                        </small>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {mode === 'bill' ? (
            <div>
              <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                Dia do vencimento
              </label>
              <input
                className="f"
                style={{ marginTop: 0 }}
                inputMode="numeric"
                maxLength={2}
                placeholder="10"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          ) : (
            <div>
              <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                {mode === 'out' && paymentMethod === 'Crédito' && activeCard
                  ? 'Data da compra'
                  : isInstallment
                    ? 'Data da 1ª parcela'
                    : 'Data'}
              </label>
              <input
                type="date"
                className="f"
                style={{ marginTop: 0 }}
                value={dateISO}
                onChange={(e) => setDateISO(e.target.value)}
              />
            </div>
          )}

          {mode === 'out' && (
            <div>
              <label style={{ display: 'block', marginBottom: 6, lineHeight: 1.35 }}>
                Comprovante (opcional)
              </label>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoPick}
              />
              <button
                type="button"
                className="btn sec"
                style={{
                  marginTop: 0,
                  fontWeight: 400,
                  textAlign: 'left',
                  lineHeight: 1.4,
                }}
                onClick={() => photoInputRef.current?.click()}
              >
                {photo ? `📎 ${photoName || 'Comprovante anexado'}` : 'Selecionar imagem ou tirar foto'}
              </button>
              {photo && <img className="thumb" src={photo} alt="Prévia do comprovante" />}
            </div>
          )}

          <button type="submit" className="btn" style={{ marginTop: 6 }}>
            Salvar
          </button>
          <button
            type="button"
            className="btn s"
            style={{ color: 'var(--mut)', marginTop: 2, marginBottom: 16 }}
            onClick={handleClose}
          >
            Cancelar / Voltar
          </button>
        </form>
      </div>
    </div>
  );
};
