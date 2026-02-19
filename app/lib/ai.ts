/**
 * AI Service â€” Google Gemini Flash
 * 
 * Provides AI-powered features for Visibiz AI:
 * - Smart reply suggestions for WhatsApp conversations
 * - Marketing message generation
 * - Contact lead scoring
 * 
 * Uses Google Gemini Flash (free tier: 15 req/min, 1M tokens/day)
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || ''
const GEMINI_API_VERSION = process.env.GEMINI_API_VERSION?.trim() || 'v1'
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com'

// Keep multiple candidates to avoid hard failures when one model is deprecated.
const GEMINI_MODEL_FALLBACKS = [
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-flash-latest',
    'gemini-1.5-pro',
    'gemini-1.5-pro-latest',
]

let cachedWorkingModel: string | null = GEMINI_MODEL || null
let cachedWorkingVersion: string | null = GEMINI_API_VERSION || null

interface GeminiGenerateResponse {
    candidates?: Array<{
        content?: {
            parts?: Array<{
                text?: string
            }>
        }
    }>
    error?: {
        message?: string
    }
}

interface GeminiCallResult {
    success: boolean
    text?: string
    error?: string
    statusCode?: number
    retryAfterSeconds?: number
}

function getCandidateModels(): string[] {
    const models = [
        GEMINI_MODEL,
        ...GEMINI_MODEL_FALLBACKS,
    ].filter(Boolean)

    return [...new Set(models)]
}

function getCandidateVersions(): string[] {
    return [...new Set([GEMINI_API_VERSION, 'v1', 'v1beta'])]
}

function buildGeminiUrl(version: string, model: string): string {
    return `${GEMINI_BASE_URL}/${version}/models/${model}:generateContent`
}

function parseRetryAfterSeconds(message?: string): number | undefined {
    if (!message) return undefined
    const match = message.match(/Please retry in\s+([\d.]+)s/i)
    if (!match) return undefined

    const parsed = Number(match[1])
    if (!Number.isFinite(parsed)) return undefined
    return Math.max(1, Math.ceil(parsed))
}

function isQuotaExceededError(statusCode?: number, error?: string): boolean {
    const errorText = (error || '').toLowerCase()
    return (
        statusCode === 429 ||
        errorText.includes('quota exceeded') ||
        errorText.includes('resource_exhausted')
    )
}

/**
 * Check if the AI service is configured.
 */
export function isAIConfigured(): boolean {
    return !!GEMINI_API_KEY
}

/**
 * Call the Gemini API with a prompt.
 */
async function callGemini(prompt: string, maxTokens: number = 1024): Promise<GeminiCallResult> {
    if (!GEMINI_API_KEY) {
        return { success: false, error: 'GEMINI_API_KEY not configured' }
    }

    const candidateModels = getCandidateModels()
    const candidateVersions = getCandidateVersions()

    const modelsToTry = cachedWorkingModel
        ? [cachedWorkingModel, ...candidateModels.filter(m => m !== cachedWorkingModel)]
        : candidateModels

    const versionsToTry = cachedWorkingVersion
        ? [cachedWorkingVersion, ...candidateVersions.filter(v => v !== cachedWorkingVersion)]
        : candidateVersions

    let lastError = 'API request failed'
    let lastStatusCode: number | undefined
    let lastRetryAfterSeconds: number | undefined

    try {
        for (const version of versionsToTry) {
            for (const model of modelsToTry) {
                const response = await fetch(
                    `${buildGeminiUrl(version, model)}?key=${GEMINI_API_KEY}`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [
                                {
                                    parts: [{ text: prompt }],
                                },
                            ],
                            generationConfig: {
                                maxOutputTokens: maxTokens,
                                temperature: 0.7,
                            },
                        }),
                    }
                )

                let data: GeminiGenerateResponse | null = null
                try {
                    data = await response.json() as GeminiGenerateResponse
                } catch {
                    data = null
                }

                if (!response.ok) {
                    const errorMessage = data?.error?.message || `API request failed (HTTP ${response.status})`
                    lastError = errorMessage
                    lastStatusCode = response.status
                    lastRetryAfterSeconds = parseRetryAfterSeconds(errorMessage)

                    // Model/version not found: try next candidate.
                    if (response.status === 404) {
                        continue
                    }

                    console.error(`[AI] Gemini API error (${version}/${model}):`, data || errorMessage)
                    return {
                        success: false,
                        error: errorMessage,
                        statusCode: response.status,
                        retryAfterSeconds: lastRetryAfterSeconds,
                    }
                }

                const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
                if (!text) {
                    return { success: false, error: 'No response from AI' }
                }

                // Cache first successful model/version to reduce retries next calls.
                cachedWorkingModel = model
                cachedWorkingVersion = version
                return { success: true, text }
            }
        }

        return {
            success: false,
            error: lastError,
            statusCode: lastStatusCode,
            retryAfterSeconds: lastRetryAfterSeconds,
        }
    } catch (error) {
        console.error('[AI] Error calling Gemini:', error)
        return { success: false, error: 'Failed to connect to AI service' }
    }
}

