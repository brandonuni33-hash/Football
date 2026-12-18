import {defineConfig} from 'vite'
export default defineConfig({build:{rollupOptions:{input:{chapter:'index.html',lab:'lab.html',studioBridge:'studio-bridge.html',studioCharacter:'studio-character/index.html',studioAnatomy:'anatomy/index.html'}}}})
