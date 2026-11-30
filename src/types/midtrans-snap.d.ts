type MidtransSnapCallbacks = {
  onSuccess?: (result: Record<string, unknown>) => void;
  onPending?: (result: Record<string, unknown>) => void;
  onError?: (result: Record<string, unknown>) => void;
  onClose?: () => void;
};

declare global {
  interface Window {
    snap?: {
      pay(token: string, callbacks?: MidtransSnapCallbacks): void;
    };
  }
}

export {};