// â”€â”€â”€ Smart Reply Suggestions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface ReplySuggestion {
    text: string
    tone: 'professional' | 'friendly' | 'promotional'
}

interface SuggestRepliesResponse {
    success: boolean
    suggestions?: ReplySuggestion[]
    error?: string
    statusCode?: number
    retryAfterSeconds?: number
    fallbackUsed?: boolean
}

function normalizeReplyText(input: string, maxLength: number): string {
    const cleaned = input.replace(/\s+/g, ' ').trim()
    if (!cleaned) return ''
    return cleaned.length <= maxLength ? cleaned : `${cleaned.slice(0, maxLength - 3)}...`
}

function buildReplyFallback(
    messages: Array<{ role: 'client' | 'business'; content: string }>
): ReplySuggestion[] {
    const lastClientMessage = [...messages].reverse().find(m => m.role === 'client')?.content || 'votre demande'
    const topic = normalizeReplyText(lastClientMessage, 60)

    return [
        {
            text: normalizeReplyText(
                `Merci pour votre message. Nous revenons vite avec les details sur "${topic}".`,
                160
            ),
            tone: 'professional',
        },
        {
            text: normalizeReplyText(
                'Merci pour votre message. Dites-nous ce que vous cherchez et on vous aide tout de suite.',
                160
            ),
            tone: 'friendly',
        },
        {
            text: normalizeReplyText(
                'Bonne nouvelle: nous avons une offre disponible. Ecrivez-nous ici pour reserver au meilleur prix.',
                160
            ),
            tone: 'promotional',
        },
    ]
}

/**
 * Generate 3 reply suggestions based on conversation context.
 * 
 * @param messages - Recent messages in the conversation
 * @param businessContext - Business info for personalization
 */
export async function suggestReplies(
    messages: Array<{ role: 'client' | 'business'; content: string }>,
    businessContext?: { name?: string; type?: string }
): Promise<SuggestRepliesResponse> {
    const conversationText = messages
        .map(m => `${m.role === 'client' ? 'Client' : 'Vous'}: ${m.content}`)
        .join('\n')

    const businessInfo = businessContext
        ? `Vous Ãªtes "${businessContext.name || 'une entreprise'}", ${businessContext.type || 'un commerce'} basÃ© au Togo.`
        : 'Vous Ãªtes un commerce basÃ© au Togo.'

    const prompt = `${businessInfo}

Voici la conversation WhatsApp avec un client :

${conversationText}

GÃ©nÃ¨re exactement 3 suggestions de rÃ©ponse courtes (max 160 caractÃ¨res chacune) en franÃ§ais. 
Une rÃ©ponse professionnelle, une amicale, et une promotionnelle.

RÃ©ponds UNIQUEMENT avec du JSON valide, sans aucun texte avant ou aprÃ¨s :
[
  {"text": "...", "tone": "professional"},
  {"text": "...", "tone": "friendly"},
  {"text": "...", "tone": "promotional"}
]`

    const result = await callGemini(prompt, 512)

    if (!result.success || !result.text) {
        if (isQuotaExceededError(result.statusCode, result.error)) {
            return {
                success: true,
                suggestions: buildReplyFallback(messages),
                fallbackUsed: true,
                retryAfterSeconds: result.retryAfterSeconds,
            }
        }

        return {
            success: false,
            error: result.error,
            statusCode: result.statusCode,
            retryAfterSeconds: result.retryAfterSeconds,
        }
    }

    try {
        // Extract JSON from response (handle markdown code blocks)
        const jsonStr = result.text.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
        const suggestions = JSON.parse(jsonStr) as ReplySuggestion[]
        return { success: true, suggestions }
    } catch {
        console.error('[AI] Failed to parse reply suggestions:', result.text)
        return {
            success: true,
            suggestions: buildReplyFallback(messages),
            fallbackUsed: true,
        }
    }
}

