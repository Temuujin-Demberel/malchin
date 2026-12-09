import {defineConfig} from 'vite';
// Both dev and built previews use the local Worker/D1 API, never production data.
const proxy={'/api':{target:'http://127.0.0.1:8787',changeOrigin:true},'/images/uploads':{target:'http://127.0.0.1:8787',changeOrigin:true}};
export default defineConfig({server:{host:'127.0.0.1',port:5173,strictPort:true,proxy},preview:{host:'127.0.0.1',proxy},build:{target:'es2022',rollupOptions:{input:{main:'index.html',components:'components.html'}}}});
