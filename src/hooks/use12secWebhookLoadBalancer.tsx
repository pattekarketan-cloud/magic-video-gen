import { useState, useCallback } from 'react';

// Define the webhook URLs for 12-second video generation
const WEBHOOK_URLS = [
  'https://ai.kpstructures.com/webhook/154969ca-d588-4f3a-918d-314ecbb5242a',
  'https://ai.kpstructures.com/webhook/f57ddc7a-5404-4ac1-8ef1-0d8b9aca9dc2', 
  'https://ai.kpstructures.com/webhook/9694ac7c-368a-4190-820b-5da55cc575b0',
  'https://ai.kpstructures.com/webhook/487b8641-0c23-4c28-9833-7fb3fd002ea7',
  'https://ai.kpstructures.com/webhook/dd6511db-ab05-4a8e-934f-828877a96a57'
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