// â”€â”€â”€ Marketing Message Generator â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface MarketingMessageResult {
    message: string
    hashtags: string[]
    callToAction: string
}

interface MarketingGenerationResponse {
    success: boolean
    result?: MarketingMessageResult
    error?: string
    statusCode?: number
    retryAfterSeconds?: number
    fallbackUsed?: boolean
}

function normalizeMarketingText(input: string, maxLength: number): string {
    const cleaned = input.replace(/\s+/g, ' ').trim()
    if (!cleaned) return ''
    return cleaned.length <= maxLength ? cleaned : `${cleaned.slice(0, maxLength - 3)}...`
}

function buildMarketingFallback(
    productDescription: string,
    tone: 'casual' | 'professional' | 'urgent',
    targetAudience?: string
): MarketingMessageResult {
    const introByTone = {
        casual: 'Nouveau',
        professional: 'Offre speciale',
        urgent: 'Offre limitee',
    }

    const ctaByTone = {
        casual: 'Ecrivez-nous sur WhatsApp pour commander.',
        professional: 'Contactez-nous sur WhatsApp pour plus d infos.',
        urgent: 'Repondez vite sur WhatsApp pour reserver.',
    }

    const hashtagByTone = {
        casual: 'nouveaute',
        professional: 'business',
        urgent: 'urgent',
    }

    const shortDescription = normalizeMarketingText(productDescription, 180)
    const shortAudience = targetAudience ? normalizeMarketingText(targetAudience, 40) : ''
    const audiencePart = shortAudience ? ` pour ${shortAudience}` : ''
    const message = normalizeMarketingText(
        `${introByTone[tone]}: ${shortDescription}${audiencePart}.`,
        300
    )

    return {
        message,
        hashtags: ['visibiz', 'togo', hashtagByTone[tone]],
        callToAction: ctaByTone[tone],
    }
}

/**
 * Generate a marketing message for a product/service.
 * Optimized for WhatsApp (short, emojis, persuasive).
 * 
 * @param productDescription - What to promote
 * @param tone - casual, professional, urgent
 * @param targetAudience - Who the message is for
 */
