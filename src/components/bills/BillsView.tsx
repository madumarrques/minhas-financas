import { useMemo, useRef, useState } from 'react';
import {
  Bill,
  CreditCard,
  CustomCategoryConfig,
} from '../../types/finance';
import {
  buildCategoryMap,
  buildPaymentMethodsList,
  CARD_COLORS,
  DEFAULT_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
} from '../../utils/constants';
import {
  formatCurrency,
  getBillStatus,
  getBillStatusLabel,
} from '../../utils/formatters';
import { RgbColorPicker } from '../common/RgbColorPicker';

interface BillsViewProps {
  bills: Bill[];
  cards: CreditCard[];
  customCategories?: CustomCategoryConfig[];
  colorOverrides?: Record<string, string>;
  hiddenDefaultCategories?: string[];
  customPaymentMethods?: string[];
  onAddPaymentMethod: (name: string) => Promise<void>;
  onDeletePaymentMethod: (name: string) => Promise<void>;
  onTogglePay: (id: string) => void;
  onDeleteBill: (id: string) => void;
  onSaveCard: (card: Omit<CreditCard, 'id'> & { id?: string }) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
  onSaveCategory: (params: {
    originalName?: string;
    name: string;
    color: string;
  }) => Promise<void>;
  onDeleteCategory: (name: string) => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onWipeAll: () => void;
  showToast: (msg: string) => void;
}

