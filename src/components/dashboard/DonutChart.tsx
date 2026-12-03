import { CustomCategoryConfig } from '../../types/finance';
import { getCategoryColor } from '../../utils/constants';
import { formatCurrency } from '../../utils/formatters';

interface DonutChartProps {
  totalExpense: number;
  categoryTotals: [string, number][];
  customCategories?: CustomCategoryConfig[];
  colorOverrides?: Record<string, string>;
  hiddenDefaultCategories?: string[];
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const DonutChart: React.FC<DonutChartProps> = ({
  totalExpense,
  categoryTotals,
  customCategories = [],
  colorOverrides = {},
  hiddenDefaultCategories = [],
}) => {
  if (totalExpense <= 0 || categoryTotals.length === 0) {
    return null;
  }

  let accumulatedAngle = 0;

  return (
    <div className="card">
      <small className="t">Gastos por categoria</small>
      <div className="donut-wrap">
        <div className="donut">
          <svg viewBox="0 0 132 132">
            <circle
              cx="66"
              cy="66"
              r={RADIUS}
              fill="none"
              stroke="var(--brd)"
              strokeWidth="14"
            />
            {categoryTotals.map(([cat, val]) => {
              const fraction = val / totalExpense;
              const strokeLength = fraction * CIRCUMFERENCE;
              const rotateDeg = accumulatedAngle * 360 - 90;
              accumulatedAngle += fraction;

              return (
                <circle
                  key={cat}
                  cx="66"
                  cy="66"
                  r={RADIUS}
                  fill="none"
                  stroke={getCategoryColor(
                    cat,
                    customCategories,
                    colorOverrides,
                    hiddenDefaultCategories
                  )}
                  strokeWidth="14"
                  strokeDasharray={`${strokeLength} ${CIRCUMFERENCE}`}
                  transform={`rotate(${rotateDeg} 66 66)`}
                />
              );
            })}
          </svg>
          <div className="center">
            <small>Total</small>
            <b>{formatCurrency(totalExpense)}</b>
          </div>
        </div>

        <div className="leg">
          {categoryTotals.map(([cat, val]) => {
            const pct = Math.round((val / totalExpense) * 100);
            return (
              <div key={cat} className="leg-i">
                <i
                  style={{
                    background: getCategoryColor(
                      cat,
                      customCategories,
                      colorOverrides,
                      hiddenDefaultCategories
                    ),
                  }}
                />
                <span>{cat}</span>
                <b>{pct}%</b>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
