/** Public Saved module API. Reuse Catalog's public list view, never its internals. */
import {catalogPage} from '../../catalog/client/index.js';
export {createSavedStore} from './state.js';
export const savedPage=(target,api)=>catalogPage(target,api,true);
