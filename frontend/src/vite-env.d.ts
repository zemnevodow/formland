/// <reference types="vite/client" />

declare module 'viem/chains' {
  export const mainnet: any;
  export const sepolia: any;
  export const polygon: any;
  export const arbitrum: any;
  export const optimism: any;
}

declare module 'viem/siwe' {
  export function createSiweMessage(params: {
    domain: string;
    address: `0x${string}`;
    statement: string;
    uri: string;
    version: string;
    chainId: number;
    nonce: string;
  }): string;
}

declare module 'viem' {
  export type Address = `0x${string}`;
  export type Chain = any;
  export function http(): any;
}

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_WALLETCONNECT_PROJECT_ID: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
