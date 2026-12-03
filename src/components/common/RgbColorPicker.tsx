import { useEffect, useState } from 'react';
import { CARD_COLORS, clampRgbChannel, hexToRgb, rgbToHex } from '../../utils/constants';

interface RgbColorPickerProps {
  value: string;
  onChange: (hexColor: string) => void;
}

export const RgbColorPicker: React.FC<RgbColorPickerProps> = ({ value, onChange }) => {
  const initialRgb = hexToRgb(value);
  const [r, setR] = useState<number>(initialRgb.r);
  const [g, setG] = useState<number>(initialRgb.g);
  const [b, setB] = useState<number>(initialRgb.b);

  useEffect(() => {
    const parsed = hexToRgb(value);
    setR(parsed.r);
    setG(parsed.g);
    setB(parsed.b);
  }, [value]);

  const updateChannel = (channel: 'r' | 'g' | 'b', nextRaw: number) => {
    const safe = clampRgbChannel(nextRaw);
    const nextR = channel === 'r' ? safe : r;
    const nextG = channel === 'g' ? safe : g;
    const nextB = channel === 'b' ? safe : b;
    setR(nextR);
    setG(nextG);
    setB(nextB);
    onChange(rgbToHex(nextR, nextG, nextB));
  };

  const currentHex = rgbToHex(r, g, b);

  return (
    <div style={{ marginTop: 6, marginBottom: 8 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          borderRadius: 12,
          border: '1px solid var(--brd)',
          marginBottom: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              backgroundColor: currentHex,
              border: '1px solid rgba(0,0,0,0.12)',
              display: 'inline-block',
              flexShrink: 0,
            }}
          />
          <div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              RGB({r}, {g}, {b})
            </div>
            <div style={{ fontSize: 11, color: 'var(--mut)' }}>{currentHex.toUpperCase()}</div>
          </div>
        </div>
      </div>

      {(['r', 'g', 'b'] as const).map((ch) => {
        const val = ch === 'r' ? r : ch === 'g' ? g : b;
        const label = ch === 'r' ? 'R' : ch === 'g' ? 'G' : 'B';
        const accent = ch === 'r' ? '#d97a7a' : ch === 'g' ? '#6fb384' : '#739fd6';

        return (
          <div
            key={ch}
            style={{
              display: 'grid',
              gridTemplateColumns: '22px 1fr 58px',
              alignItems: 'center',
              gap: 8,
              marginBottom: 6,
            }}
          >
            <strong style={{ fontSize: 12, color: accent }}>{label}</strong>
            <input
              type="range"
              min={0}
              max={255}
              value={val}
              onChange={(e) => updateChannel(ch, Number(e.target.value))}
              style={{ accentColor: accent, cursor: 'pointer' }}
            />
            <input
              type="number"
              min={0}
              max={255}
              className="f"
              style={{ padding: '6px 8px', fontSize: 12, marginTop: 0, textAlign: 'center' }}
              value={val}
              onChange={(e) => updateChannel(ch, Number(e.target.value))}
            />
          </div>
        );
      })}

      <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
        {CARD_COLORS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              const rgb = hexToRgb(preset);
              setR(rgb.r);
              setG(rgb.g);
              setB(rgb.b);
              onChange(preset);
            }}
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              backgroundColor: preset,
              border: currentHex.toLowerCase() === preset.toLowerCase()
                ? '2px solid var(--txt)'
                : '1px solid rgba(0,0,0,0.12)',
              cursor: 'pointer',
            }}
            aria-label={`Cor ${preset}`}
          />
        ))}
      </div>
    </div>
  );
};