export async function generateMarketingMessage(
    productDescription: string,
    tone: 'casual' | 'professional' | 'urgent' = 'casual',
    targetAudience?: string
): Promise<MarketingGenerationResponse> {
    const audienceInfo = targetAudience
        ? `Le public cible est : ${targetAudience}.`
        : 'Le public cible est les consommateurs togolais.'

    const toneMap = {
        casual: 'dÃ©contractÃ© et amical, avec des emojis',
        professional: 'professionnel mais chaleureux',
        urgent: 'urgent avec un sentiment de raretÃ© (offre limitÃ©e)',
    }

    const prompt = `Tu es un expert en marketing WhatsApp pour les PME africaines (Togo).

Produit/Service Ã  promouvoir : ${productDescription}
Ton : ${toneMap[tone]}
${audienceInfo}

GÃ©nÃ¨re un message WhatsApp marketing court (max 300 caractÃ¨res) en franÃ§ais.
Le message doit Ãªtre percutant, adaptÃ© au marchÃ© togolais, et inciter Ã  l'action.

RÃ©ponds UNIQUEMENT avec du JSON valide :
{
  "message": "Le message WhatsApp complet avec emojis",
  "hashtags": ["hashtag1", "hashtag2"],
  "callToAction": "L'appel Ã  l'action (ex: Commandez maintenant au 90XX)"
}`

    const result = await callGemini(prompt, 512)

    if (!result.success || !result.text) {
        if (isQuotaExceededError(result.statusCode, result.error)) {
            return {
                success: true,
                result: buildMarketingFallback(productDescription, tone, targetAudience),
                fallbackUsed: true,
                retryAfterSeconds: result.retryAfterSeconds,
            }
        }

        return {
            success: false,
            error: result.error,
            statusCode: result.statusCode,
            retryAfterSeconds: result.retryAfterSeconds,
        }
    }

    try {
        const jsonStr = result.text.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
        const parsed = JSON.parse(jsonStr) as MarketingMessageResult
        return { success: true, result: parsed }
    } catch {
        console.error('[AI] Failed to parse marketing message:', result.text)
        return {
            success: true,
            result: buildMarketingFallback(productDescription, tone, targetAudience),
            fallbackUsed: true,
        }
    }
}

// â”€â”€â”€ Contact Lead Scoring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type LeadScore = 'hot' | 'warm' | 'new' | 'inactive'

export interface LeadScoreResult {
    score: LeadScore
    confidence: number
    reason: string
}

interface ScoreContactResponse {
    success: boolean
    result?: LeadScoreResult
    error?: string
    statusCode?: number
    retryAfterSeconds?: number
    fallbackUsed?: boolean
}

function buildLeadScoreFallback(
    messages: Array<{ direction: string; content: string; sent_at: string }>,
    contactAge: number
): LeadScoreResult {
    if (messages.length === 0) {
        return { score: 'new', confidence: 100, reason: 'Aucun historique de messages' }
    }

    const combined = messages
        .slice(-20)
        .map(m => m.content.toLowerCase())
        .join(' ')

    const hotKeywords = ['prix', 'commander', 'acheter', 'achat', 'livraison', 'disponible', 'stock']
    const warmKeywords = ['info', 'informations', 'details', 'comment', 'catalogue', 'photo']
    const stopKeywords = ['pas interesse', 'non merci', 'plus tard', 'stop']

    const hotCount = hotKeywords.filter(keyword => combined.includes(keyword)).length
    const warmCount = warmKeywords.filter(keyword => combined.includes(keyword)).length
    const stopCount = stopKeywords.filter(keyword => combined.includes(keyword)).length

    if (stopCount > 0 || contactAge > 45) {
        return {
            score: 'inactive',
            confidence: 75,
            reason: 'Interaction faible ou ancienne, suivi manuel recommande',
        }
    }

    if (hotCount >= 2) {
        return {
            score: 'hot',
            confidence: 80,
            reason: 'Le contact montre une intention d achat claire',
        }
    }

    if (hotCount === 1 || warmCount >= 2) {
        return {
            score: 'warm',
            confidence: 68,
            reason: 'Le contact est interesse mais pas encore decide',
        }
    }

    if (messages.length <= 2 || contactAge <= 7) {
        return {
            score: 'new',
            confidence: 70,
            reason: 'Contact recent, besoin de qualification supplementaire',
        }
    }

    return {
        score: 'warm',
        confidence: 60,
        reason: 'Interet probable, poursuivre la conversation',
    }
}

/**
 * Score a contact based on their message history.
 * 
 * @param messages - Recent messages from/to this contact
 * @param contactAge - Days since first contact
 */
