import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

const WEBHOOKS_12SEC = [
  'https://ai.kpstructures.com/webhook/0de7b1c0-0136-4873-8ec5-74e1c3ae611d',
  'https://ai.kpstructures.com/webhook/7a7736e1-2631-40ed-baa9-3222491ba340',
  'https://ai.kpstructures.com/webhook/63f1b4b1-1afb-4725-8bd8-2b81a166f409',
  'https://ai.kpstructures.com/webhook/b0c49e7b-9389-40ff-8022-006366b29d4b',
  'https://ai.kpstructures.com/webhook/5d3ed27d-299e-425e-8781-9f51b63c1ada'
];

export const use12secWebhookLoadBalancer = () => {
  const [webhookStatuses, setWebhookStatuses] = useState<WebhookStatus[]>([]);

  useEffect(() => {
    // Initialize webhook statuses
    const initialStatuses = WEBHOOKS_12SEC.map((url, index) => ({
      id: `webhook_12sec_${index}`,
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
    const active12secWebhooks = JSON.parse(localStorage.getItem('active12secWebhooks') || '{}');
    active12secWebhooks[generationId] = {
      webhookUrl,
      startTime: new Date().toISOString()
    };
    localStorage.setItem('active12secWebhooks', JSON.stringify(active12secWebhooks));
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
    const active12secWebhooks = JSON.parse(localStorage.getItem('active12secWebhooks') || '{}');
    delete active12secWebhooks[generationId];
    localStorage.setItem('active12secWebhooks', JSON.stringify(active12secWebhooks));
  };

  const getActiveWebhooksCount = (): number => {
    return webhookStatuses.filter(webhook => webhook.isActive).length;
  };

  const isServerOverloaded = (): boolean => {
    return getActiveWebhooksCount() >= WEBHOOKS_12SEC.length;
  };

  // Clean up old active webhooks (in case of page reload or crash)
  useEffect(() => {
    const cleanupActiveWebhooks = () => {
      const active12secWebhooks = JSON.parse(localStorage.getItem('active12secWebhooks') || '{}');
      const now = new Date();
      const maxDuration = 10 * 60 * 1000; // 10 minutes max

      Object.entries(active12secWebhooks).forEach(([generationId, data]: [string, any]) => {
        const startTime = new Date(data.startTime);
        if (now.getTime() - startTime.getTime() > maxDuration) {
          delete active12secWebhooks[generationId];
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

      localStorage.setItem('active12secWebhooks', JSON.stringify(active12secWebhooks));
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