import { useMemo, useState } from 'react';
import {
  Bill,
  CreditCard,
  Transaction,
} from '../../types/finance';
import { getMonthlyInvoices } from '../../utils/invoices';
import {
  formatCurrency,
  getBillStatus,
  getBillStatusLabel,
  getTodayISO,
} from '../../utils/formatters';
import { SummaryCards } from './SummaryCards';

interface DashboardViewProps {
  ym: string;
  transactions: Transaction[];
  bills: Bill[];
  cards: CreditCard[];
  paidInvoices?: Record<string, boolean>;
  onTogglePayBill: (id: string) => void;
  onTogglePayInvoice: (params: {
    invoiceKey: string;
    cardName: string;
    dueYm: string;
    amount: number;
    items: Transaction[];
  }) => void;
  onTogglePendingTransaction: (id: string) => Promise<void>;
  onOpenChartsTab: () => void;
}

function isRealizedExpenseForChart(t: Transaction): boolean {
  if (t.type !== 'out') return false;
  if ((t.payStatus || 'paid') === 'pending') return false;
  if (t.invoicePayKey) return true;
  if (t.pay === 'Crédito' || Boolean(t.cardId)) return false;
  return true;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  ym,
  transactions,
  bills,
  cards,
  paidInvoices = {},
  onTogglePayBill,
  onTogglePayInvoice,
  onTogglePendingTransaction,
  onOpenChartsTab,
}) => {
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const todayISO = useMemo(() => getTodayISO(), []);

  const currentSummary = useMemo(() => {
    const list = transactions.filter((t) => t.date.startsWith(ym));
    const income = list.filter((t) => t.type === 'in').reduce((s, t) => s + t.val, 0);
    const expense = list
      .filter((t) => isRealizedExpenseForChart(t))
      .reduce((s, t) => s + t.val, 0);
    return { income, expense, balance: income - expense };
  }, [transactions, ym]);

  const invoices = useMemo(
    () => getMonthlyInvoices(ym, transactions, cards, todayISO, paidInvoices),
    [ym, transactions, cards, todayISO, paidInvoices]
  );

  const totalInvoices = useMemo(
    () => invoices.reduce((sum, inv) => sum + inv.total, 0),
    [invoices]
  );

  const pendingTransactions = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.date.startsWith(ym) &&
            t.type === 'out' &&
            (t.payStatus || 'paid') === 'pending'
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [transactions, ym]
  );

  const homeBills = useMemo(
    () =>
      bills
        .map((bill) => ({ bill, status: getBillStatus(bill) }))
        .sort(
          (a, b) =>
            Number(a.status.paid) - Number(b.status.paid) || a.status.dd - b.status.dd
        ),
    [bills]
  );

  return (
    <>
      <SummaryCards
        income={currentSummary.income}
        expense={currentSummary.expense}
        balance={currentSummary.balance}
      />

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <small className="t" style={{ marginBottom: 2 }}>
            Análise visual do mês
          </small>
          <div style={{ fontSize: 13, color: 'var(--mut)' }}>
            Gráfico em círculo, categorias e sobra mensal
          </div>
        </div>
        <button
          type="button"
          className="btn sec"
          style={{ marginTop: 0, width: 'auto', padding: '8px 12px', fontSize: 12 }}
          onClick={onOpenChartsTab}
        >
          Ver gráficos →
        </button>
      </div>

      {homeBills.length > 0 && (
        <div className="card">
          <small className="t">Contas a pagar</small>
          {homeBills.map(({ bill, status }) => (
            <div key={bill.id} className="li">
              <button
                type="button"
                className={`chk ${status.paid ? 'on' : ''}`}
                onClick={() => onTogglePayBill(bill.id)}
                aria-label={status.paid ? 'Desmarcar conta paga' : 'Marcar conta como paga'}
              />
              <div className="d" onClick={() => onTogglePayBill(bill.id)}>
                <b>{bill.desc}</b>
                <small className={!status.paid && status.diff < 0 ? 'late' : ''}>
                  Dia {status.dd} · {getBillStatusLabel(status)}
                </small>
              </div>
              <span style={{ fontWeight: 600 }}>{formatCurrency(bill.val)}</span>
            </div>
          ))}
        </div>
      )}

      {pendingTransactions.length > 0 && (
        <div className="card">
          <small className="t">A pagar / Fiado neste mês</small>
          {pendingTransactions.map((item) => (
            <div key={item.id} className="li">
              <button
                type="button"
                className="chk"
                onClick={() => onTogglePendingTransaction(item.id)}
                aria-label="Confirmar pagamento"
              />
              <div className="d" onClick={() => onTogglePendingTransaction(item.id)}>
                <b>
                  {item.desc}
                  {item.inst ? ` (${item.inst.current}/${item.inst.total})` : ''}
                </b>
                <small>
                  {item.date.split('-').reverse().slice(0, 2).join('/')} · {item.cat}
                  {item.pay ? ` · ${item.pay}` : ''} · Toque p/ confirmar pagamento
                </small>
              </div>
              <span style={{ fontWeight: 600 }}>{formatCurrency(item.val)}</span>
            </div>
          ))}
        </div>
      )}

      {invoices.length > 0 && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <small className="t" style={{ marginBottom: 0 }}>
              Faturas do cartão neste mês
            </small>
            {invoices.length > 1 && (
              <small style={{ fontSize: 12, color: 'var(--mut)' }}>
                Total: <b>{formatCurrency(totalInvoices)}</b>
              </small>
            )}
          </div>

          {invoices.map((inv) => {
            const isExpanded = expandedCardId === inv.card.id;
            return (
              <div key={inv.card.id}>
                <div
                  className="li"
                  onClick={() =>
                    setExpandedCardId(isExpanded ? null : inv.card.id)
                  }
                >
                  <button
                    type="button"
                    className={`chk ${inv.isPaid ? 'on' : ''}`}
                    disabled={inv.total <= 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePayInvoice({
                        invoiceKey: inv.invoiceKey,
                        cardName: inv.card.name,
                        dueYm: inv.dueYm,
                        amount: inv.total,
                        items: inv.items,
                      });
                    }}
                    aria-label={inv.isPaid ? 'Desmarcar fatura paga' : 'Marcar fatura como paga'}
                  />
                  <div className="d">
                    <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          backgroundColor: inv.card.color,
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                      {inv.card.name}
                    </b>
                    <small>
                      {inv.isPaid ? 'Paga (no gráfico) · ' : 'Em aberto · '}
                      {inv.card.id !== '__unassigned__'
                        ? `Vence ${inv.dueDateISO.split('-').reverse().slice(0, 2).join('/')} · ${inv.items.length} ${inv.items.length === 1 ? 'lançamento' : 'lançamentos'}`
                        : `${inv.items.length} ${inv.items.length === 1 ? 'lançamento' : 'lançamentos'} sem cartão`}
                    </small>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontWeight: 600 }}>{formatCurrency(inv.total)}</span>
                    <small style={{ display: 'block', fontSize: 11, color: 'var(--mut)' }}>
                      {isExpanded ? 'ocultar ▲' : 'itens ▼'}
                    </small>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    style={{
                      padding: '6px 0 8px 14px',
                      borderLeft: `2px solid ${inv.card.color}`,
                      marginBottom: 8,
                    }}
                  >
                    {inv.items.length > 0 ? (
                      inv.items.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 13,
                            padding: '4px 0',
                            color: 'var(--mut)',
                          }}
                        >
                          <span>
                            {item.date.split('-').reverse().slice(0, 2).join('/')} · {item.desc}
                            {item.inst ? ` (${item.inst.current}/${item.inst.total})` : ''}
                          </span>
                          <span style={{ color: 'var(--txt)' }}>{formatCurrency(item.val)}</span>
                        </div>
                      ))
                    ) : (
                      <small style={{ color: 'var(--mut)' }}>
                        Nenhuma compra lançada nesta fatura até agora.
                      </small>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {transactions.length === 0 && bills.length === 0 && (
        <div className="empty">
          Toque em + para registrar seu primeiro gasto, entrada ou conta fixa.
        </div>
      )}
    </>
  );
};