export async function scoreContact(
    messages: Array<{ direction: string; content: string; sent_at: string }>,
    contactAge: number
): Promise<ScoreContactResponse> {
    if (messages.length === 0) {
        return {
            success: true,
            result: { score: 'new', confidence: 100, reason: 'Aucun historique de messages' },
        }
    }

    const messagesSummary = messages
        .slice(-20) // Last 20 messages
        .map(m => `[${m.direction}] ${m.content}`)
        .join('\n')

    const prompt = `Tu es un expert en qualification de leads pour les PME.

Historique des messages avec ce contact (${messages.length} messages sur ${contactAge} jours) :

${messagesSummary}

Analyse ce contact et attribue un score :
- "hot" : Client trÃ¨s intÃ©ressÃ©, prÃªt Ã  acheter (mots-clÃ©s : prix, commander, acheter, livraison)
- "warm" : IntÃ©ressÃ© mais pas encore dÃ©cidÃ© (pose des questions, compare)
- "new" : Premier contact, pas encore qualifiÃ©
- "inactive" : Plus de 30 jours sans interaction ou a dit non

RÃ©ponds UNIQUEMENT avec du JSON valide :
{"score": "hot|warm|new|inactive", "confidence": 0-100, "reason": "explication courte"}`

    const result = await callGemini(prompt, 256)

    if (!result.success || !result.text) {
        if (isQuotaExceededError(result.statusCode, result.error)) {
            return {
                success: true,
                result: buildLeadScoreFallback(messages, contactAge),
                fallbackUsed: true,
                retryAfterSeconds: result.retryAfterSeconds,
            }
        }

        return {
            success: false,
            error: result.error,
            statusCode: result.statusCode,
            retryAfterSeconds: result.retryAfterSeconds,
        }
    }

    try {
        const jsonStr = result.text.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
        const parsed = JSON.parse(jsonStr) as LeadScoreResult
        return { success: true, result: parsed }
    } catch {
        console.error('[AI] Failed to parse lead score:', result.text)
        return {
            success: true,
            result: buildLeadScoreFallback(messages, contactAge),
            fallbackUsed: true,
        }
    }
}

// ============================================================
// AI-Powered Scheduling
// ============================================================

/**
 * Scheduling recommendation from AI analysis
 */
export interface SchedulingRecommendation {
    bestHour: number // 0-23
    bestDay: number // 0-6 (Sunday = 0)
    confidence: number // 0.0 - 1.0
    reason: string // Human-readable explanation
    alternativeTimes: Array<{
        hour: number
        day: number
        score: number
    }>
    dataMaturity: 'insufficient' | 'growing' | 'mature'
}

/**
 * Hourly response statistics
 */
export interface HourlyStats {
    hour: number
    messagesSent: number
    responsesReceived: number
    avgResponseTimeMinutes: number
    responseRate: number
}

/**
 * Default scheduling for Togolese market
 * Based on typical business hours and WhatsApp usage patterns in Togo
 */
const TOGO_DEFAULT_SCHEDULE = {
    weekday: { bestHour: 9, bestDay: 1, responseRate: 0.35 }, // Monday 9 AM
    weekend: { bestHour: 10, bestDay: 6, responseRate: 0.25 }, // Saturday 10 AM
    overall: { bestHour: 9, bestDay: 1, responseRate: 0.32 },
}

/**
 * Calculate the best time to send messages based on response patterns.
 * 
 * Algorithm:
 * 1. Aggregate response patterns by hour
 * 2. Calculate response rate per hour
 * 3. Weight by recency (recent data more important)
 * 4. Return best time with confidence score
 * 
 * @param businessId - The business to analyze
 * @param supabase - Supabase client with service role
 */
