export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  originalId?: string; // หรือ "ลำดับ" จาก Excel
}

export interface SearchHistory {
  query: string;
  timestamp: number;
  resultsCount: number;
}

export interface AppStats {
  totalRecords: number;
  duplicateNames: number;
  lastUpdated: number | null;
}
