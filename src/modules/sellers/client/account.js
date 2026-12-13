import { apiRequest } from '../../../shared/client/api.js';
export const getSellerAccount = options => apiRequest('/api/seller-applications/me', options);
