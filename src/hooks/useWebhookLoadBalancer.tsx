import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed',
  'https://ai.kpstructures.com/webhook/8411be6e-e53b-4f0c-94ff-b52f9a2c7140',
  'https://ai.kpstructures.com/webhook/52e57bd2-9c30-4857-86ea-6973ed248a43',
  'https://ai.kpstructures.com/webhook/46b3c6ba-0c05-43f2-af90-36501dee166e',
  'https://ai.kpstructures.com/webhook/e7203059-15ce-48d5-ab05-df32c3bf8db3',
  'https://ai.kpstructures.com/webhook/7cadd6a6-0dde-4783-bc93-1e0141b84d00',
  'https://ai.kpstructures.com/webhook/5801fdbd-1945-4222-98bc-490e6e20a195',
  'https://ai.kpstructures.com/webhook/c4c539b6-0f23-4fdb-8017-51ffa08a0107',
  'https://ai.kpstructures.com/webhook/45d6312d-776d-4df5-9fdc-e95c0b7d022d',
  'https://ai.kpstructures.com/webhook/a5617778-e1ef-4e1e-892f-05b8c79e23d3'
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