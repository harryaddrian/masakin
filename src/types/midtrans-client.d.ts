declare module "midtrans-client" {
  export class Snap {
    constructor(options: {
      isProduction: boolean;
      serverKey: string;
      clientKey: string;
    });

    createTransaction(parameter: {
      transaction_details: {
        order_id: string;
        gross_amount: number;
      };
      item_details: Array<{
        id: string;
        price: number;
        quantity: number;
        name: string;
      }>;
      customer_details: {
        email: string;
      };
      callbacks: {
        finish: string;
        unfinish: string;
        error: string;
      };
    }): Promise<{ token: string; redirect_url: string }>;

    transaction: {
      status(orderId: string): Promise<{
        order_id: string;
        status_code: string;
        gross_amount: string;
        currency: string;
        transaction_status: string;
        fraud_status?: string;
      }>;
      cancel(orderId: string): Promise<{
        order_id: string;
        gross_amount: string;
        currency: string;
        transaction_status: string;
      }>;
    };
  }
}
