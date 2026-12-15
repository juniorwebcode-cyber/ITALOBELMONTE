import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Erro inesperado na aplicação.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050507] text-[#F2EFE9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#23242C] bg-[#0C0D10] p-8 space-y-4">
            <p className="text-xs tracking-widest uppercase text-[#9E1B24]">Falha de Execução</p>
            <h1 className="font-display text-3xl text-[#F2EFE9]">Algo interrompeu a leitura</h1>
            <p className="text-sm text-[#9C9A94] leading-relaxed">
              Ocorreu um erro ao carregar os dados desta seção. Tente recarregar a página ou verifique sua conexão.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#9E1B24] hover:bg-[#B91C1C] text-[#F2EFE9] text-sm font-medium transition-colors cursor-pointer"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
