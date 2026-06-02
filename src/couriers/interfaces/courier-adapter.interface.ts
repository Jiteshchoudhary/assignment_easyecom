export interface ShipmentResult {
  success: boolean;
  courierOrderId: string;
  awb: string;
  status: string;
  rawRequest: any;
  rawResponse: any;
  errorReason?: string;
}

export interface TrackingHistoryItem {
  status: string;
  location?: string;
  activity?: string;
  timestamp: Date;
  rawPayload?: any;
}

export interface TrackingResult {
  success: boolean;
  status: string;
  awb: string;
  history: TrackingHistoryItem[];
  rawPayload: any;
}

export interface CancellationResult {
  success: boolean;
  awb: string;
  message: string;
  rawPayload: any;
}

export interface CourierAdapter {
  createShipment(payload: any): Promise<ShipmentResult>;
  trackShipment(awb: string): Promise<TrackingResult>;
  cancelShipment(awb: string): Promise<CancellationResult>;
}
