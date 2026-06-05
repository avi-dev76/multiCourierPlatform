import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { config } from '../../config/environment.js';
import { CourierToken } from '../../models/courierTokenModel.js';
import { logger } from '../../utils/logger.js';
import { CourierIntegrationError } from '../../utils/error.js';

class UrbaneboltClient {
  private client: AxiosInstance;
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];

  constructor() {
    this.client = axios.create({
      baseURL: config.urbanebolt.apiUrl,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Request Interceptor: Inject bearer token from database
    this.client.interceptors.request.use(
      async (reqConfig: InternalAxiosRequestConfig) => {
        // Skip auth check for auth token endpoint itself
        if (reqConfig.url?.includes('/auth/getToken/')) {
          return reqConfig;
        }

        try {
          const token = await this.getOrRefreshToken();
          reqConfig.headers.set('Authorization', `Bearer ${token}`);
        } catch (err: any) {
          logger.error({
            message: 'Failed to inject auth token in request interceptor',
            error: err.message
          });
        }
        return reqConfig;
      },
      (error) => Promise.reject(error)
    );

    // Response Interceptor: Handle 401 token expiry by re-authenticating and retrying once
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        if (
          error.response &&
          error.response.status === 401 &&
          !originalRequest._retry &&
          !originalRequest.url?.includes('/auth/getToken/')
        ) {
          originalRequest._retry = true;

          if (this.isRefreshing) {
            return new Promise((resolve) => {
              this.subscribeTokenRefresh((token: string) => {
                originalRequest.headers.set('Authorization', `Bearer ${token}`);
                resolve(this.client(originalRequest));
              });
            });
          }

          this.isRefreshing = true;

          try {
            logger.info('Urbanebolt token expired or unauthorized. Re-authenticating...');
            const newToken = await this.refreshAuthToken();
            this.isRefreshing = false;
            this.onTokenRefreshed(newToken);

            originalRequest.headers.set('Authorization', `Bearer ${newToken}`);
            return this.client(originalRequest);
          } catch (refreshError: any) {
            this.isRefreshing = false;
            this.refreshSubscribers = [];
            logger.error({
              message: 'Token re-authentication failed',
              error: refreshError.message
            });
            return Promise.reject(refreshError);
          }
        }

        // Map courier raw errors to normalized error format
        if (error.response) {
          const status = error.response.status;
          const errorData = error.response.data;
          logger.error({
            message: `Urbanebolt API request failed`,
            status,
            data: errorData,
            url: originalRequest.url
          });
          return Promise.reject(
            new CourierIntegrationError(
              `Courier partner integration error (HTTP ${status}): ${JSON.stringify(errorData)}`,
              errorData,
              status
            )
          );
        } else {
          logger.error({
            message: 'Urbanebolt API request failed: network or timeout',
            error: error.message,
            url: originalRequest.url
          });
          return Promise.reject(
            new CourierIntegrationError(
              `Courier partner network / timeout error: ${error.message}`,
              { networkError: true },
              504
            )
          );
        }
      }
    );
  }

  private subscribeTokenRefresh(cb: (token: string) => void) {
    this.refreshSubscribers.push(cb);
  }

  private onTokenRefreshed(token: string) {
    this.refreshSubscribers.forEach((cb) => cb(token));
    this.refreshSubscribers = [];
  }

  /**
   * Retrieves the current stored token from MongoDB.
   * If it's expired or doesn't exist, fetches a new one.
   */
  public async getOrRefreshToken(): Promise<string> {
    const doc = await CourierToken.findOne({ courier: 'urbanebolt' });
    const now = new Date();

    // If token exists and is valid (with 5 min safety buffer), return it
    if (doc && doc.token && doc.expiresAt.getTime() > now.getTime() + 5 * 60 * 1000) {
      return doc.token;
    }

    return this.refreshAuthToken();
  }

  /**
   * Performs real UAT login request to fetch a new token, then persists it to Mongo.
   */
  private async refreshAuthToken(): Promise<string> {
    const url = '/auth/getToken/';
    const requestPayload = {
      username: config.urbanebolt.username,
      password: config.urbanebolt.password
    };

    logger.info({ 
      message: 'Urbanebolt GetToken API Request', 
      endpoint: url,
      requestPayload: { username: requestPayload.username, password: '***' }
    });

    try {
      const response = await this.client.post(url, requestPayload);

      logger.info({
        message: 'Urbanebolt GetToken API Response',
        status: response.status,
        data: { ...response.data, access_token: '***' }
      });

      const token = response.data.access_token;
      if (!token) {
        throw new Error('Authentication response did not return an access_token.');
      }

      // Tokens are typically valid 24h, we use the `expires_in` from the API or default to 23.5h
      const expiresInSec = response.data.expires_in || 86400;
      // Buffer of 30 minutes (1800 seconds)
      const expiresAt = new Date(Date.now() + (expiresInSec - 1800) * 1000);

      await CourierToken.findOneAndUpdate(
        { courier: 'urbanebolt' },
        { token, expiresAt },
        { upsert: true, new: true }
      );

      logger.info('Urbanebolt authentication successful. Token saved to database.');
      return token;
    } catch (err: any) {
      logger.error({ message: 'Urbanebolt authentication token fetch failure', error: err.message });
      throw new CourierIntegrationError(
        `Courier partner authentication failed: ${err.message}`,
        { error: err.message },
        401
      );
    }
  }

  public getAxiosInstance(): AxiosInstance {
    return this.client;
  }
}

export const urbaneboltClient = new UrbaneboltClient();
