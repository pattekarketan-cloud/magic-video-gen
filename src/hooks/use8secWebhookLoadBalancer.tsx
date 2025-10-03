import { useState, useEffect } from 'react';

interface WebhookStatus {
  id: string;
  url: string;
  isActive: boolean;
  lastUsed: Date | null;
}

// 8-second video generation webhooks
const WEBHOOKS = [
  'https://ai.kpstructures.com/webhook/279f7931-7eae-4098-a1ea-ff3c2a045122',
  'https://ai.kpstructures.com/webhook/53a55200-fb2d-4dec-88e3-58611d7ee1ed',
  'https://ai.kpstructures.com/webhook/c8354ef7-d6b5-4b7d-ad7f-8733ef7e956e',
  'https://ai.kpstructures.com/webhook/5a0bc10c-17e8-4ea5-a38b-1c49d6ab00ec',
  'https://ai.kpstructures.com/webhook/cfb50916-a26d-497d-b84f-e45fd2036511',
  'https://ai.kpstructures.com/webhook/5dcf7abb-6681-4968-bf5f-517f9d4f41e9',
  'https://ai.kpstructures.com/webhook/a5740d6c-dbaf-4878-9e65-68001b2e66dd',
  'https://ai.kpstructures.com/webhook/d96e68d2-c10c-4061-a7bd-8db47b76f932',
  'https://ai.kpstructures.com/webhook/9e9dcabc-47d1-426b-b2c7-5f4c090be1ef',
  'https://ai.kpstructures.com/webhook/2efd74ba-45ef-481e-8917-75830c952b6c'
];

export const use8secWebhookLoadBalancer = () => {
  const [webhooks, setWebhooks] = useState<WebhookStatus[]>([]);

  useEffect(() => {
    // Initialize webhooks
    const initialWebhooks = WEBHOOKS.map((url, index) => ({
      id: `8sec_webhook_${index}`,
      url,
      isActive: false,
      lastUsed: null
    }));
    setWebhooks(initialWebhooks);

    // Load active webhooks from localStorage
    const savedActiveWebhooks = JSON.parse(localStorage.getItem('active8secWebhooks') || '{}');
    const now = Date.now();
    const maxAge = 10 * 60 * 1000; // 10 minutes

    // Clean up expired webhooks and restore active ones
    const cleanedActiveWebhooks: { [key: string]: { webhookUrl: string; startTime: string } } = {};
    
    Object.entries(savedActiveWebhooks).forEach(([generationId, data]: [string, any]) => {
      const startTime = new Date(data.startTime).getTime();
      if (now - startTime < maxAge) {
        cleanedActiveWebhooks[generationId] = data;
      }
    });

    localStorage.setItem('active8secWebhooks', JSON.stringify(cleanedActiveWebhooks));

    // Mark webhooks as active based on localStorage
    setWebhooks(prev => prev.map(webhook => ({
      ...webhook,
      isActive: Object.values(cleanedActiveWebhooks).some((data: any) => data.webhookUrl === webhook.url)
    })));
  }, []);

  const getAvailableWebhook = (): string | null => {
    const availableWebhook = webhooks.find(webhook => !webhook.isActive);
    return availableWebhook?.url || null;
  };

  const markWebhookActive = (webhookUrl: string, generationId: string) => {
    setWebhooks(prev => 
      prev.map(webhook => 
        webhook.url === webhookUrl 
          ? { ...webhook, isActive: true, lastUsed: new Date() }
          : webhook
      )
    );
    
    // Store in localStorage
    const activeWebhooks = JSON.parse(localStorage.getItem('active8secWebhooks') || '{}');
    activeWebhooks[generationId] = {
      webhookUrl,
      startTime: new Date().toISOString()
    };
    localStorage.setItem('active8secWebhooks', JSON.stringify(activeWebhooks));
  };

  const releaseWebhook = (generationId: string) => {
    // Get webhook URL from localStorage
    const activeWebhooks = JSON.parse(localStorage.getItem('active8secWebhooks') || '{}');
    const webhookData = activeWebhooks[generationId];
    
    if (webhookData) {
      // Mark webhook as inactive
      setWebhooks(prev => 
        prev.map(webhook => 
          webhook.url === webhookData.webhookUrl 
            ? { ...webhook, isActive: false }
            : webhook
        )
      );
      
      // Remove from localStorage
      delete activeWebhooks[generationId];
      localStorage.setItem('active8secWebhooks', JSON.stringify(activeWebhooks));
    }
  };

  const getWebhookStats = () => {
    const activeCount = webhooks.filter(webhook => webhook.isActive).length;
    const totalCount = webhooks.length;
    const isServerOverloaded = activeCount >= totalCount;
    
    return {
      activeCount,
      totalCount,
      availableCount: totalCount - activeCount,
      isServerOverloaded
    };
  };

  return {
    getAvailableWebhook,
    markWebhookActive,
    releaseWebhook,
    getWebhookStats,
    webhooks
  };
};