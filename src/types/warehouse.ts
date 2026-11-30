export type UserRole = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN';

export interface User {
  id: number;
  username: string;
  role: UserRole;
  is_active: boolean;
  date_joined?: string;
  last_login?: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location_code: string | null;
  status: 'STORED' | 'UNLOADED';
  loaded_at: string;
  loaded_by_username: string | null;
}

export type LocationState = 'TRANSFER' | 'FREE' | 'OCCUPIED';

export interface WarehouseLocation {
  code: string;
  column: 'A' | 'B' | 'C' | 'D' | 'E';
  row: 1 | 2 | 3 | 4 | 5;
  is_transfer_point: boolean;
  state: LocationState;
  pallet: Pallet | null;
}

export interface WarehouseSummary {
  total_storage: number;
  occupied_count: number;
  free_count: number;
  transfer_point: string;
}

export interface Shuttle {
  identifier: string;
  status: string;
  battery_percentage: number;
  updated_at: string;
}

export interface WarehouseStateResponse {
  grid: WarehouseLocation[];
  summary: WarehouseSummary;
  shuttle: Shuttle | null;
  server_time: string;
}

export interface LoadPalletPayload {
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  destination_location: string;
}

export interface PalletMovement {
  id: number;
  action: 'LOAD' | 'UNLOAD';
  location_code: string;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  performed_by_username: string;
  created_at: string;
}

export interface DailyOccupancyPoint {
  date: string;
  occupied_count: number;
  free_count: number;
  total_capacity: number;
  load_count: number;
  unload_count: number;
  is_today: boolean;
}

export interface AuditorDashboardResponse {
  summary: {
    total_storage: number;
    occupied_count: number;
    free_count: number;
    occupancy_percentage: number;
  };
  history: DailyOccupancyPoint[];
  active_pallets: Pallet[];
  recent_movements: PalletMovement[];
}

export interface CreateUserPayload {
  username: string;
  password: string;
  role: UserRole;
}
