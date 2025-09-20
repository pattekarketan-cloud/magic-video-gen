import { useState, useCallback } from 'react';

// Define the webhook URLs for 12-second video generation
const WEBHOOK_URLS = [
  'https://ai.kpstructures.com/webhook/0de7b1c0-0136-4873-8ec5-74e1c3ae611d',
  'https://ai.kpstructures.com/webhook/7a7736e1-2631-40ed-baa9-3222491ba340', 
  'https://ai.kpstructures.com/webhook/63f1b4b1-1afb-4725-8bd8-2b81a166f409',
  'https://ai.kpstructures.com/webhook/b0c49e7b-9389-40ff-8022-006366b29d4b',
  'https://ai.kpstructures.com/webhook/5d3ed27d-299e-425e-8781-9f51b63c1ada'
];

interface WebhookState {
  url: string;
  inUse: boolean;
  lastUsed: number;
}

export const use12secWebhookLoadBalancer = () => {
  const [webhooks, setWebhooks] = useState<WebhookState[]>(
    WEBHOOK_URLS.map(url => ({
      url,
      inUse: false,
      lastUsed: 0
    }))
  );

  const getAvailableWebhook = useCallback((): string | null => {
    // Find the first available webhook
    const availableWebhook = webhooks.find(webhook => !webhook.inUse);
    
    if (!availableWebhook) {
      return null; // All webhooks are in use
    }

    // Mark webhook as in use
    setWebhooks(prev => 
      prev.map(webhook => 
        webhook.url === availableWebhook.url 
          ? { ...webhook, inUse: true, lastUsed: Date.now() }
          : webhook
      )
    );

    return availableWebhook.url;
  }, [webhooks]);

  const releaseWebhook = useCallback((webhookUrl: string) => {
    setWebhooks(prev =>
      prev.map(webhook =>
        webhook.url === webhookUrl
          ? { ...webhook, inUse: false }
          : webhook
      )
    );
  }, []);

  const getWebhookStats = useCallback(() => {
    const inUse = webhooks.filter(w => w.inUse).length;
    const available = webhooks.length - inUse;
    
    return {
      total: webhooks.length,
      inUse,
      available,
      isServerOverloaded: available === 0
    };
  }, [webhooks]);

  return {
    getAvailableWebhook,
    releaseWebhook,
    getWebhookStats
  };
};