export const BillsView: React.FC<BillsViewProps> = ({
  bills,
  cards,
  customCategories = [],
  colorOverrides = {},
  hiddenDefaultCategories = [],
  customPaymentMethods = [],
  onAddPaymentMethod,
  onDeletePaymentMethod,
  onTogglePay,
  onDeleteBill,
  onSaveCard,
  onDeleteCard,
  onSaveCategory,
  onDeleteCategory,
  onExportBackup,
  onImportBackup,
  onWipeAll,
  showToast,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  // Estado de cartões
  const [isCardFormOpen, setIsCardFormOpen] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | undefined>(undefined);
  const [cardName, setCardName] = useState('');
  const [closingDay, setClosingDay] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [cardColor, setCardColor] = useState(CARD_COLORS[0]);

  // Estado de categorias e paleta RGB
  const [isCatFormOpen, setIsCatFormOpen] = useState(false);
  const [editingCatOriginalName, setEditingCatOriginalName] = useState<string | undefined>(
    undefined
  );
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#c3b5e6');

  // Estado de meios de pagamento
  const [newPayName, setNewPayName] = useState('');

  const categoryEntries = useMemo(
    () =>
      Object.entries(
        buildCategoryMap(customCategories, colorOverrides, hiddenDefaultCategories)
      ),
    [customCategories, colorOverrides, hiddenDefaultCategories]
  );

  const paymentMethods = useMemo(
    () => buildPaymentMethodsList(customPaymentMethods),
    [customPaymentMethods]
  );

  const sortedBills = useMemo(
    () =>
      bills
        .map((bill) => ({ bill, status: getBillStatus(bill) }))
        .sort((a, b) => Number(a.status.paid) - Number(b.status.paid) || a.status.dd - b.status.dd),
    [bills]
  );

  const totalMonthly = useMemo(
    () => bills.reduce((sum, b) => sum + b.val, 0),
    [bills]
  );

  const openNewCardForm = () => {
    setEditingCardId(undefined);
    setCardName('');
    setClosingDay('');
    setDueDay('');
    setCardColor(CARD_COLORS[cards.length % CARD_COLORS.length]);
    setIsCardFormOpen(true);
  };

  const openEditCardForm = (card: CreditCard) => {
    setEditingCardId(card.id);
    setCardName(card.name);
    setClosingDay(String(card.closingDay));
    setDueDay(String(card.dueDay));
    setCardColor(card.color);
    setIsCardFormOpen(true);
  };

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = cardName.trim();
    const cDay = parseInt(closingDay, 10);
    const dDay = parseInt(dueDay, 10);

    if (!trimmedName) {
      showToast('Informe o nome do cartão');
      return;
    }
    if (!(cDay >= 1 && cDay <= 31) || !(dDay >= 1 && dDay <= 31)) {
      showToast('Dias devem ser entre 1 e 31');
      return;
    }

    await onSaveCard({
      id: editingCardId,
      name: trimmedName,
      closingDay: cDay,
      dueDay: dDay,
      color: cardColor,
    });
    setIsCardFormOpen(false);
  };

  const openNewCategoryForm = () => {
    setEditingCatOriginalName(undefined);
    setCatName('');
    setCatColor('#c3b5e6');
    setIsCatFormOpen(true);
  };

  const openEditCategoryForm = (name: string, currentColor: string) => {
    setEditingCatOriginalName(name);
    setCatName(name);
    setCatColor(currentColor);
    setIsCatFormOpen(true);
  };

  const handleCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) {
      showToast('Informe o nome da categoria');
      return;
    }
    await onSaveCategory({
      originalName: editingCatOriginalName,
      name: trimmed,
      color: catColor,
    });
    setIsCatFormOpen(false);
  };

  const handleAddPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPayName.trim();
    if (!trimmed) {
      showToast('Digite o nome do meio de pagamento');
      return;
    }
    await onAddPaymentMethod(trimmed);
    setNewPayName('');
  };

  return (
    <>
      <h2>Cartões de crédito</h2>
      <div className="card">
        {cards.length > 0 ? (
          cards.map((card) => (
            <div key={card.id} className="li">
              <div className="d" onClick={() => openEditCardForm(card)}>
                <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      backgroundColor: card.color,
                      display: 'inline-block',
                    }}
                  />
                  {card.name}
                </b>
                <small>
                  Fecha dia {card.closingDay} · Vence dia {card.dueDay} · Toque para editar cor/dados
                </small>
              </div>
              <button
                type="button"
                className="ghost"
                style={{ fontSize: 12 }}
                onClick={async () => {
                  if (
                    window.confirm(
                      `Remover o cartão "${card.name}"? Os lançamentos existentes não serão apagados.`
                    )
                  ) {
                    await onDeleteCard(card.id);
                  }
                }}
              >
                Remover
              </button>
            </div>
          ))
        ) : (
          <div className="empty" style={{ padding: '12px 0' }}>
            Nenhum cartão cadastrado. Adicione seus cartões para calcular cada fatura automaticamente.
          </div>
        )}

        {!isCardFormOpen ? (
          <button
            type="button"
            className="btn sec"
            style={{ marginTop: 8 }}
            onClick={openNewCardForm}
          >
            + Adicionar cartão
          </button>
        ) : (
          <form
            onSubmit={handleCardSubmit}
            style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--brd)' }}
          >
            <small className="t">{editingCardId ? 'Editar cartão' : 'Novo cartão'}</small>

            <label>Nome do cartão</label>
            <input
              className="f"
              maxLength={30}
              placeholder="Ex: Nubank, Itaú, Inter..."
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label>Dia de fechamento</label>
                <input
                  className="f"
                  inputMode="numeric"
                  maxLength={2}
                  placeholder="Ex: 10"
                  value={closingDay}
                  onChange={(e) => setClosingDay(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <div>
                <label>Dia de vencimento</label>
                <input
                  className="f"
                  inputMode="numeric"
                  maxLength={2}
                  placeholder="Ex: 17"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ''))}
                />
              </div>
            </div>

            <label>Cor do cartão (RGB)</label>
            <RgbColorPicker value={cardColor} onChange={setCardColor} />

            <div className="bkp-box">
              <button type="submit" className="btn">
                {editingCardId ? 'Salvar cartão' : 'Cadastrar cartão'}
              </button>
              <button
                type="button"
                className="btn sec"
                onClick={() => setIsCardFormOpen(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>

      <h2>Meios de pagamento</h2>
      <div className="card">
        {paymentMethods.map((method) => {
          const isDefault = DEFAULT_PAYMENT_METHODS.some(
            (m) => m.toLowerCase() === method.toLowerCase()
          );
          return (
            <div key={method} className="li">
              <div className="d">
                <b>{method}</b>
                <small>{isDefault ? 'Padrão' : 'Personalizado'}</small>
              </div>
              {!isDefault && (
                <button
                  type="button"
                  className="ghost"
                  style={{ fontSize: 12 }}
                  onClick={async () => {
                    await onDeletePaymentMethod(method);
                  }}
                >
                  Excluir
                </button>
              )}
            </div>
          );
        })}

        <form
          onSubmit={handleAddPaymentSubmit}
          style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--brd)' }}
        >
          <label style={{ marginTop: 0 }}>Criar novo meio de pagamento</label>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <input
              className="f"
              style={{ marginTop: 0, flex: 1 }}
              maxLength={24}
              placeholder="Ex: Boleto, Vale-alimentação..."
              value={newPayName}
              onChange={(e) => setNewPayName(e.target.value)}
            />
            <button type="submit" className="btn sec" style={{ marginTop: 0, width: 'auto', padding: '0 14px' }}>
              Adicionar
            </button>
          </div>
        </form>
      </div>

      <h2>Categorias e cores RGB</h2>
      <div className="card">
        {categoryEntries.map(([name, color]) => {
          const isDefault = Object.prototype.hasOwnProperty.call(DEFAULT_CATEGORIES, name);
          return (
            <div key={name} className="li">
              <div className="d" onClick={() => openEditCategoryForm(name, color)}>
                <b style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      backgroundColor: color,
                      border: '1px solid rgba(0,0,0,0.12)',
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  {name}
                </b>
                <small>
                  {color.toUpperCase()} · {isDefault ? 'Padrão' : 'Personalizada'} · Toque p/ editar
                </small>
              </div>
              <button
                type="button"
                className="ghost"
                style={{ fontSize: 12 }}
                onClick={async () => {
                  if (
                    window.confirm(
                      `Excluir a categoria "${name}"? Gastos nela passarão para "Outros".`
                    )
                  ) {
                    await onDeleteCategory(name);
                  }
                }}
              >
                Excluir
              </button>
            </div>
          );
        })}

        {!isCatFormOpen ? (
          <button
            type="button"
            className="btn sec"
            style={{ marginTop: 8 }}
            onClick={openNewCategoryForm}
          >
            + Nova categoria (RGB)
          </button>
        ) : (
          <form
            onSubmit={handleCategorySubmit}
            style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--brd)' }}
          >
            <small className="t">
              {editingCatOriginalName ? `Editar "${editingCatOriginalName}"` : 'Nova categoria'}
            </small>

            <label>Nome da categoria</label>
            <input
              className="f"
              maxLength={28}
              placeholder="Ex: Pets, Viagens, Academia..."
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />

            <label>Cor RGB (0 a 255)</label>
            <RgbColorPicker value={catColor} onChange={setCatColor} />

            <div className="bkp-box">
              <button type="submit" className="btn">
                {editingCatOriginalName ? 'Salvar categoria' : 'Criar categoria'}
              </button>
              <button
                type="button"
                className="btn sec"
                onClick={() => setIsCatFormOpen(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>

      <h2>Contas a pagar</h2>
      <div className="card">
        {sortedBills.length > 0 ? (
          sortedBills.map(({ bill, status }) => (
            <div key={bill.id} className="li">
              <button
                type="button"
                className={`chk ${status.paid ? 'on' : ''}`}
                onClick={() => onTogglePay(bill.id)}
                aria-label="Marcar como paga"
              />
              <div
                className="d"
                onClick={() => {
                  if (window.confirm('Excluir esta conta fixa?')) {
                    onDeleteBill(bill.id);
                  }
                }}
              >
                <b>{bill.desc}</b>
                <small className={!status.paid && status.diff < 0 ? 'late' : ''}>
                  Dia {status.dd} · {getBillStatusLabel(status)}
                </small>
              </div>
              <span>{formatCurrency(bill.val)}</span>
            </div>
          ))
        ) : (
          <div className="empty">
            Nenhuma conta cadastrada. Toque em + e escolha “Conta fixa”.
          </div>
        )}
      </div>

      {sortedBills.length > 0 && (
        <div className="empty">
          Total mensal: {formatCurrency(totalMonthly)} · Toque no nome para excluir
        </div>
      )}

      <div className="card">
        <small className="t">Segurança e backup (criptografado)</small>
        <div className="bkp-box">
          <button type="button" className="btn sec" onClick={onExportBackup}>
            Exportar backup
          </button>
          <button
            type="button"
            className="btn sec"
            onClick={() => fileRef.current?.click()}
          >
            Restaurar backup
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json"
          style={{ display: 'none' }}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (
              !window.confirm(
                'Substituir todos os dados atuais por este backup? (Você precisará do PIN usado quando o backup foi criado.)'
              )
            ) {
              return;
            }
            try {
              await onImportBackup(file);
            } catch {
              showToast('Arquivo de backup inválido.');
            }
          }}
        />
      </div>

      <div style={{ textAlign: 'center', marginTop: 8 }}>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            if (
              window.confirm(
                'Apagar TODOS os dados e o PIN deste aparelho? Esta ação não pode ser desfeita.'
              )
            ) {
              onWipeAll();
            }
          }}
        >
          Apagar todos os dados
        </button>
      </div>
    </>
  );
};