export async function calculateBestSendTime(
    businessId: string,
    supabase: any
): Promise<{ success: boolean; recommendation?: SchedulingRecommendation; error?: string }> {
    try {
        // 1. Check if we have cached insights
        const { data: insights } = await supabase
            .from('business_scheduling_insights')
            .select('*')
            .eq('business_id', businessId)
            .single()

        // If we have recent insights (calculated within last 24 hours), return them
        if (insights && insights.last_calculated) {
            const hoursSinceCalc = (Date.now() - new Date(insights.last_calculated).getTime()) / (1000 * 60 * 60)
            if (hoursSinceCalc < 24 && insights.confidence_score > 0) {
                const bestTimes = insights.best_times as any
                return {
                    success: true,
                    recommendation: {
                        bestHour: bestTimes?.overall?.best_hour ?? 9,
                        bestDay: bestTimes?.overall?.best_day ?? 1,
                        confidence: insights.confidence_score,
                        reason: insights.ai_recommendation || 'BasÃ© sur vos donnÃ©es historiques',
                        alternativeTimes: [
                            { hour: bestTimes?.weekday?.best_hour ?? 9, day: 1, score: bestTimes?.weekday?.response_rate ?? 0.35 },
                            { hour: bestTimes?.weekend?.best_hour ?? 10, day: 6, score: bestTimes?.weekend?.response_rate ?? 0.25 },
                        ],
                        dataMaturity: insights.total_messages_analyzed > 500 ? 'mature' : 
                                      insights.total_messages_analyzed > 50 ? 'growing' : 'insufficient',
                    },
                }
            }
        }

        // 2. Get response patterns for this business
        const { data: patterns, error: patternsError } = await supabase
            .from('response_patterns')
            .select('*')
            .eq('business_id', businessId)

        if (patternsError) {
            console.error('[AI] Error fetching patterns:', patternsError)
        }

        // 3. Calculate total messages analyzed
        const totalMessages = patterns?.reduce((sum: number, p: any) => sum + (p.messages_sent || 0), 0) || 0
        const totalResponses = patterns?.reduce((sum: number, p: any) => sum + (p.messages_responded || 0), 0) || 0

        // 4. Determine data maturity
        const dataMaturity: 'insufficient' | 'growing' | 'mature' = 
            totalMessages < 50 ? 'insufficient' : 
            totalMessages < 500 ? 'growing' : 'mature'

        // 5. If insufficient data, return Togo defaults
        if (dataMaturity === 'insufficient') {
            const recommendation: SchedulingRecommendation = {
                bestHour: TOGO_DEFAULT_SCHEDULE.overall.bestHour,
                bestDay: TOGO_DEFAULT_SCHEDULE.overall.bestDay,
                confidence: 0.3,
                reason: "Pas assez de donnÃ©es historiques. Heure optimisÃ©e pour le marchÃ© togolais.",
                alternativeTimes: [
                    { hour: 10, day: 1, score: 0.30 },
                    { hour: 18, day: 1, score: 0.25 }, // Evening
                    { hour: 10, day: 6, score: 0.22 }, // Saturday
                ],
                dataMaturity: 'insufficient',
            }

            // Store this as initial insight
            await storeSchedulingInsight(supabase, businessId, recommendation, totalMessages, totalResponses)

            return { success: true, recommendation }
        }

        // 6. Aggregate by hour
        const hourlyStats: Map<number, HourlyStats> = new Map()

        for (const pattern of patterns || []) {
            const hour = pattern.hour_of_day
            const existing = hourlyStats.get(hour) || {
                hour,
                messagesSent: 0,
                responsesReceived: 0,
                avgResponseTimeMinutes: 0,
                responseRate: 0,
            }

            existing.messagesSent += pattern.messages_sent || 0
            existing.responsesReceived += pattern.messages_responded || 0
            hourlyStats.set(hour, existing)
        }

        // 7. Calculate response rates
        const scoredHours: Array<{ hour: number; responseRate: number; messagesSent: number }> = []
        
        for (const [hour, stats] of hourlyStats) {
            if (stats.messagesSent > 0) {
                stats.responseRate = stats.responsesReceived / stats.messagesSent
                scoredHours.push({
                    hour,
                    responseRate: stats.responseRate,
                    messagesSent: stats.messagesSent,
                })
            }
        }

        // 8. Sort by response rate (weighted by message volume for statistical significance)
        scoredHours.sort((a, b) => {
            // Weight by volume to avoid outliers with few messages
            const weightA = Math.min(a.messagesSent / 100, 1) // Cap at 1
            const weightB = Math.min(b.messagesSent / 100, 1)
            return (b.responseRate * weightB) - (a.responseRate * weightA)
        })

        // 9. Get best hour
        const best = scoredHours[0]
        
        // 10. Calculate confidence based on data volume and consistency
        const confidence = Math.min(
            (totalMessages / 500) * 0.8 + // Data volume factor
            (best?.responseRate || 0) * 0.2, // Quality factor
            0.95 // Cap at 95%
        )

        // 11. Build recommendation
        const recommendation: SchedulingRecommendation = {
            bestHour: best?.hour ?? TOGO_DEFAULT_SCHEDULE.overall.bestHour,
            bestDay: 1, // Default to Monday for now (can be enhanced with day-of-week analysis)
            confidence,
            reason: best 
                ? `Taux de rÃ©ponse de ${(best.responseRate * 100).toFixed(0)}% Ã  ${best.hour}h basÃ© sur ${totalMessages} messages analysÃ©s`
                : "Heure par dÃ©faut pour le marchÃ© togolais",
            alternativeTimes: scoredHours.slice(1, 4).map(h => ({
                hour: h.hour,
                day: 1,
                score: h.responseRate,
            })),
            dataMaturity,
        }

        // 12. Store insight for caching
        await storeSchedulingInsight(supabase, businessId, recommendation, totalMessages, totalResponses)

        return { success: true, recommendation }
    } catch (error) {
        console.error('[AI] Error calculating best send time:', error)
        return { success: false, error: 'Failed to calculate best send time' }
    }
}

