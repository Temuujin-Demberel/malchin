/** Public Catalog server API. Repositories stay private to the module. */
import {createReadEndpoint} from '../../../shared/server/http.js';
import {productRepository} from './repository.js';
export const catalogAPI=createReadEndpoint({collection:'products',singular:'product',repository:productRepository});
