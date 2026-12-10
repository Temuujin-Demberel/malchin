import {apiRequest} from '../../../shared/client/api.js';
export const getAccount=options=>apiRequest('/api/auth/me',options);