/**
 * Store scheduling insight in database for caching
 */
async function storeSchedulingInsight(
    supabase: any,
    businessId: string,
    recommendation: SchedulingRecommendation,
    totalMessages: number,
    totalResponses: number
): Promise<void> {
    try {
        const bestTimes = {
            overall: {
                best_hour: recommendation.bestHour,
                best_day: recommendation.bestDay,
                response_rate: recommendation.confidence,
            },
            weekday: {
                best_hour: recommendation.bestHour,
                response_rate: recommendation.confidence,
            },
            weekend: {
                best_hour: 10,
                response_rate: 0.25,
            },
        }

        // Build hourly heatmap
        const hourlyRates: Record<string, number> = {}
        recommendation.alternativeTimes?.forEach((t) => {
            hourlyRates[t.hour.toString()] = t.score
        })
        hourlyRates[recommendation.bestHour.toString()] = recommendation.confidence

        await supabase
            .from('business_scheduling_insights')
            .upsert({
                business_id: businessId,
                best_times: bestTimes,
                ai_recommendation: recommendation.reason,
                confidence_score: recommendation.confidence,
                total_messages_analyzed: totalMessages,
                total_responses_analyzed: totalResponses,
                hourly_response_rates: hourlyRates,
                last_calculated: new Date().toISOString(),
            }, { onConflict: 'business_id' })
    } catch (error) {
        console.error('[AI] Error storing scheduling insight:', error)
    }
}

/**
 * Get scheduling insights for a business (for dashboard display)
 */
export async function getSchedulingInsights(
    businessId: string,
    supabase: any
): Promise<{
    success: boolean
    insights?: {
        bestTimes: any
        hourlyHeatmap: Record<string, number>
        totalMessages: number
        confidence: number
        lastCalculated: string
    }
    error?: string
}> {
    try {
        const { data, error } = await supabase
            .from('business_scheduling_insights')
            .select('*')
            .eq('business_id', businessId)
            .single()

        if (error || !data) {
            return { success: false, error: 'No scheduling insights found' }
        }

        return {
            success: true,
            insights: {
                bestTimes: data.best_times,
                hourlyHeatmap: data.hourly_response_rates as Record<string, number>,
                totalMessages: data.total_messages_analyzed,
                confidence: data.confidence_score,
                lastCalculated: data.last_calculated,
            },
        }
    } catch (error) {
        console.error('[AI] Error getting scheduling insights:', error)
        return { success: false, error: 'Failed to get scheduling insights' }
    }
}

/**
 * Trigger recalculation of scheduling insights
 * Called after significant message activity
 */
export async function refreshSchedulingInsights(
    businessId: string,
    supabase: any
): Promise<{ success: boolean; error?: string }> {
    const result = await calculateBestSendTime(businessId, supabase)
    return { success: result.success, error: result.error }
}


