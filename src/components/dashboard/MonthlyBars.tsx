import { MONTH_NAMES } from '../../utils/constants';
import { formatCurrency } from '../../utils/formatters';

interface MonthlyBarsProps {
  months: string[];
  balances: number[];
}

function getShortMonthLabel(ym: string): string {
  if (typeof ym !== 'string' || !/^\d{4}-\d{2}$/.test(ym)) {
    return ym || '';
  }
  const monthIdx = Number(ym.slice(5, 7)) - 1;
  const monthName = MONTH_NAMES[monthIdx];
  return monthName ? monthName.slice(0, 3) : ym;
}

export const MonthlyBars: React.FC<MonthlyBarsProps> = ({ months, balances }) => {
  const safeMonths = Array.isArray(months) ? months : [];
  const safeBalances = Array.isArray(balances) ? balances : [];
  const maxAbs = Math.max(...safeBalances.map((b) => Math.abs(Number(b) || 0)), 1);

  return (
    <div className="card" style={{ padding: 16 }}>
      <small
        className="t"
        style={{
          display: 'block',
          marginBottom: 14,
          lineHeight: 1.4,
        }}
      >
        Quanto sobrou por mês (últimos 6 meses)
      </small>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(safeMonths.length, 1)}, minmax(0, 1fr))`,
          gap: 8,
          alignItems: 'end',
          paddingTop: 6,
        }}
      >
        {safeMonths.map((monthYm, idx) => {
          const val = Number(safeBalances[idx]) || 0;
          const isPositive = val >= 0;
          const barHeightPx =
            val === 0
              ? 4
              : Math.max(10, Math.round((Math.abs(val) / maxAbs) * 76));
          const shortLabel = getShortMonthLabel(monthYm);
          const barColor = isPositive ? '#6fa87b' : '#d97b72';

          return (
            <div
              key={monthYm || idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                minWidth: 0,
              }}
            >
              <small
                style={{
                  fontSize: 10,
                  lineHeight: 1.2,
                  fontWeight: 600,
                  color: isPositive ? '#4f855b' : '#b8564d',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatCurrency(val)}
              </small>

              <div
                style={{
                  width: '100%',
                  height: 84,
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  padding: '0 4px',
                  borderBottom: '1px solid var(--brd)',
                }}
              >
                <div
                  style={{
                    width: '72%',
                    maxWidth: 28,
                    height: `${barHeightPx}px`,
                    backgroundColor: barColor,
                    borderRadius: '6px 6px 2px 2px',
                    transition: 'height 0.25s ease',
                  }}
                  title={`${shortLabel}: ${formatCurrency(val)}`}
                />
              </div>

              <span
                style={{
                  fontSize: 11,
                  lineHeight: 1.3,
                  color: 'var(--mut)',
                }}
              >
                {shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
