import { useMemo } from 'react';
import { CreditCard, Transaction } from '../../types/finance';
import { formatCurrency } from '../../utils/formatters';

interface StatementViewProps {
  ym: string;
  transactions: Transaction[];
  cards: CreditCard[];
  onSelectTransaction: (tx: Transaction) => void;
}

export const StatementView: React.FC<StatementViewProps> = ({
  ym,
  transactions,
  cards,
  onSelectTransaction,
}) => {
  const cardMap = useMemo(() => {
    const map: Record<string, CreditCard> = {};
    cards.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [cards]);

  const monthlyList = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(ym))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, ym]
  );

  return (
    <>
      <h2>Extrato</h2>
      <div className="card">
        {monthlyList.length > 0 ? (
          monthlyList.map((t) => {
            const cardName = t.cardId ? cardMap[t.cardId]?.name : undefined;
            return (
              <div key={t.id} className="li" onClick={() => onSelectTransaction(t)}>
                <div className="d">
                  <b>
                    {t.desc}{' '}
                    {t.inst && (
                      <span style={{ fontSize: 12, color: 'var(--mut)', fontWeight: 400 }}>
                        ({t.inst.current}/{t.inst.total})
                      </span>
                    )}
                  </b>
                  <small>
                    {t.date.split('-').reverse().slice(0, 2).join('/')} · {t.cat}
                    {cardName ? ` · ${cardName}` : t.pay ? ` · ${t.pay}` : ''}
                    {t.img ? ' · 📎' : ''}
                  </small>
                </div>
                <span className={t.type === 'in' ? 'ok' : ''}>
                  {t.type === 'in' ? '+' : '−'}
                  {formatCurrency(t.val)}
                </span>
              </div>
            );
          })
        ) : (
          <div className="empty">Sem lançamentos neste mês.</div>
        )}
      </div>
    </>
  );
};
