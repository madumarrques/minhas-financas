import { useMemo } from 'react';
import { CustomCategoryConfig, Transaction } from '../../types/finance';
import { getCategoryColor } from '../../utils/constants';
import { formatCurrency, shiftYearMonth } from '../../utils/formatters';
import { MonthlyBars } from '../dashboard/MonthlyBars';

interface ChartsViewProps {
  ym: string;
  transactions: Transaction[];
  customCategories?: CustomCategoryConfig[];
  colorOverrides?: Record<string, string>;
  hiddenDefaultCategories?: string[];
}

function isRealizedExpenseForChart(t: Transaction): boolean {
  if (!t || t.type !== 'out') return false;
  if ((t.payStatus || 'paid') === 'pending') return false;
  if (t.invoicePayKey) return true;
  if (t.pay === 'Crédito' || Boolean(t.cardId)) return false;
  return true;
}

export const ChartsView: React.FC<ChartsViewProps> = ({
  ym,
  transactions = [],
  customCategories = [],
  colorOverrides = {},
  hiddenDefaultCategories = [],
}) => {
  const safeTx = Array.isArray(transactions) ? transactions : [];
  const activeYm = typeof ym === 'string' && ym.length >= 7 ? ym : '2026-01';

  const getMonthSummary = (targetYm: string) => {
    const list = safeTx.filter(
      (t) => t && typeof t.date === 'string' && t.date.startsWith(targetYm)
    );
    const income = list
      .filter((t) => t.type === 'in')
      .reduce((s, t) => s + (Number(t.val) || 0), 0);
    const expense = list
      .filter((t) => isRealizedExpenseForChart(t))
      .reduce((s, t) => s + (Number(t.val) || 0), 0);
    return { income, expense, balance: income - expense };
  };

  const currentSummary = useMemo(
    () => getMonthSummary(activeYm),
    [safeTx, activeYm]
  );

  const categoryStats = useMemo(() => {
    const totals: Record<string, number> = {};
    const counts: Record<string, number> = {};

    safeTx
      .filter(
        (t) =>
          t &&
          typeof t.date === 'string' &&
          t.date.startsWith(activeYm) &&
          isRealizedExpenseForChart(t)
      )
      .forEach((t) => {
        const catName = (t.cat || 'Outros').trim() || 'Outros';
        const amount = Number(t.val) || 0;
        totals[catName] = (totals[catName] || 0) + amount;
        counts[catName] = (counts[catName] || 0) + 1;
      });

    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => ({
        cat,
        val,
        count: counts[cat] || 0,
        pct:
          currentSummary.expense > 0
            ? Math.round((val / currentSummary.expense) * 100)
            : 0,
        color: getCategoryColor(
          cat,
          customCategories,
          colorOverrides,
          hiddenDefaultCategories
        ),
      }));
  }, [
    safeTx,
    activeYm,
    currentSummary.expense,
    customCategories,
    colorOverrides,
    hiddenDefaultCategories,
  ]);

  const last6Months = useMemo(
    () => [-5, -4, -3, -2, -1, 0].map((offset) => shiftYearMonth(activeYm, offset)),
    [activeYm]
  );

  const last6Balances = useMemo(
    () => last6Months.map((m) => getMonthSummary(m).balance),
    [last6Months, safeTx]
  );

  const pendingInMonth = useMemo(
    () =>
      safeTx
        .filter(
          (t) =>
            t &&
            typeof t.date === 'string' &&
            t.date.startsWith(activeYm) &&
            t.type === 'out' &&
            (t.payStatus || 'paid') === 'pending'
        )
        .reduce((s, t) => s + (Number(t.val) || 0), 0),
    [safeTx, activeYm]
  );

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let accumulatedLength = 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 16 }}>
      <h2 style={{ margin: '4px 0 0', lineHeight: 1.35 }}>
        Gráfico de gastos por categoria
      </h2>

      {currentSummary.expense > 0 ? (
        <div className="card" style={{ padding: 16, margin: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              flexWrap: 'wrap',
            }}
          >
            <svg
              width="144"
              height="144"
              viewBox="0 0 144 144"
              style={{ flexShrink: 0 }}
            >
              <circle
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke="#ece6dc"
                strokeWidth="16"
              />
              {categoryStats.map((item) => {
                const fraction = item.val / currentSummary.expense;
                const dash = fraction * circumference;
                const offset = -accumulatedLength;
                accumulatedLength += dash;

                return (
                  <circle
                    key={item.cat}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="16"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    transform="rotate(-90 72 72)"
                  />
                );
              })}
              <text
                x="72"
                y="68"
                textAnchor="middle"
                fontSize="11"
                fill="var(--mut)"
              >
                Total pago
              </text>
              <text
                x="72"
                y="84"
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="var(--txt)"
              >
                {formatCurrency(currentSummary.expense)}
              </text>
            </svg>

            <div
              style={{
                flex: 1,
                minWidth: 165,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {categoryStats.map((item) => (
                <div
                  key={item.cat}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: 13,
                    lineHeight: 1.4,
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      lineHeight: 1.35,
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: item.color,
                        border: '1px solid rgba(0,0,0,0.12)',
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <span>
                      {item.cat} ({item.pct}%)
                    </span>
                  </span>
                  <b style={{ whiteSpace: 'nowrap' }}>{formatCurrency(item.val)}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 16, margin: 0 }}>
          <div
            className="empty"
            style={{ padding: '8px 4px', lineHeight: 1.55, fontSize: 13 }}
          >
            Nenhum gasto pago neste mês para montar o gráfico em círculo.
            {pendingInMonth > 0 && (
              <div style={{ marginTop: 8, lineHeight: 1.5 }}>
                Há <b>{formatCurrency(pendingInMonth)}</b> em compras a pagar depois (entram no
                gráfico assim que forem pagas).
              </div>
            )}
          </div>
        </div>
      )}

      <h2 style={{ margin: '6px 0 0', lineHeight: 1.35 }}>
        Detalhamento por categoria
      </h2>
      <div className="card" style={{ padding: '8px 16px', margin: 0 }}>
        {categoryStats.length > 0 ? (
          categoryStats.map((item) => (
            <div
              key={item.cat}
              className="li"
              style={{ padding: '12px 0', gap: 12 }}
            >
              <div className="d" style={{ gap: 4 }}>
                <b
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    lineHeight: 1.35,
                  }}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      backgroundColor: item.color,
                      border: '1px solid rgba(0,0,0,0.12)',
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <span>{item.cat}</span>
                </b>
                <small style={{ lineHeight: 1.45, color: 'var(--mut)' }}>
                  {item.pct}% do total · {item.count}{' '}
                  {item.count === 1 ? 'lançamento' : 'lançamentos'}
                </small>
              </div>
              <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {formatCurrency(item.val)}
              </span>
            </div>
          ))
        ) : (
          <div
            className="empty"
            style={{ padding: '12px 4px', lineHeight: 1.5, fontSize: 13 }}
          >
            Sem gastos pagos por categoria neste mês.
          </div>
        )}
      </div>

      <h2 style={{ margin: '6px 0 0', lineHeight: 1.35 }}>
        Quanto sobrou por mês
      </h2>
      <MonthlyBars months={last6Months} balances={last6Balances} />
    </div>
  );
};
