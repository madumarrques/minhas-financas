import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles.css';
import App from './App';

const rootEl = document.getElementById('root') || document.body.firstElementChild;

class RootCatcher extends React.Component<
  { children: React.ReactNode },
  { errorMessage: string | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { errorMessage: null };
  }

  static getDerivedStateFromError(err: unknown) {
    const msg =
      err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    return { errorMessage: msg };
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div
          style={{
            padding: 20,
            fontFamily: 'system-ui, -apple-system, sans-serif',
            lineHeight: 1.5,
            maxWidth: 480,
            margin: '24px auto',
          }}
        >
          <h3 style={{ margin: '0 0 8px' }}>Erro detectado na interface</h3>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#555' }}>
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid #2b2620',
              background: '#2b2620',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            Recarregar página
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <RootCatcher>
        <App />
      </RootCatcher>
    </React.StrictMode>
  );
}
