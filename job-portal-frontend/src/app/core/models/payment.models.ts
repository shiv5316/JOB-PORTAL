export interface WalletBalance {
  balance: number;
  updatedAt?: string;
}

export interface Transaction {
  id: string;
  type: 'Credit' | 'Debit';
  points: number;
  description: string;
  createdAt: string;
  amountPaid?: number;
  recruiterEmail?: string;
}

export interface UnlockContactRequest {
  jobSeekerId: string;
}

export interface UnlockContactResponse {
  jobSeekerId: string;
  name?: string;
  contactInfo?: {
    email?: string;
    phone?: string;
    linkedIn?: string;
  };
}
