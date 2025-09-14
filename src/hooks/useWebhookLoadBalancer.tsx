import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed',
  'https://ai.kpstructures.com/webhook/7089eed2-4480-45df-b6c3-8e2013fbe255',
  'https://ai.kpstructures.com/webhook/e17676e7-7091-4131-be15-752e08952188',
  'https://ai.kpstructures.com/webhook/be867b5e-ebba-4435-9a5b-f7129b541ffa',
  'https://ai.kpstructures.com/webhook/19abd129-030e-43e3-a254-69239b3d4de6',
  'https://ai.kpstructures.com/webhook/0c8bd776-6855-4242-8de4-c8af2985d304',
  'https://ai.kpstructures.com/webhook/181e6834-5151-4012-8dcb-b966d2d86577',
  'https://ai.kpstructures.com/webhook/8b9ef8d6-fcca-4198-a4f6-8d1d397a0e45',
  'https://ai.kpstructures.com/webhook/4fefb92f-3808-45db-9ef1-1ec8f3dce9ca',
  'https://ai.kpstructures.com/webhook/468b59b7-f3b5-44d6-bdb4-3467fb4a5fe9'
];

export const useWebhookLoadBalancer = () => {
  const [webhookStatuses, setWebhookStatuses] = useState<WebhookStatus[]>([]);

  useEffect(() => {
    // Initialize webhook statuses
    const initialStatuses = WEBHOOKS.map((url, index) => ({
      id: `webhook_${index}`,
      url,
      isActive: false,
      lastUsed: null
    }));
    setWebhookStatuses(initialStatuses);
  }, []);

  const getAvailableWebhook = (): string | null => {
    const availableWebhook = webhookStatuses.find(webhook => !webhook.isActive);
    return availableWebhook?.url || null;
  };

  const markWebhookActive = (webhookUrl: string, generationId: string) => {
    setWebhookStatuses(prev => 
      prev.map(webhook => 
        webhook.url === webhookUrl 
          ? { ...webhook, isActive: true, lastUsed: new Date() }
          : webhook
      )
    );
    
    // Store in localStorage for persistence across page reloads
    const activeWebhooks = JSON.parse(localStorage.getItem('activeWebhooks') || '{}');
    activeWebhooks[generationId] = {
      webhookUrl,
      startTime: new Date().toISOString()
    };
    localStorage.setItem('activeWebhooks', JSON.stringify(activeWebhooks));
  };

  const markWebhookInactive = (webhookUrl: string, generationId: string) => {
    setWebhookStatuses(prev => 
      prev.map(webhook => 
        webhook.url === webhookUrl 
          ? { ...webhook, isActive: false }
          : webhook
      )
    );
    
    // Remove from localStorage
    const activeWebhooks = JSON.parse(localStorage.getItem('activeWebhooks') || '{}');
    delete activeWebhooks[generationId];
    localStorage.setItem('activeWebhooks', JSON.stringify(activeWebhooks));
  };

  const getActiveWebhooksCount = (): number => {
    return webhookStatuses.filter(webhook => webhook.isActive).length;
  };

  const isServerOverloaded = (): boolean => {
    return getActiveWebhooksCount() >= WEBHOOKS.length;
  };

  // Clean up old active webhooks (in case of page reload or crash)
  useEffect(() => {
    const cleanupActiveWebhooks = () => {
      const activeWebhooks = JSON.parse(localStorage.getItem('activeWebhooks') || '{}');
      const now = new Date();
      const maxDuration = 10 * 60 * 1000; // 10 minutes max

      Object.entries(activeWebhooks).forEach(([generationId, data]: [string, any]) => {
        const startTime = new Date(data.startTime);
        if (now.getTime() - startTime.getTime() > maxDuration) {
          delete activeWebhooks[generationId];
          // Mark webhook as inactive
          setWebhookStatuses(prev => 
            prev.map(webhook => 
              webhook.url === data.webhookUrl 
                ? { ...webhook, isActive: false }
                : webhook
            )
          );
        }
      });

      localStorage.setItem('activeWebhooks', JSON.stringify(activeWebhooks));
    };

    // Clean up on mount and set interval for periodic cleanup
    cleanupActiveWebhooks();
    const interval = setInterval(cleanupActiveWebhooks, 60000); // Check every minute

    return () => clearInterval(interval);
  }, []);

  return {
    getAvailableWebhook,
    markWebhookActive,
    markWebhookInactive,
    getActiveWebhooksCount,
    isServerOverloaded,
    webhookStatuses
  };
};