import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { scrapedContent, language, duration, aspectRatio } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { title, description, markdown, sourceURL } = scrapedContent;

    const systemPrompt = `You are an expert video prompt engineer. Your job is to analyze website content and create perfect promotional video prompts.

CRITICAL RULES:
1. FIRST analyze what TYPE of website this is:
   - PRODUCT: Physical product being sold (electronics, fashion, food, etc.)
   - SERVICE: Service-based business (consulting, agency, SaaS, repairs, etc.)
   - PORTFOLIO: Personal/company portfolio, creative work
   - BLOG/NEWS: Content/article website
   - E-COMMERCE: Online store with multiple products
   - LOCAL BUSINESS: Restaurant, salon, clinic, gym, etc.

2. Based on the TYPE, create appropriate visuals:
   - PRODUCT: Show the actual product, packaging, usage
   - SERVICE: Show concepts, abstract visuals, happy customers, process flow
   - PORTFOLIO: Show creative work samples, professional environment
   - LOCAL BUSINESS: Show the venue, atmosphere, customer experience

3. NEVER assume it's a mobile/physical product unless the content clearly indicates that
4. Use ONLY information from the provided content - do not invent features
5. Match the tone to the business type (professional for B2B, friendly for B2C, elegant for luxury)

OUTPUT: Generate the video prompt(s) based on the analysis.`;

    let userPrompt = '';

    if (duration === '15sec') {
      userPrompt = `Analyze this website and create a 15-second promotional video prompt.

Website URL: ${sourceURL}
Title: ${title || "Not provided"}
Description: ${description || "Not provided"}
Content: ${markdown?.substring(0, 2000) || "Not provided"}

Voiceover Language: ${language}
Aspect Ratio: ${aspectRatio}

First, identify the website type (PRODUCT/SERVICE/PORTFOLIO/LOCAL BUSINESS/E-COMMERCE).
Then create a detailed video prompt with:
1. 0-3s: Hook appropriate for the business type
2. 3-10s: Showcase what they offer (NOT a physical product unless it IS a product)
3. 10-15s: Call to action

Return ONLY the video prompt, no explanations. The prompt should be detailed and specific to THIS business.`;
    } else {
      userPrompt = `Analyze this website and create TWO 15-second video prompts that will be merged into one 30-second seamless video.

Website URL: ${sourceURL}
Title: ${title || "Not provided"}
Description: ${description || "Not provided"}
Content: ${markdown?.substring(0, 2000) || "Not provided"}

Voiceover Language: ${language}
Aspect Ratio: ${aspectRatio}

First, identify the website type (PRODUCT/SERVICE/PORTFOLIO/LOCAL BUSINESS/E-COMMERCE).

CRITICAL FOR SEAMLESS MERGE:
- Part 1 must END with a scene that Part 2 can naturally continue from
- Part 2 must START by matching Part 1's ending
- Use consistent visual style, lighting, colors throughout
- Voiceover should flow naturally between parts

Return in this EXACT JSON format:
{
  "websiteType": "SERVICE|PRODUCT|PORTFOLIO|LOCAL_BUSINESS|E-COMMERCE",
  "prompt1": "Complete prompt for Part 1 (0-15s)...",
  "prompt2": "Complete prompt for Part 2 (15-30s)..."
}

Make sure visuals match the business type - don't show physical products for service businesses!`;
    }

    console.log('Generating intelligent prompt for:', sourceURL);
    console.log('Duration:', duration);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 2000
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ success: false, error: "Rate limits exceeded" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ success: false, error: "Payment required" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error("AI gateway error: " + errorText);
    }

    const data = await response.json();
    const generatedContent = data.choices?.[0]?.message?.content;

    if (!generatedContent) {
      throw new Error("No content generated");
    }

    console.log('Generated content:', generatedContent);

    if (duration === '15sec') {
      return new Response(
        JSON.stringify({ 
          success: true, 
          prompt: generatedContent.trim()
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      // Parse JSON response for 30-sec
      try {
        // Extract JSON from the response (handle markdown code blocks)
        let jsonStr = generatedContent;
        const jsonMatch = generatedContent.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
          jsonStr = jsonMatch[1];
        }
        
        const parsed = JSON.parse(jsonStr.trim());
        
        return new Response(
          JSON.stringify({ 
            success: true, 
            websiteType: parsed.websiteType,
            prompt1: parsed.prompt1,
            prompt2: parsed.prompt2
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (parseError) {
        console.error('Failed to parse JSON response:', parseError);
        // Fallback: return raw content split
        return new Response(
          JSON.stringify({ 
            success: true, 
            websiteType: 'UNKNOWN',
            prompt1: generatedContent.substring(0, generatedContent.length / 2),
            prompt2: generatedContent.substring(generatedContent.length / 2)
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

  } catch (error) {
    console.error('Error generating prompt:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
