/** Public Sellers server API, called in-process within the same Worker. */
import {createReadEndpoint} from '../../../shared/server/http.js';
import {sellerRepository} from './repository.js';
export {publicSellerReadModel} from './repository.js';
export {onboardingAPI,sellerForUser} from './onboarding.js';
export const sellersAPI=createReadEndpoint({collection:'sellers',singular:'seller',repository:sellerRepository});
