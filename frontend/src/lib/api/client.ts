import { MerchantMindApi } from './types';
import { mockMerchantMindApi } from './mock';
import { liveMerchantMindApi } from './live';

export type ApiMode = 'mock' | 'live';

let currentMode: ApiMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'false' ? 'live' :
  typeof window !== 'undefined' && localStorage.getItem('merchantmind_api_mode')
    ? (localStorage.getItem('merchantmind_api_mode') as ApiMode)
    : (process.env.NEXT_PUBLIC_API_MODE as ApiMode) || 'live';

const listeners = new Set<(mode: ApiMode) => void>();

export function getApiMode(): ApiMode {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'false' ? 'live' : currentMode;
}

export function setApiMode(mode: ApiMode): void {
  currentMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'false' ? 'live' : mode;
  if (typeof window !== 'undefined') {
    localStorage.setItem('merchantmind_api_mode', currentMode);
  }
  // Notify with the effective mode, which differs from the request when demo mode is disabled.
  listeners.forEach((cb) => cb(currentMode));
}

export function subscribeApiMode(cb: (mode: ApiMode) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Delegating MerchantMindApi instance that routes calls to either mock or live implementation
 */
export const merchantmindApi: MerchantMindApi = {
  getHealth: () => (currentMode === 'live' ? liveMerchantMindApi.getHealth() : mockMerchantMindApi.getHealth()),
  getSession: () => (currentMode === 'live' ? liveMerchantMindApi.getSession() : mockMerchantMindApi.getSession()),
  importTransactions: (file: File) =>
    currentMode === 'live' ? liveMerchantMindApi.importTransactions(file) : mockMerchantMindApi.importTransactions(file),
  getTransactions: (params) =>
    currentMode === 'live' ? liveMerchantMindApi.getTransactions(params) : mockMerchantMindApi.getTransactions(params),
  getDashboard: () => (currentMode === 'live' ? liveMerchantMindApi.getDashboard() : mockMerchantMindApi.getDashboard()),
  getAnalytics: () => (currentMode === 'live' ? liveMerchantMindApi.getAnalytics() : mockMerchantMindApi.getAnalytics()),
  getForecast: () => (currentMode === 'live' ? liveMerchantMindApi.getForecast() : mockMerchantMindApi.getForecast()),
  getRecommendation: () =>
    currentMode === 'live' ? liveMerchantMindApi.getRecommendation() : mockMerchantMindApi.getRecommendation(),
  listCampaigns: (status) =>
    currentMode === 'live' ? liveMerchantMindApi.listCampaigns(status) : mockMerchantMindApi.listCampaigns(status),
  getCampaign: (id) => (currentMode === 'live' ? liveMerchantMindApi.getCampaign(id) : mockMerchantMindApi.getCampaign(id)),
  createCampaign: (data) =>
    currentMode === 'live' ? liveMerchantMindApi.createCampaign(data) : mockMerchantMindApi.createCampaign(data),
  approveCampaign: (id) =>
    currentMode === 'live' ? liveMerchantMindApi.approveCampaign(id) : mockMerchantMindApi.approveCampaign(id),
  activateCampaign: (id) =>
    currentMode === 'live' ? liveMerchantMindApi.activateCampaign(id) : mockMerchantMindApi.activateCampaign(id),
  completeCampaign: (id) =>
    currentMode === 'live' ? liveMerchantMindApi.completeCampaign(id) : mockMerchantMindApi.completeCampaign(id),
  simulatePayment: (data) =>
    currentMode === 'live' ? liveMerchantMindApi.simulatePayment(data) : mockMerchantMindApi.simulatePayment(data),
  getRewards: (params) =>
    currentMode === 'live' ? liveMerchantMindApi.getRewards(params) : mockMerchantMindApi.getRewards(params),
  getCampaignReport: (id) =>
    currentMode === 'live' ? liveMerchantMindApi.getCampaignReport(id) : mockMerchantMindApi.getCampaignReport(id),
  getDailySummary: (locale) =>
    currentMode === 'live' ? liveMerchantMindApi.getDailySummary(locale) : mockMerchantMindApi.getDailySummary(locale),
  resetState: () => mockMerchantMindApi.resetState?.(),
};
