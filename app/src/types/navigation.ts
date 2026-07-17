export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Receipts: undefined;
  Camera: undefined;
  Settings: undefined;
};

export type ReceiptStackParamList = {
  ReceiptList: undefined;
  ReceiptDetail: { receiptId: string };
  BarcodeScanner: { receiptId?: string };
};
