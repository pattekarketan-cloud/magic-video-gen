import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/2695086f-f30a-4bd5-92cb-155600f4e170'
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