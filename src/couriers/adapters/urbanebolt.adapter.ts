import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import axios, { AxiosInstance } from 'axios';
import {
  CourierAdapter,
  ShipmentResult,
  TrackingResult,
  CancellationResult,
} from '../interfaces/courier-adapter.interface';
import { CourierIntegrationException } from '../../common/exceptions/courier-integration.exception';

@Injectable()
export class UrbaneBoltAdapter implements CourierAdapter {
  private readonly logger = new Logger(UrbaneBoltAdapter.name);
  private axiosInstance: AxiosInstance;
  private token: string | null = null;

  constructor(private readonly appConfig: AppConfigService) {
    const baseURL = this.appConfig.urbaneBolt.baseUrl;
    const timeout = this.appConfig.urbaneBolt.timeoutMs;

    this.axiosInstance = axios.create({
      baseURL,
      timeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async authenticate(): Promise<string> {
    const username = this.appConfig.urbaneBolt.username;
    const password = this.appConfig.urbaneBolt.password;

    try {
      const response = await axios.post(
        `${this.axiosInstance.defaults.baseURL}/auth/getToken/`,
        { username, password },
        { headers: { 'Content-Type': 'application/json' } },
      );

      const token =
        response.data?.access_token ||
        response.data?.token ||
        response.data?.access ||
        response.data?.accessToken ||
        response.data?.data?.token;

      if (!token) {
        throw new Error('Authentication response did not contain a valid token');
      }

      this.token = token;
      return token;
    } catch (error: any) {
      this.logger.error('Failed to authenticate with UrbaneBolt', error.stack);
      throw new CourierIntegrationException(
        'COURIER_AUTH_ERROR',
        'Authentication with courier partner failed',
        HttpStatus.UNAUTHORIZED,
        error.response?.data || error.message,
      );
    }
  }

  private async executeRequest<T>(
    requestFn: (token: string) => Promise<T>,
    retryCount = 0,
  ): Promise<T> {
    const maxRetries = this.appConfig.urbaneBolt.retries;
    const backoffFactor = this.appConfig.urbaneBolt.backoffFactor;

    try {
      if (!this.token) {
        await this.authenticate();
      }
      return await requestFn(this.token!);
    } catch (error: any) {
      // Automatic session recovery: clear cached token and login again upon receiving a 401 error.
      if (
        (error.response?.status === 401 ||
          error.response?.data?.detail?.includes('signature') ||
          error.response?.data?.message?.toLowerCase().includes('unauthorized')) &&
        retryCount === 0
      ) {
        this.token = null;
        return this.executeRequest(requestFn, retryCount + 1);
      }

      // Retry transient 5xx errors or network drops with exponential backoff.
      const isRetryable =
        !error.response ||
        error.response.status >= 500 ||
        error.code === 'ECONNABORTED' ||
        error.code === 'ENOTFOUND';

      if (isRetryable && retryCount < maxRetries) {
        const delay = Math.pow(backoffFactor, retryCount) * 1000;
        this.logger.warn(`UrbaneBolt error. Retrying in ${delay}ms (Attempt ${retryCount + 1}/${maxRetries})...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.executeRequest(requestFn, retryCount + 1);
      }

      const statusCode = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const errorMsg = error.response?.data?.message || error.response?.data?.detail || error.message;

      throw new CourierIntegrationException(
        statusCode >= 500 ? 'COURIER_NETWORK_ERROR' : 'COURIER_API_ERROR',
        `Courier service error: ${statusCode >= 500 ? 'Service temporary unavailable' : errorMsg}`,
        statusCode >= 500 ? HttpStatus.BAD_GATEWAY : HttpStatus.BAD_REQUEST,
        error.response?.data || error.message,
      );
    }
  }

  async createShipment(payload: any): Promise<ShipmentResult> {
    const customerCode = this.appConfig.urbaneBolt.customerCode;

    const urbaneBoltPayload = [
      {
        customerCode: customerCode,
        orderNumber: payload.orderId,
        declaredValue: payload.declaredValue,
        itemDescription: payload.itemDescription,
        collectableValue: payload.collectableValue,
        height: payload.dimensions.height,
        length: payload.dimensions.length,
        pieces: payload.pieces,
        weight: payload.weight,
        breadth: payload.dimensions.breadth,
        serviceType: payload.serviceType,
        payMode: payload.payMode,
        rtnCity: payload.returnAddress?.city || payload.shipper.city,
        rtnName: payload.returnAddress?.name || payload.shipper.name,
        consCity: payload.recipient.city,
        consName: payload.recipient.name,
        rtnEmail: payload.returnAddress?.email || payload.shipper.email,
        rtnState: payload.returnAddress?.state || payload.shipper.state,
        shprCity: payload.shipper.city,
        shprName: payload.shipper.name,
        consEmail: payload.recipient.email,
        consState: payload.recipient.state,
        rtnMobile: Number(payload.returnAddress?.mobile || payload.shipper.mobile),
        shprEmail: payload.shipper.email,
        shprState: payload.shipper.state,
        consMobile: Number(payload.recipient.mobile),
        rtnAddress: payload.returnAddress?.address || payload.shipper.address,
        rtnAddressType: payload.returnAddress?.addressType || 'Seller',
        rtnCountry: payload.returnAddress?.country || payload.shipper.country,
        rtnPincode: Number(payload.returnAddress?.pincode || payload.shipper.pincode),
        shprMobile: Number(payload.shipper.mobile),
        consAddress: payload.recipient.address,
        consAddressType: payload.recipient.addressType || 'Home',
        consCountry: payload.recipient.country,
        consPincode: Number(payload.recipient.pincode),
        invoiceNumber: payload.invoiceNumber,
        invoiceDate: payload.invoiceDate,
        shprAddress: payload.shipper.address,
        shprAddressType: payload.shipper.addressType || 'Seller',
        shprCountry: payload.shipper.country,
        shprPincode: Number(payload.shipper.pincode),
        invoiceValue: payload.invoiceValue,
        itemQuantity: payload.itemQuantity,
      },
    ];

    return this.executeRequest(async (token) => {
      const response = await this.axiosInstance.post(
        '/services/manifest/',
        urbaneBoltPayload,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const resultData = response.data;
      const orderResult = Array.isArray(resultData) ? resultData[0] : resultData;

      if (!orderResult || orderResult.status === 'failed' || orderResult.error) {
        return {
          success: false,
          courierOrderId: '',
          awb: '',
          status: 'FAILED',
          rawRequest: urbaneBoltPayload,
          rawResponse: resultData,
          errorReason: orderResult?.message || orderResult?.error || 'Manifest creation failed',
        };
      }

      const awb = orderResult.awb || orderResult.tracking_number || '';
      const courierOrderId = orderResult.courier_order_id || orderResult.order_number || payload.orderId;

      return {
        success: true,
        courierOrderId,
        awb,
        status: 'CREATED',
        rawRequest: urbaneBoltPayload,
        rawResponse: resultData,
      };
    });
  }

  async trackShipment(awb: string): Promise<TrackingResult> {
    return this.executeRequest(async (token) => {
      const response = await this.axiosInstance.get(
        `/services/tracking-pub/?awb=${awb}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const data = response.data;

      const statusMap: Record<string, string> = {
        manifested: 'CREATED',
        picked_up: 'PICKED_UP',
        in_transit: 'IN_TRANSIT',
        delivered: 'DELIVERED',
        cancelled: 'CANCELLED',
        failed: 'FAILED',
      };

      const courierStatus = data.current_status || data.status || 'manifested';
      const normalizedStatus = statusMap[courierStatus.toLowerCase()] || courierStatus.toUpperCase();

      const trackingHistoryRaw = data.history || data.scans || [];
      const history = trackingHistoryRaw.map((scan: any) => ({
        status: statusMap[scan.status?.toLowerCase()] || scan.status?.toUpperCase() || 'UPDATED',
        location: scan.location || scan.city || '',
        activity: scan.activity || scan.remark || '',
        timestamp: scan.timestamp ? new Date(scan.timestamp) : new Date(),
        rawPayload: scan,
      }));

      return {
        success: true,
        status: normalizedStatus,
        awb,
        history,
        rawPayload: data,
      };
    });
  }

  async cancelShipment(awb: string): Promise<CancellationResult> {
    return this.executeRequest(async (token) => {
      const response = await this.axiosInstance.post(
        '/services/cancel/',
        { awbs: awb },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const data = response.data;
      const isSuccess = data.status === 'success' || !data.error;

      return {
        success: isSuccess,
        awb,
        message: data.message || 'Shipment cancellation processed.',
        rawPayload: data,
      };
    });
  }
}
