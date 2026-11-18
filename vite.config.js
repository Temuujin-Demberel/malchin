import {defineConfig} from 'vite';
export default defineConfig({server:{host:'127.0.0.1',port:5173},preview:{host:'127.0.0.1'},build:{target:'es2022',rollupOptions:{input:{main:'index.html',components:'components.html'}}}});
