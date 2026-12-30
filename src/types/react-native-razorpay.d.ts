declare module 'react-native-razorpay' {
  import type {
    ExternalWalletData,
    PaymentErrorData,
    PaymentSuccessData,
    RazorpayOptions,
  } from 'react-native-razorpay/src/types';

  export default class RazorpayCheckout {
    static open(
      options: RazorpayOptions,
      successCallback?: (data: PaymentSuccessData) => void,
      errorCallback?: (error: PaymentErrorData) => void
    ): Promise<PaymentSuccessData>;

    static onExternalWalletSelection(
      callback: (data: ExternalWalletData) => void
    ): void;
  }
}
